"""
Stage 7: Scene-Based Color Grading & Multi-Template Subtitles.
Applies procedural 3D .cube LUT (lut3d) + adaptive contrast/color curves.
Generates animated .ass subtitles (hormozi, minimal, cinema, karaoke) and burns into final MP4.
Exports final media assets to ./output/.
"""

import gc
import subprocess
from pathlib import Path
from src.config import ASSETS_DIR, FFMPEG_BIN, OUTPUT_DIR, WORKSPACE_DIR
from src.subtitle_styler import build_ass_subtitles
from src.auto_cut import get_video_dimensions
from utils.hw_accel import run_ffmpeg_with_qsv_fallback


ASSETS_LUT_DIR = Path("assets/luts").resolve()


def apply_color_grade_and_subtitles(
    video_path: Path,
    transcription_data: dict,
    base_name: str,
    grade_style: str = "vibrant_creator",
    subtitle_style: str = "hormozi",
    hook_title: str | None = None,
    add_subtitles: bool = True,
    custom_font: str | None = None,
    font_size: int | None = None,
    font_color: str | None = None,
) -> dict:
    """
    Applies 3D LUT color grading and optionally burns styled ASS subtitles with hook title.
    """
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"[Stage 7 - Grade & Subs] Color grading: '{grade_style}' | Subtitles: '{subtitle_style}' (enabled={add_subtitles})...")
    if hook_title:
        print(f"[Stage 7 - Grade & Subs] Burning Hook Headline: '{hook_title}'")

    # 1. Resolve 3D LUT file
    lut_file = ASSETS_LUT_DIR / f"{grade_style}.cube"
    if not lut_file.exists():
        lut_file = ASSETS_LUT_DIR / "vibrant_creator.cube"

    vf_filters = []
    lut_escaped = str(lut_file.resolve()).replace("\\", "/").replace(":", "\\:")
    if lut_file.exists():
        vf_filters.append(f"lut3d='{lut_escaped}'")

    ass_path = None
    if add_subtitles:
        width, height = get_video_dimensions(video_path)
        ass_path = build_ass_subtitles(
            transcription_data=transcription_data,
            style_name=subtitle_style,
            video_width=width,
            video_height=height,
            hook_title=hook_title,
            custom_font=custom_font,
            custom_font_size=font_size,
            custom_font_color=font_color,
        )
        ass_escaped = str(ass_path.resolve()).replace("\\", "/").replace(":", "\\:")
        fonts_dir = ASSETS_DIR / "fonts"
        fonts_escaped = str(fonts_dir.resolve()).replace("\\", "/").replace(":", "\\:")
        vf_filters.append(f"ass='{ass_escaped}':fontsdir='{fonts_escaped}'")

    vf_chain = ",".join(vf_filters) if vf_filters else "null"

    final_video = OUTPUT_DIR / f"{base_name}_viral_final.mp4"

    def build_grade_cmd(enc_args: list[str]) -> list[str]:
        return [
            str(FFMPEG_BIN), "-y",
            "-i", str(video_path),
            "-vf", vf_chain,
            *enc_args,
            "-c:a", "copy",
            str(final_video)
        ]

    try:
        run_ffmpeg_with_qsv_fallback(build_grade_cmd, desc="LUT grade and subtitle burn")
    except Exception:
        # If combined filter fails, fallback without LUT
        print("[Stage 7 - Grade & Subs] Warning: Retrying subtitle burn without 3D LUT...")
        def build_subs_only(enc_args: list[str]) -> list[str]:
            return [
                str(FFMPEG_BIN), "-y",
                "-i", str(video_path),
                "-vf", ass_filter,
                *enc_args,
                "-c:a", "copy",
                str(final_video)
            ]
        run_ffmpeg_with_qsv_fallback(build_subs_only, desc="subtitle burn fallback")

    # Copy standalone .ass and .srt to output
    final_ass = OUTPUT_DIR / f"{base_name}.ass"
    final_srt = OUTPUT_DIR / f"{base_name}.srt"
    final_ass.write_text(ass_path.read_text(encoding="utf-8"), encoding="utf-8")

    srt_src = WORKSPACE_DIR / "transcription.srt"
    if srt_src.exists():
        final_srt.write_text(srt_src.read_text(encoding="utf-8"), encoding="utf-8")

    gc.collect()
    print(f"[Stage 7 - Grade & Subs] Final video exported: {final_video.name}")
    return {
        "video": final_video,
        "ass": final_ass,
        "srt": final_srt
    }
