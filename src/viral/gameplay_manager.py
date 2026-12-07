"""
Gameplay and Satisfying Background Video Manager.
Manages high-retention vertical loops (Minecraft, Subway Surfers, Kinetic ASMR)
for split-screen viral shorts (ScaleReach retention format).
"""

from __future__ import annotations

import subprocess
from pathlib import Path
from typing import Optional

from src.config import FFMPEG_BIN
from utils.hw_accel import get_video_encoder_args

GAMEPLAY_DIR = Path("assets/gameplay").resolve()

PRESETS = {
    "minecraft": "minecraft_parkour.mp4",
    "subway": "subway_surfers.mp4",
    "asmr": "kinetic_asmr.mp4",
}


def ensure_procedural_gameplay_clip(theme: str) -> Path:
    """
    Generates a high-fps, high-contrast procedural motion loop if no video file exists.
    
    Args:
        theme: 'minecraft', 'subway', or 'asmr'.
        
    Returns:
        Path: Path to valid 1080x960 60fps MP4 loop.
    """
    GAMEPLAY_DIR.mkdir(parents=True, exist_ok=True)
    filename = PRESETS.get(theme, f"{theme}_loop.mp4")
    target_path = GAMEPLAY_DIR / filename
    if target_path.exists():
        return target_path

    print(f"[GameplayManager] Generating procedural '{theme}' loop ({filename})...")
    enc_args = get_video_encoder_args()

    # Generate visually hypnotic kinetic backgrounds with zero external downloads
    if theme == "subway":
        # Fast scrolling isometric grid with chromatic kinetic particles
        filter_str = (
            "testsrc2=size=1080x960:rate=60:duration=15,"
            "curves=all='0/0 0.5/0.8 1/1',hue=H=2*PI*t/10,"
            "boxblur=1:1"
        )
    elif theme == "asmr":
        # Hypnotic fluid plasma color waves
        filter_str = (
            "mandelbrot=size=1080x960:rate=60:maxiter=120,"
            "hue=H=PI*t/8:s=1.5,trim=duration=15"
        )
    else:  # minecraft / default
        # High-contrast 3D kinetic block pattern
        filter_str = (
            "cellauto=size=1080x960:rate=60:rule=110:p='1',"
            "format=yuv420p,hue=H=PI*t/6:s=2,"
            "trim=duration=15"
        )

    cmd = [
        str(FFMPEG_BIN), "-y",
        "-f", "lavfi",
        "-i", filter_str,
        "-t", "15",
        *enc_args,
        "-pix_fmt", "yuv420p",
        str(target_path)
    ]

    subprocess.run(cmd, check=True, capture_output=True)
    return target_path


def get_gameplay_video(theme: str = "minecraft") -> Path:
    """
    Resolves or creates the gameplay loop video for split-screen compositing.
    """
    normalized = (theme or "minecraft").lower().strip()
    return ensure_procedural_gameplay_clip(normalized)
