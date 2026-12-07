"""
Stage 1: Smart Ingest & Normalization.
Accepts remote URLs (YouTube, Reels, Drive, Direct MP4) or local files.
Normalizes media to Constant Frame Rate (CFR 30fps) MP4 and 48kHz stereo WAV.
Enforces sequential memory cleanup via gc.collect().
"""

import gc
import re
import subprocess
from pathlib import Path
from src.config import FFMPEG_BIN, WORKSPACE_DIR, RAW_DIR
from src.ingest import sanitize_filename, download_url
from utils.hw_accel import run_ffmpeg_with_qsv_fallback


def ingest_media(input_source: str, target_fps: int = 30) -> tuple[Path, Path]:
    """
    Ingests and normalizes input video and extracts synchronized 48kHz audio.
    
    Args:
        input_source: Local file path or media URL.
        target_fps: Standard frame rate (default 30fps CFR).
        
    Returns:
        tuple[Path, Path]: (normalized_video_path, normalized_wav_path)
    """
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Acquire raw media file
    if input_source.startswith("http://") or input_source.startswith("https://"):
        raw_file = download_url(input_source, RAW_DIR)
    else:
        raw_file = Path(input_source)
        if not raw_file.exists():
            raise FileNotFoundError(f"Local file does not exist: {input_source}")

    base_name = sanitize_filename(raw_file.stem)
    norm_video = WORKSPACE_DIR / f"norm_{base_name}.mp4"
    norm_wav = WORKSPACE_DIR / f"norm_{base_name}.wav"

    print(f"[Stage 1 - Ingest] Normalizing '{raw_file.name}' to CFR {target_fps}fps & 48kHz AAC (QSV/Hardware)...")

    # Transcode video to CFR 30fps with Intel QSV (fallback to libx264)
    def build_video_cmd(enc_args: list[str]) -> list[str]:
        return [
            str(FFMPEG_BIN), "-y",
            "-i", str(raw_file),
            "-vf", f"fps={target_fps}",
            *enc_args,
            "-c:a", "aac",
            "-ar", "48000",
            "-b:a", "192k",
            "-pix_fmt", "yuv420p",
            str(norm_video)
        ]

    run_ffmpeg_with_qsv_fallback(build_video_cmd, desc="ingest video normalization")

    # Extract clean uncompressed 48kHz 16-bit PCM WAV for audio mastering
    cmd_wav = [
        str(FFMPEG_BIN), "-y",
        "-i", str(norm_video),
        "-vn",
        "-ar", "48000",
        "-ac", "2",
        "-c:a", "pcm_s16le",
        str(norm_wav)
    ]
    res_a = subprocess.run(cmd_wav, capture_output=True, text=True)
    if res_a.returncode != 0:
        raise RuntimeError(f"FFmpeg WAV extraction failed:\n{res_a.stderr}")

    # Immediate garbage collection for 8GB RAM profile
    gc.collect()
    print(f"[Stage 1 - Ingest] Ready: {norm_video.name} + {norm_wav.name}")
    return norm_video, norm_wav
