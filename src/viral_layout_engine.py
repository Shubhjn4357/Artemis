"""
Viral Layout Engine for YouTube Shorts (1080x1920 9:16).
Implements top-performing viral gaming layout formats:
1. CupOfTrending Dual-Screen Split (Full-bleed 9:16, top facecam reaction,
   bottom gameplay action, dividing seam at y=920, and seam-anchored captions).
2. Center-Framed Action View (1080x1000 action view with upper-third hook card
   and lower-third safe zone).
3. Uncropped 16:9 Fit (1080x608 letterboxed presentation).
"""

from __future__ import annotations

import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

from src.config import ASSETS_DIR, FFMPEG_BIN, FFPROBE_BIN


def get_video_dimensions(video_path: Path) -> Tuple[int, int]:
    """
    Retrieves video width and height using ffprobe.
    """
    try:
        cmd = [
            str(FFPROBE_BIN), "-v", "error",
            "-select_streams", "v:0",
            "-show_entries", "stream=width,height",
            "-of", "csv=p=0:s=x",
            str(video_path)
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=10)
        parts = res.stdout.strip().split("x")
        if len(parts) == 2:
            return int(parts[0]), int(parts[1])
    except Exception:
        pass
    return 1920, 1080


def get_font_file_path() -> str:
    """
    Resolves the primary bold font asset path for FFmpeg drawtext filters.
    """
    font_file = ASSETS_DIR / "fonts" / "Montserrat-Variable-wght.ttf"
    if font_file.exists():
        return str(font_file).replace("\\", "/").replace(":", "\\:")
    return "Arial"


def generate_header_text_filters(
    hook_text: str,
    badge_text: str,
    video_top_y: int = 480,
    badge_color: str = "0xFFD700"
) -> List[str]:
    """
    Builds clean FFmpeg drawtext filter items for hook title and streamer badge.
    Positions text in the safe zone directly above the centered video frame.
    """
    clean_hook = hook_text.replace("'", "").replace(":", "-").replace("%", "")
    clean_badge = badge_text.replace("'", "").replace(":", "-")
    font_file = get_font_file_path()

    badge_y = max(40, video_top_y - 120)
    hook_y = max(85, video_top_y - 75)

    return [
        (
            f"drawtext=fontfile='{font_file}':text='{clean_badge}':"
            f"fontcolor={badge_color}:fontsize=28:x=(1080-text_w)/2:y={badge_y}:"
            f"shadowcolor=black@0.9:shadowx=2:shadowy=2"
        ),
        (
            f"drawtext=fontfile='{font_file}':text='{clean_hook}':"
            f"fontcolor=white:fontsize=52:x=(1080-text_w)/2:y={hook_y}:"
            f"shadowcolor=black:shadowx=3:shadowy=3"
        ),
    ]


def compute_facecam_crop(
    facecam_box: Optional[Tuple[float, float, float, float]] = None,
    corner_preset: str = "auto",
    split_y: int = 920,
    in_w: int = 1920,
    in_h: int = 1080
) -> Tuple[int, int, int, int]:
    """
    Calculates crop rectangle (cw, ch, crop_x, crop_y) for top reaction pane.
    Supports normalized bounding boxes or standard streamer corner presets.
    """
    target_aspect = 1080.0 / float(split_y)

    if facecam_box:
        bx, by, bw, bh = facecam_box
        cx = int((bx + bw / 2.0) * in_w)
        cy = int((by + bh / 2.0) * in_h)
        cw = min(in_w, max(int(bw * in_w * 1.6), 540))
        ch = int(cw / target_aspect)
        if ch > in_h:
            ch = in_h
            cw = int(ch * target_aspect)
        crop_x = max(0, min(in_w - cw, int(cx - cw / 2.0)))
        crop_y = max(0, min(in_h - ch, int(cy - ch / 2.0)))
        return cw, ch, crop_x, crop_y

    preset = (corner_preset or "auto").lower().strip()
    if preset == "top-right":
        cx, cy = int(in_w * 0.82), int(in_h * 0.25)
    elif preset == "bottom-right":
        cx, cy = int(in_w * 0.82), int(in_h * 0.75)
    elif preset == "bottom-left":
        cx, cy = int(in_w * 0.18), int(in_h * 0.75)
    elif preset in ("top-left", "auto"):
        cx, cy = int(in_w * 0.18), int(in_h * 0.25)
    else:
        cx, cy = int(in_w * 0.50), int(in_h * 0.50)

    cw = min(in_w, int(in_h * 0.65 * target_aspect))
    ch = int(cw / target_aspect)
    if ch > in_h:
        ch = in_h
        cw = int(ch * target_aspect)
    crop_x = max(0, min(in_w - cw, int(cx - cw / 2.0)))
    crop_y = max(0, min(in_h - ch, int(cy - ch / 2.0)))
    return cw, ch, crop_x, crop_y


def build_cupoftrending_filter(
    split_y: int = 920,
    facecam_crop: Optional[Tuple[int, int, int, int]] = None,
    badge_text: Optional[str] = None,
    badge_color: str = "0x00FF66",
    show_seam_divider: bool = True
) -> str:
    """
    Builds FFmpeg filtergraph for CupOfTrending dual-screen split presentation.
    Top pane: Facecam reaction scaled to 1080x{split_y}.
    Bottom pane: Gameplay action scaled to 1080x{1920 - split_y}.
    """
    bot_h = 1920 - split_y
    font_file = get_font_file_path()

    if facecam_crop:
        cw, ch, cx, cy = facecam_crop
        top_filter = f"[0:v]crop={cw}:{ch}:{cx}:{cy},scale=1080:{split_y}[top]"
    else:
        top_filter = (
            f"[0:v]scale=-2:{split_y},"
            f"crop=1080:{split_y}:(iw-1080)/2:(ih-{split_y})/2[top]"
        )

    bot_filter = f"[0:v]scale=-2:{bot_h},crop=1080:{bot_h}:(iw-1080)/2:0[bot]"
    graph_parts = [top_filter, bot_filter, "[top][bot]vstack[stacked]"]

    current_tag = "stacked"
    if show_seam_divider:
        div_y = split_y - 2
        div_color = badge_color.replace("#", "0x")
        graph_parts.append(
            f"[{current_tag}]drawbox=y={div_y}:h=4:color={div_color}@0.85:t=fill[div]"
        )
        current_tag = "div"

    if badge_text:
        clean_badge = badge_text.replace("'", "").replace(":", "-")
        tag_y = split_y - 32
        graph_parts.append(
            f"[{current_tag}]drawtext=fontfile='{font_file}':text='{clean_badge}':"
            f"fontcolor={badge_color}:fontsize=26:x=(1080-text_w)/2:y={tag_y}:"
            f"shadowcolor=black@0.9:shadowx=2:shadowy=2[v]"
        )
    else:
        graph_parts.append(f"[{current_tag}]null[v]")

    return ";".join(graph_parts)


def compose_viral_short_layout(
    input_video: Path,
    output_video: Path,
    hook_text: str = "WAIT FOR THE END 😭",
    badge_text: str = "🔴 LIVE STREAM CLIP",
    facecam_box: Optional[Tuple[float, float, float, float]] = None,
    fit_mode: str = "cupoftrending",
    video_top_y: Optional[int] = None,
    badge_color: str = "0x00FF66",
    facecam_corner: str = "auto"
) -> Path:
    """
    Renders professional 9:16 layout matching top viral YouTube Shorts.

    Args:
        input_video: Raw clipped gameplay video.
        output_video: Destination MP4 path.
        hook_text: Top hook header line.
        badge_text: Streamer & game info badge.
        facecam_box: Optional normalized facecam coordinates (x, y, w, h).
        fit_mode: 'cupoftrending' (dual-screen split), 'fill' (1080x1000 center action),
                  or 'fit' (1080x608 16:9 letterbox).
        video_top_y: Split seam Y position (for cupoftrending) or top offset (for fill/fit).
        badge_color: Hex color for streamer badge or seam divider.
        facecam_corner: Corner preset ('auto', 'top-left', 'top-right', 'bottom-left', 'bottom-right').

    Returns:
        Path to rendered 1080x1920 video.
    """
    output_video.parent.mkdir(parents=True, exist_ok=True)
    is_split_mode = fit_mode in ("cupoftrending", "split", "dual_split")

    if is_split_mode:
        in_w, in_h = get_video_dimensions(input_video)
        split_y = video_top_y if (video_top_y and 500 <= video_top_y <= 1400) else 920
        face_crop = compute_facecam_crop(
            facecam_box=facecam_box,
            corner_preset=facecam_corner,
            split_y=split_y,
            in_w=in_w,
            in_h=in_h,
        )
        filter_str = build_cupoftrending_filter(
            split_y=split_y,
            facecam_crop=face_crop,
            badge_text=badge_text,
            badge_color=badge_color
        )
        cmd = [
            str(FFMPEG_BIN), "-y",
            "-i", str(input_video),
            "-filter_complex", filter_str,
            "-map", "[v]",
            "-map", "0:a?",
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-crf", "21",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            str(output_video),
        ]
    else:
        filter_chain = []
        if fit_mode == "fit":
            video_y = video_top_y if video_top_y is not None else 656
            filter_chain.extend([
                "scale=1080:608:force_original_aspect_ratio=decrease",
                f"pad=1080:1920:0:{video_y}:color=black"
            ])
        else:
            video_y = video_top_y if video_top_y is not None else 480
            filter_chain.extend([
                "scale=-2:1000",
                "crop=1080:1000:(iw-1080)/2:(ih-1000)/2",
                f"pad=1080:1920:0:{video_y}:color=black"
            ])

        text_filters = generate_header_text_filters(
            hook_text, badge_text, video_top_y=video_y, badge_color=badge_color
        )
        filter_chain.extend(text_filters)
        vf = ",".join(filter_chain)
        cmd = [
            str(FFMPEG_BIN), "-y",
            "-i", str(input_video),
            "-vf", vf,
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-crf", "21",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            str(output_video),
        ]

    try:
        res = subprocess.run(cmd, capture_output=True, timeout=120)
        if res.returncode != 0:
            print(f"[!] Layout render warning: {res.stderr.decode('utf-8', errors='ignore')[-300:]}")
    except Exception as e:
        print(f"[!] Layout composition error: {e}")

    return output_video if output_video.exists() else input_video
