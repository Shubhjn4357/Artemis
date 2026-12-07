"""
Subtitle Burn-In and Final Video Export module.
Burns styled .ass subtitles onto the cut video using FFmpeg libx264,
and copies final assets (.mp4, .srt, .ass) into the output directory.
"""

import os
import shutil
import subprocess
from pathlib import Path

from src.config import BASE_DIR, OUTPUT_DIR, get_ffmpeg_paths


def escape_filter_path(file_path: Path) -> str:
    """
    Escapes a filesystem path for FFmpeg filtergraph syntax on Windows.
    Uses forward slashes and escapes colons.
    
    Args:
        file_path: Input file path.
        
    Returns:
        str: Escaped path safe for FFmpeg filtergraph.
    """
    try:
        rel = file_path.relative_to(Path.cwd())
        return str(rel).replace("\\", "/")
    except ValueError:
        posix = file_path.resolve().as_posix()
        # Escape colon for FFmpeg filter option parser (e.g. D\: -> D\\:)
        return posix.replace(":", "\\:")


def burn_subtitles_to_video(
    video_path: Path,
    ass_path: Path,
    output_mp4: Path,
    cinema_crop: bool = False
) -> Path:
    """
    Burns .ass subtitles into the video timeline using FFmpeg.
    
    Args:
        video_path: Source cut video (e.g. workspace/temp_cut.mp4).
        ass_path: Styled ASS subtitle file.
        output_mp4: Destination path for final video.
        cinema_crop: If True, applies 2.35:1 letterbox/crop for cinema style.
        
    Returns:
        Path: Path to final rendered MP4.
    """
    ffmpeg_bin, _ = get_ffmpeg_paths()
    escaped_ass = escape_filter_path(ass_path)

    filters = []
    if cinema_crop:
        # 2.35:1 cinematic aspect ratio crop (iw, iw/2.35)
        filters.append("crop=in_w:in_w/2.35:0:(in_h-in_w/2.35)/2")

    filters.append(f"ass='{escaped_ass}'")
    video_filter = ",".join(filters)

    cmd = [
        ffmpeg_bin,
        "-y",
        "-i", str(video_path),
        "-vf", video_filter,
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "20",
        "-c:a", "copy",
        "-movflags", "+faststart",
        str(output_mp4)
    ]

    print(f"[BurnSubtitles] Rendering final video with burned subtitles: {output_mp4.name}...")
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg subtitle burn failed:\n{res.stderr[-500:]}")

    print(f"[BurnSubtitles] Video render complete: {output_mp4}")
    return output_mp4


def export_final_assets(
    final_video: Path,
    ass_path: Path,
    srt_path: Path,
    base_name: str
) -> dict[str, Path]:
    """
    Copies final ready-to-post MP4, .ass, and .srt files into ./output/.
    
    Args:
        final_video: Burned MP4 video.
        ass_path: ASS subtitle file.
        srt_path: SRT subtitle file.
        base_name: Base clean name for output files.
        
    Returns:
        dict[str, Path]: Dictionary of paths to final output files.
    """
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    target_video = OUTPUT_DIR / f"{base_name}_final.mp4"
    target_ass = OUTPUT_DIR / f"{base_name}.ass"
    target_srt = OUTPUT_DIR / f"{base_name}.srt"

    if final_video != target_video:
        shutil.copy2(str(final_video), str(target_video))

    if ass_path.exists():
        shutil.copy2(str(ass_path), str(target_ass))

    if srt_path.exists():
        shutil.copy2(str(srt_path), str(target_srt))

    print(f"[Export] Assets packaged in ./output/:\n  - Video: {target_video.name}\n  - ASS: {target_ass.name}\n  - SRT: {target_srt.name}")
    return {
        "video": target_video,
        "ass": target_ass,
        "srt": target_srt
    }
