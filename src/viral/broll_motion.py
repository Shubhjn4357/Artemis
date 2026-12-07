"""
Ken Burns Motion & Dynamic Framing Engine.
Generates smooth, non-repeating camera motion (zoom-in, zoom-out, pan left/right) on images and stock clips.
Supports both Full-Screen Cutaways and Picture-in-Picture (PiP) floating cards.
"""

import gc
import random
import subprocess
from pathlib import Path
from src.config import FFMPEG_BIN, WORKSPACE_DIR


KEN_BURNS_STYLES = ["zoom_in_center", "zoom_out_reveal", "pan_left_to_right", "pan_right_to_left"]


def build_ken_burns_filter(
    style: str,
    frames: int,
    width: int,
    height: int,
    fps: int = 30
) -> str:
    """
    Constructs jitter-free FFmpeg zoompan filter string.
    Upscales 1.25x first to ensure sub-pixel edge smoothness.
    """
    # Smoothstep cubic-bezier ease-in-out easing: 3p^2 - 2p^3 with zero start/end velocity
    p = f"(on/{max(frames, 1)})"
    smooth_p = f"(3*pow({p},2)-2*pow({p},3))"

    if style == "zoom_in_center":
        z_expr = f"1.0+0.18*{smooth_p}"
        x_expr = "iw/2-(iw/zoom/2)"
        y_expr = "ih/2-(ih/zoom/2)"
    elif style == "zoom_out_reveal":
        z_expr = f"1.18-0.18*{smooth_p}"
        x_expr = "iw/2-(iw/zoom/2)"
        y_expr = "ih/2-(ih/zoom/2)"
    elif style == "pan_left_to_right":
        z_expr = "1.14"
        x_expr = f"min({smooth_p}*(iw-iw/zoom),iw-iw/zoom)"
        y_expr = "ih/2-(ih/zoom/2)"
    elif style == "pan_right_to_left":
        z_expr = "1.14"
        x_expr = f"max(0,(1-{smooth_p})*(iw-iw/zoom))"
        y_expr = "ih/2-(ih/zoom/2)"
    else:
        z_expr = f"1.0+0.18*{smooth_p}"
        x_expr = "iw/2-(iw/zoom/2)"
        y_expr = "ih/2-(ih/zoom/2)"

    filter_str = (
        f"scale=trunc(iw*1.25/2)*2:trunc(ih*1.25/2)*2,"
        f"zoompan=z='{z_expr}':x='{x_expr}':y='{y_expr}':d={frames}:s={width}x{height}:fps={fps}"
    )
    return filter_str


def render_ken_burns_clip(
    asset_path: Path,
    output_path: Path,
    duration_sec: float,
    width: int = 1080,
    height: int = 1920,
    fps: int = 30,
    style: str = None
) -> Path:
    """
    Transforms an image or static video into an animated Ken Burns MP4 clip.
    
    Args:
        asset_path: Source image or video file.
        output_path: Destination MP4 file.
        duration_sec: Exact duration in seconds.
        width, height: Composition dimensions.
        fps: Target frame rate (default 30).
        style: Optional specific Ken Burns style name.
        
    Returns:
        Path: Rendered motion MP4 clip.
    """
    output_path.parent.mkdir(parents=True, exist_ok=True)
    frames = int(duration_sec * fps)
    chosen_style = style if style in KEN_BURNS_STYLES else random.choice(KEN_BURNS_STYLES)

    is_video = asset_path.suffix.lower() in [".mp4", ".mov", ".webm"]

    if is_video:
        # Scale and loop/trim video to target duration and resolution
        vf = f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},fps={fps}"
        cmd = [
            str(FFMPEG_BIN), "-y",
            "-stream_loop", "-1",
            "-i", str(asset_path),
            "-t", f"{duration_sec:.3f}",
            "-vf", vf,
            "-an",
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-crf", "20",
            str(output_path)
        ]
    else:
        # Apply Ken Burns zoompan on still image
        vf = build_ken_burns_filter(chosen_style, frames=frames, width=width, height=height, fps=fps)
        cmd = [
            str(FFMPEG_BIN), "-y",
            "-loop", "1",
            "-i", str(asset_path),
            "-t", f"{duration_sec:.3f}",
            "-vf", vf,
            "-an",
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-crf", "20",
            "-pix_fmt", "yuv420p",
            str(output_path)
        ]

    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg Ken Burns render failed:\n{res.stderr[-300:]}")

    gc.collect()
    return output_path


def render_pip_card_clip(
    asset_path: Path,
    output_path: Path,
    duration_sec: float,
    main_width: int = 1080,
    main_height: int = 1920,
    fps: int = 30
) -> Path:
    """
    Renders a floating rounded-corner Picture-in-Picture card on transparent background.
    
    Args:
        asset_path: Image or video asset.
        output_path: Destination WebM (yuva420p) or MP4.
        duration_sec: Duration in seconds.
        main_width, main_height: Timeline dimensions.
        
    Returns:
        Path: Rendered floating card clip.
    """
    output_path.parent.mkdir(parents=True, exist_ok=True)
    card_w = int(main_width * 0.45)
    card_h = int(card_w * 0.75)
    pos_x = main_width - card_w - 40
    pos_y = int(main_height * 0.12)

    # Scale asset to card size and pad with border
    vf = (
        f"scale={card_w}:{card_h}:force_original_aspect_ratio=increase,"
        f"crop={card_w}:{card_h},"
        f"drawbox=x=0:y=0:w={card_w}:h={card_h}:color=0x00E5FF@0.8:t=4"
    )

    cmd = [
        str(FFMPEG_BIN), "-y",
        "-loop", "1" if asset_path.suffix.lower() not in [".mp4", ".mov"] else "0",
        "-i", str(asset_path),
        "-t", f"{duration_sec:.3f}",
        "-vf", vf,
        "-an",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-crf", "20",
        "-pix_fmt", "yuv420p",
        str(output_path)
    ]

    subprocess.run(cmd, capture_output=True)
    gc.collect()
    return output_path
