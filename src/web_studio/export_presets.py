"""
Video Delivery and Social Export Presets.
Configures platform-tailored video bitrates, framerates, resolutions, and FFmpeg flags
optimized for YouTube Shorts, TikTok, Instagram Reels, and Master deliverables.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import FFMPEG_BIN, OUTPUT_DIR
from utils.hw_accel import run_ffmpeg_with_qsv_fallback

EXPORT_PRESETS: Dict[str, Dict[str, Any]] = {
    "tiktok_vertical": {
        "id": "tiktok_vertical",
        "name": "TikTok Vertical (1080x1920 30fps)",
        "platform": "tiktok",
        "width": 1080,
        "height": 1920,
        "fps": 30,
        "video_bitrate": "10M",
        "audio_bitrate": "192k",
        "audio_sample_rate": 48000,
        "aspect_ratio": "9:16",
        "description": "Standard high-retention TikTok format with crisp sharpness",
    },
    "tiktok_vertical_60fps": {
        "id": "tiktok_vertical_60fps",
        "name": "TikTok Ultra Smooth (1080x1920 60fps)",
        "platform": "tiktok",
        "width": 1080,
        "height": 1920,
        "fps": 60,
        "video_bitrate": "14M",
        "audio_bitrate": "192k",
        "audio_sample_rate": 48000,
        "aspect_ratio": "9:16",
        "description": "Ultra smooth 60fps deliverable ideal for fast gameplay and motion",
    },
    "youtube_shorts": {
        "id": "youtube_shorts",
        "name": "YouTube Shorts HD (1080x1920 30fps)",
        "platform": "youtube",
        "width": 1080,
        "height": 1920,
        "fps": 30,
        "video_bitrate": "12M",
        "audio_bitrate": "256k",
        "audio_sample_rate": 48000,
        "aspect_ratio": "9:16",
        "description": "YouTube Shorts optimized encoding matching Google upload guidelines",
    },
    "instagram_reels": {
        "id": "instagram_reels",
        "name": "Instagram Reels (1080x1920 30fps)",
        "platform": "instagram",
        "width": 1080,
        "height": 1920,
        "fps": 30,
        "video_bitrate": "8M",
        "audio_bitrate": "192k",
        "audio_sample_rate": 48000,
        "aspect_ratio": "9:16",
        "description": "Balanced compression ensuring crisp Instagram feed playback without compression banding",
    },
    "landscape_master": {
        "id": "landscape_master",
        "name": "Landscape Master 16:9 (1920x1080 60fps)",
        "platform": "youtube",
        "width": 1920,
        "height": 1080,
        "fps": 60,
        "video_bitrate": "16M",
        "audio_bitrate": "256k",
        "audio_sample_rate": 48000,
        "aspect_ratio": "16:9",
        "description": "Full landscape master archive for long-form YouTube and desktop monitors",
    },
    "square_feed": {
        "id": "square_feed",
        "name": "Square Feed 1:1 (1080x1080 30fps)",
        "platform": "instagram",
        "width": 1080,
        "height": 1080,
        "fps": 30,
        "video_bitrate": "6M",
        "audio_bitrate": "192k",
        "audio_sample_rate": 48000,
        "aspect_ratio": "1:1",
        "description": "Square format optimized for Instagram grid and Twitter carousel",
    },
    "web_preview_fast": {
        "id": "web_preview_fast",
        "name": "Fast Web Preview (540x960 30fps)",
        "platform": "web",
        "width": 540,
        "height": 960,
        "fps": 30,
        "video_bitrate": "2M",
        "audio_bitrate": "128k",
        "audio_sample_rate": 44100,
        "aspect_ratio": "9:16",
        "description": "Lightweight quick sync preview for immediate web playback",
    },
}


def get_available_presets() -> List[Dict[str, Any]]:
    """Returns list of all configured export presets."""
    return list(EXPORT_PRESETS.values())


def get_preset_by_id(preset_id: str) -> Dict[str, Any]:
    """Retrieves preset parameters or returns default tiktok_vertical."""
    return EXPORT_PRESETS.get(preset_id, EXPORT_PRESETS["tiktok_vertical"])


def export_clip_with_preset(
    input_video: Path,
    output_filename: str,
    preset_id: str = "tiktok_vertical",
    progress_callback: Optional[Any] = None,
) -> Dict[str, Any]:
    """
    Renders video using target export preset with Intel QSV acceleration and exact audio sync.
    """
    if not input_video.exists():
        raise FileNotFoundError(f"Input video not found: {input_video}")

    preset = get_preset_by_id(preset_id)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUTPUT_DIR / output_filename

    target_w = preset["width"]
    target_h = preset["height"]
    fps = preset["fps"]
    v_br = preset["video_bitrate"]
    a_br = preset["audio_bitrate"]
    a_sr = preset["audio_sample_rate"]

    scale_filter = (
        f"scale={target_w}:{target_h}:force_original_aspect_ratio=increase,"
        f"crop={target_w}:{target_h},fps={fps}"
    )

    def build_cmd(enc_args: list[str]) -> list[str]:
        cmd = [
            str(FFMPEG_BIN), "-y",
            "-i", str(input_video),
            "-vf", scale_filter,
            "-r", str(fps),
            "-b:v", v_br,
            *enc_args,
            "-c:a", "aac",
            "-b:a", a_br,
            "-ar", str(a_sr),
            "-af", "aresample=async=1000",
            "-fflags", "+genpts",
            str(out_path)
        ]
        return cmd

    if progress_callback:
        progress_callback(10.0, f"Exporting {preset['name']}...")

    print(f"[ExportPresets] Rendering {input_video.name} with preset '{preset_id}' -> {output_filename}...")
    run_ffmpeg_with_qsv_fallback(build_cmd, desc=f"export preset {preset_id}")

    if progress_callback:
        progress_callback(100.0, f"Completed {preset['name']}")

    return {
        "status": "completed",
        "output_filename": output_filename,
        "output_path": str(out_path),
        "video_url": f"/api/media/{output_filename}",
        "preset": preset_id,
        "resolution": f"{target_w}x{target_h}",
        "fps": fps,
        "size_bytes": out_path.stat().st_size if out_path.exists() else 0,
    }
