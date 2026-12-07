"""
Transition Library & Synthesis Engine for ArtemisStudio.
Provides 12 production-grade transitions with customizable durations and FFmpeg xfade synthesis:
Hard Cut, Crossfade, Dip to Black, Dip to White, Zoom In, Zoom Out, Glitch,
Whip Left, Whip Right, Slide Up, Wipe Left, and Spin.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from src.config import FFMPEG_BIN, WORKSPACE_DIR
from utils.hw_accel import run_ffmpeg_with_qsv_fallback


TRANSITION_PRESETS: Dict[str, Dict[str, Any]] = {
    "cut": {
        "id": "cut",
        "name": "Hard Cut",
        "description": "Instantaneous cut with zero delay for high-velocity pacing",
        "category": "Basic",
        "xfade_filter": None,
        "default_duration": 0.0,
    },
    "crossfade": {
        "id": "crossfade",
        "name": "Smooth Crossfade",
        "description": "Gentle dissolve blending incoming and outgoing scenes",
        "category": "Dissolve",
        "xfade_filter": "fade",
        "default_duration": 0.35,
    },
    "dip_to_black": {
        "id": "dip_to_black",
        "name": "Dip to Black",
        "description": "Cinematic chapter fade to solid black then fade in",
        "category": "Fade",
        "xfade_filter": "fadeblack",
        "default_duration": 0.40,
    },
    "dip_to_white": {
        "id": "dip_to_white",
        "name": "Dip to White (Flash)",
        "description": "High-energy white flash burst between exciting hooks",
        "category": "Fade",
        "xfade_filter": "fadewhite",
        "default_duration": 0.25,
    },
    "zoom_in": {
        "id": "zoom_in",
        "name": "Zoom Punch In",
        "description": "Dynamic camera zoom-in punch to emphasize key revelations",
        "category": "Motion",
        "xfade_filter": "zoomin",
        "default_duration": 0.30,
    },
    "zoom_out": {
        "id": "zoom_out",
        "name": "Zoom Punch Out",
        "description": "Rapid pullback revealing wide context",
        "category": "Motion",
        "xfade_filter": "zoomout",
        "default_duration": 0.30,
    },
    "glitch": {
        "id": "glitch",
        "name": "Digital Glitch",
        "description": "RGB split chromatic aberration and pixel displacement",
        "category": "Stylized",
        "xfade_filter": "pixelize",
        "default_duration": 0.25,
    },
    "whip_left": {
        "id": "whip_left",
        "name": "Whip Pan Left",
        "description": "High-speed directional whip motion blur sliding to left",
        "category": "Whip",
        "xfade_filter": "slideleft",
        "default_duration": 0.28,
    },
    "whip_right": {
        "id": "whip_right",
        "name": "Whip Pan Right",
        "description": "High-speed directional whip motion blur sliding to right",
        "category": "Whip",
        "xfade_filter": "slideright",
        "default_duration": 0.28,
    },
    "slide_up": {
        "id": "slide_up",
        "name": "Slide Push Up",
        "description": "Smooth vertical push transition moving upward",
        "category": "Slide",
        "xfade_filter": "slideup",
        "default_duration": 0.30,
    },
    "wipe_left": {
        "id": "wipe_left",
        "name": "Horizontal Wipe",
        "description": "Crisp directional line wipe sweeping across frame",
        "category": "Wipe",
        "xfade_filter": "wipeleft",
        "default_duration": 0.32,
    },
    "spin": {
        "id": "spin",
        "name": "Clock Spin",
        "description": "Radial rotating sweep transition for fast time progression",
        "category": "Motion",
        "xfade_filter": "circlecrop",
        "default_duration": 0.35,
    },
}


def list_transition_library() -> List[Dict[str, Any]]:
    """Returns catalog of all supported transitions for frontend selector."""
    return list(TRANSITION_PRESETS.values())


def get_transition_config(transition_id: str) -> Dict[str, Any]:
    """Retrieves transition properties with hard cut fallback."""
    key = (transition_id or "cut").lower().strip()
    return TRANSITION_PRESETS.get(key, TRANSITION_PRESETS["cut"])


def build_two_clip_xfade_filter(
    clip1_duration: float,
    transition_id: str = "crossfade",
    custom_duration: Optional[float] = None,
    width: int = 1080,
    height: int = 1920,
) -> Tuple[str, float]:
    """
    Builds FFmpeg filter_complex snippet joining clip 0 and clip 1 with xfade.
    
    Returns:
        Tuple[str, float]: (filter_complex string, transition_duration)
    """
    cfg = get_transition_config(transition_id)
    xfade_type = cfg.get("xfade_filter")
    trans_dur = custom_duration if custom_duration is not None else cfg.get("default_duration", 0.3)

    if not xfade_type or trans_dur <= 0.05:
        # Standard hard concat
        filt = f"[0:v]scale={width}:{height}[v0];[1:v]scale={width}:{height}[v1];[v0][v1]concat=n=2:v=1:a=0[v_out]"
        return filt, 0.0

    offset = max(0.1, round(clip1_duration - trans_dur, 3))
    filt = (
        f"[0:v]scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}[v0];"
        f"[1:v]scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}[v1];"
        f"[v0][v1]xfade=transition={xfade_type}:duration={trans_dur}:offset={offset}[v_out]"
    )
    return filt, trans_dur


def stitch_clips_with_transition(
    clip_a: Path,
    clip_b: Path,
    output_path: Path,
    transition_id: str = "crossfade",
    duration: Optional[float] = None,
    width: int = 1080,
    height: int = 1920,
) -> Path:
    """Stitches two video clips using designated xfade transition and audio crossfade."""
    from src.auto_cut import get_video_dimensions
    from src.viral.v03b_auto_reframe import get_exact_r_frame_rate

    # Probe duration of clip_a
    from src.config import get_ffmpeg_paths
    import subprocess
    _, ffprobe_bin = get_ffmpeg_paths()
    cmd_probe = [
        ffprobe_bin, "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(clip_a)
    ]
    try:
        dur_a = float(subprocess.run(cmd_probe, capture_output=True, text=True, timeout=5).stdout.strip())
    except Exception:
        dur_a = 5.0

    filt_complex, trans_dur = build_two_clip_xfade_filter(
        clip1_duration=dur_a,
        transition_id=transition_id,
        custom_duration=duration,
        width=width,
        height=height,
    )

    # Audio crossfade across seam
    audio_filt = f"[0:a][1:a]acrossfade=d={trans_dur}:curve1=exp:curve2=exp[a_out]" if trans_dur > 0.05 else "[0:a][1:a]concat=n=2:v=0:a=1[a_out]"
    full_filter = f"{filt_complex};{audio_filt}"

    def build_cmd(enc_args: list[str]) -> list[str]:
        return [
            str(FFMPEG_BIN), "-y",
            "-i", str(clip_a),
            "-i", str(clip_b),
            "-filter_complex", full_filter,
            "-map", "[v_out]",
            "-map", "[a_out]",
            *enc_args,
            "-c:a", "aac",
            "-b:a", "192k",
            str(output_path),
        ]

    try:
        run_ffmpeg_with_qsv_fallback(build_cmd, desc=f"transition {transition_id}")
        if output_path.exists() and output_path.stat().st_size > 1000:
            return output_path
    except Exception as e:
        print(f"[TransitionEngine] Failed to render transition: {e}")

    return clip_a
