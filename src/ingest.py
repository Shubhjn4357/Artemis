"""
Smart Ingestion module for local videos and remote URLs.
Handles downloading via yt-dlp, format detection, and CFR/AAC 48kHz normalization.
"""

import os
import re
import sys
import shutil
import subprocess
from pathlib import Path
from typing import Optional
from urllib.parse import urlparse

from src.config import RAW_DIR, WORKSPACE_DIR, get_ffmpeg_paths


def get_youtube_cookiefile() -> Optional[Path]:
    """
    Locates an active Netscape-formatted YouTube cookies.txt file if present.
    
    Returns:
        Optional[Path]: Valid cookie file path or None if not configured.
    """
    env_file = os.environ.get("YOUTUBE_COOKIES_FILE")
    if env_file:
        p = Path(env_file)
        if p.exists() and p.stat().st_size > 0:
            return p
    for candidate in [WORKSPACE_DIR / "cookies.txt", Path("cookies.txt"), RAW_DIR / "cookies.txt"]:
        if candidate.exists() and candidate.stat().st_size > 0:
            return candidate
    return None


def is_url(input_path: str) -> bool:
    """
    Checks if the provided input string is a valid web URL.
    
    Args:
        input_path: String representing local path or remote URL.
        
    Returns:
        bool: True if input is an HTTP/HTTPS URL, False otherwise.
    """
    try:
        parsed = urlparse(input_path.strip())
        return parsed.scheme in ("http", "https") and bool(parsed.netloc)
    except Exception:
        return False


def sanitize_filename(name: str) -> str:
    """
    Sanitizes string to be a safe filesystem filename.
    
    Args:
        name: Raw filename or title string.
        
    Returns:
        str: Cleaned ASCII-safe filename.
    """
    clean = re.sub(r'[\\/*?:"<>|]', "", name)
    clean = re.sub(r"\s+", "_", clean).strip("_")
    return clean[:60] if clean else "video_input"


def download_url(url: str, output_dir: Path = RAW_DIR) -> Path:
    """
    Downloads remote media using yt-dlp to highest quality MP4.
    
    Args:
        url: Remote video URL (YouTube, Instagram, Google Drive, direct MP4).
        output_dir: Directory where the raw file will be stored.
        
    Returns:
        Path: Path to the downloaded video file.
    """
    import yt_dlp

    ffmpeg_bin, _ = get_ffmpeg_paths()
    ffmpeg_dir = str(Path(ffmpeg_bin).parent)

    ydl_opts = {
        "format": "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
        "outtmpl": str(output_dir / "%(id)s_%(title).40s.%(ext)s"),
        "merge_output_format": "mp4",
        "ffmpeg_location": ffmpeg_dir,
        "quiet": False,
        "no_warnings": True,
        "js_runtimes": {"node": {}},
    }

    # Add resilient player clients for YouTube domains
    if "youtube.com" in url or "youtu.be" in url:
        ydl_opts["extractor_args"] = {
            "youtube": {
                "player_client": ["android", "ios", "web_creator", "mweb"]
            }
        }

    cookie_file = get_youtube_cookiefile()
    if cookie_file:
        print(f"[Ingest] Applying YouTube cookie file: {cookie_file.name}")
        ydl_opts["cookiefile"] = str(cookie_file)

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
            filename = ydl.prepare_filename(info)
            
            # In case merging changed extension to .mp4
            mp4_candidate = Path(filename).with_suffix(".mp4")
            if mp4_candidate.exists():
                return mp4_candidate
            
            actual_path = Path(filename)
            if actual_path.exists():
                return actual_path

            raise FileNotFoundError(f"Failed to locate downloaded file for {url}")
    except yt_dlp.utils.DownloadError as exc:
        err_msg = str(exc)
        if "confirm you’re not a bot" in err_msg or "confirm you're not a bot" in err_msg or "cookies-from-browser" in err_msg:
            raise RuntimeError(
                "YouTube requires sign-in / verification for this video ('Sign in to confirm you’re not a bot'). "
                "Please upload the video file directly into the studio or provide a cookies.txt file in Settings."
            ) from exc
        raise


def normalize_to_cfr_aac(source_path: Path, output_path: Path) -> Path:
    """
    Converts any video to Constant Frame Rate (CFR 30fps) and AAC 48kHz audio.
    Prevents A/V desync in downstream cuts and subtitle timing.
    
    Args:
        source_path: Path to the original video file.
        output_path: Path where normalized video should be written.
        
    Returns:
        Path: Path to normalized CFR MP4 video.
    """
    ffmpeg_bin, _ = get_ffmpeg_paths()
    from utils.hw_accel import run_ffmpeg_with_qsv_fallback

    def build_cmd(enc_args: list[str]) -> list[str]:
        return [
            ffmpeg_bin,
            "-y",
            "-i", str(source_path),
            *enc_args,
            "-r", "30",
            "-vsync", "cfr",
            "-c:a", "aac",
            "-b:a", "192k",
            "-ar", "48000",
            "-ac", "2",
            "-movflags", "+faststart",
            str(output_path),
        ]

    run_ffmpeg_with_qsv_fallback(build_cmd, desc="CFR normalization")
    return output_path


def ingest_input(input_arg: str) -> Path:
    """
    Ingests video from either a remote URL or a local file path.
    Normalizes to standardized CFR and 48kHz AAC in workspace/raw.
    
    Args:
        input_arg: User provided URL or local file path.
        
    Returns:
        Path: Absolute path to the ready-to-process normalized raw video.
    """
    input_str = input_arg.strip().strip('"').strip("'")

    if is_url(input_str):
        print(f"[Ingest] Detected remote URL: {input_str}")
        downloaded_file = download_url(input_str)
        target_name = f"norm_{downloaded_file.stem}.mp4"
        normalized_file = RAW_DIR / target_name
        print(f"[Ingest] Normalizing to CFR 30fps & AAC 48kHz: {normalized_file.name}")
        return normalize_to_cfr_aac(downloaded_file, normalized_file)
    
    # Local file path
    local_path = Path(input_str).resolve()
    if not local_path.exists():
        raise FileNotFoundError(f"Local file does not exist: {local_path}")

    clean_stem = sanitize_filename(local_path.stem)
    normalized_file = RAW_DIR / f"norm_{clean_stem}.mp4"
    print(f"[Ingest] Normalizing local file '{local_path.name}' -> '{normalized_file.name}'")
    return normalize_to_cfr_aac(local_path, normalized_file)
