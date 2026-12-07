"""
Unified AI Viral Video Production & Editing Studio CLI.
Coordinates 8 sequential, memory-safe stages for Windows 11 Intel i5 / Iris Xe:
1. Smart Ingest & CFR Normalization (v01_ingest)
2. Broadcast Vocal Mastering & Denoising (v02_audio_master)
3. Dead-Air Trim & Viral Hook Restructure (v03_viral_director)
4. Scene-Aware Background Blur & Lighting (v04_background_fx)
5. Automated Remotion Motion Graphics (v05_motion_graphics)
6. Dynamic SFX & Adaptive Music Ducking (v06_sound_design)
7. 3D LUT Color Grading & Subtitles (v07_grade_and_subs)
8. High-CTR Viral Thumbnails (v08_thumbnail)
"""

import argparse
import gc
import sys
import time
from pathlib import Path

from src.config import ensure_directories, WORKSPACE_DIR, OUTPUT_DIR
from src.auto_cut import get_video_dimensions
from src.viral.sfx_generator import ensure_all_sfx
from src.viral.lut_generator import ensure_all_luts
from src.viral.v00_long_to_shorts import orchestrate_long_to_shorts
from src.viral.v01_ingest import ingest_media
from src.viral.v02_audio_master import master_vocal_chain
from src.viral.v03_viral_director import execute_viral_direction
from src.viral.v03b_auto_reframe import execute_auto_reframe
from src.viral.v04_background_fx import apply_background_fx
from src.viral.v04b_broll_engine import execute_broll_pipeline
from src.viral.v05_motion_graphics import apply_motion_graphics
from src.viral.v06_sound_design import apply_sound_design
from src.viral.v07_grade_and_subs import apply_color_grade_and_subtitles
from src.viral.v08_thumbnail import generate_viral_thumbnails
from utils.resource_guard import ResourceGuard, reclaim_memory

GRADE_MAP = {
    "vibrant": "vibrant_creator", "vibrant_creator": "vibrant_creator",
    "teal_orange": "teal_orange", "moody": "moody_dark", "moody_dark": "moody_dark",
    "studio": "clean_studio", "clean_studio": "clean_studio",
}

def parse_arguments() -> argparse.Namespace:
    """Parses studio CLI options."""
    parser = argparse.ArgumentParser(description="Local-first AI Viral Video Production & Editing Studio")
    parser.add_argument("--input", "-i", default=None, required=False, help="Input video URL or local file path (optional)")
    parser.add_argument("--lang", "-l", choices=["auto", "en", "hi", "hinglish"], default="auto")
    parser.add_argument("--style", "-s", choices=["default", "hormozi", "mrbeast", "minimal", "tiktok", "neon", "podcast", "cinema", "karaoke"], default="hormozi")
    parser.add_argument("--grade", "-g", default="vibrant", help="3D LUT color grade preset")
    parser.add_argument("--bg-mode", choices=["keep", "bokeh", "cyber_studio", "scene_dynamic"], default="keep")
    parser.add_argument("--aspect", choices=["16:9", "9:16", "auto"], default="auto")
    parser.add_argument("--reframe", action="store_true", default=False, help="Force auto-reframe 16:9 -> 9:16")
    parser.add_argument("--reframe-mode", choices=["face_track", "split_two", "blur_pad", "split_gameplay"], default="face_track")
    parser.add_argument("--gameplay-theme", choices=["minecraft", "subway", "asmr"], default="minecraft", help="Bottom loop for split_gameplay mode")
    parser.add_argument("--hook-mode", action="store_true", default=False, help="Enable viral cold-open teaser")
    parser.add_argument("--hook-title", default=None, help="Custom curiosity headline burned at top during first 3.5s")
    parser.add_argument("--broll", choices=["off", "stock", "ai", "hybrid"], default="hybrid")
    parser.add_argument("--broll-interval", type=float, default=5.0, help="B-roll target interval in seconds")
    parser.add_argument("--thumbnail", action=argparse.BooleanOptionalAction, default=True)
    parser.add_argument("--music", type=Path, default=None, help="Custom background music file")
    parser.add_argument("--memes", action="store_true", default=False, help="Enable automatic punchline memes")
    parser.add_argument("--extract-shorts", action="store_true", help="Extract top K viral 9:16 shorts (15-30min)")
    parser.add_argument("--top-k", type=int, default=4, help="Number of viral shorts to extract (3-5)")
    parser.add_argument("--clip-duration", type=float, default=58.0, help="Target clip duration in seconds (45-60)")
    return parser.parse_args()


def run_studio_pipeline(
    input_source: str, lang: str = "auto", style: str = "hormozi", grade: str = "vibrant",
    bg_mode: str = "keep", hook_mode: bool = False, aspect: str = "auto", reframe: bool = False,
    reframe_mode: str = "face_track", broll_mode: str = "hybrid", broll_interval: float = 5.0,
    generate_thumb: bool = True, music_file: Path = None, extract_shorts: bool = False,
    top_k: int = 4, clip_duration: float = 58.0, min_clip_duration: float = 30.0,
    max_clip_duration: float = 60.0, hook_title: str | None = None, gameplay_theme: str = "minecraft",
    use_memes: bool = False, target_topics: Optional[List[str]] = None, progress_callback: Any = None,
    project_id: Optional[str] = None, add_subtitles: bool = True, custom_font: Optional[str] = None,
    font_size: Optional[int] = None, font_color: Optional[str] = None, cut_long_pauses: bool = True,
    pause_threshold_ms: int = 1200, remove_filler_words: bool = True,
    precomputed_transcription: Optional[dict] = None,
) -> dict:
    """Executes viral production or shorts extraction."""
    if extract_shorts:
        return orchestrate_long_to_shorts(
            input_source=input_source, top_k=top_k, clip_duration=clip_duration,
            min_clip_duration=min_clip_duration, max_clip_duration=max_clip_duration,
            lang=lang, style=style, grade=grade, bg_mode=bg_mode, hook_mode=hook_mode,
            aspect=aspect, reframe=reframe, reframe_mode=reframe_mode,
            broll_mode=broll_mode, broll_interval=broll_interval,
            generate_thumb=generate_thumb, music_file=music_file,
            target_topics=target_topics, progress_callback=progress_callback,
            project_id=project_id, use_memes=use_memes, add_subtitles=add_subtitles,
            custom_font=custom_font, font_size=font_size, font_color=font_color,
        )

    start_time = time.time()
    ensure_directories()
    reclaim_memory()

    def report_progress(pct: float, msg: str):
        if progress_callback:
            try:
                progress_callback(pct, msg)
            except Exception:
                pass

    report_progress(5.0, "Initializing pipeline and assets...")

    # Pre-generate or verify procedural assets
    ensure_all_sfx(Path("assets/sfx"), Path("assets/music"))
    ensure_all_luts(Path("assets/luts"))

    grade_key = GRADE_MAP.get(grade, "vibrant_creator")

    print("\n" + "=" * 68)
    print("      AI VIRAL VIDEO PRODUCTION & EDITING STUDIO")
    print(f"      Input:     {input_source}")
    print(f"      Lang:      {lang} | Style: {style}")
    print(f"      Grade:     {grade_key} | BG Mode: {bg_mode}")
    print(f"      Aspect:    {aspect} | Reframe: {reframe_mode if (reframe or aspect == '9:16') else 'bypass'}")
    print(f"      Hook Mode: {hook_mode} | B-Roll: {broll_mode} (~{broll_interval}s)")
    print(f"      Thumbnails: {generate_thumb}")
    print("=" * 68 + "\n")

    # Stage 1: Smart Ingest
    report_progress(10.0, "Ingesting and normalizing video...")
    norm_video, norm_wav = ingest_media(input_source, target_fps=30)
    base_name = norm_video.stem.replace("norm_", "")

    # Stage 2: Broadcast Vocal Mastering & Denoising
    report_progress(25.0, "Mastering dialogue audio and denoising...")
    mastered_video, mastered_wav = master_vocal_chain(norm_video, norm_wav, enable_denoise=True)

    # Stage 3: Dead-Air Trim & Viral Hook Restructure
    report_progress(40.0, "Dead-air trimming and viral transcription...")
    cut_video, transcription, viral_report = execute_viral_direction(
        mastered_video, mastered_wav, lang_mode=lang, hook_mode=hook_mode,
        precomputed_transcription=precomputed_transcription
    )

    # Stage 3b: Smart Auto-Reframe (16:9 -> 9:16 Vertical)
    report_progress(55.0, "Smart auto-reframing to vertical format...")
    target_aspect = "9:16" if (reframe or aspect == "9:16") else aspect
    reframed_video, was_reframed = execute_auto_reframe(
        cut_video,
        aspect=target_aspect,
        reframe_mode=reframe_mode,
        gameplay_theme=gameplay_theme,
    )

    # Stage 4: Scene-Aware Background Blur & Lighting
    report_progress(65.0, "Background visual effects and semantic B-roll...")
    bg_processed_video = apply_background_fx(reframed_video, bg_mode=bg_mode)

    # Stage 4b: Semantic B-Roll Engine & Visual Query Planner
    width, height = get_video_dimensions(bg_processed_video)
    broll_video, broll_edl_path = execute_broll_pipeline(
        video_path=bg_processed_video,
        transcription_data=transcription,
        broll_mode=broll_mode,
        interval_sec=broll_interval,
        width=width,
        height=height,
        fps=30
    )

    # Stage 5: Automated Animated Motion Graphics (Remotion)
    report_progress(78.0, "Rendering animated motion graphics...")
    motion_video, manifest_path = apply_motion_graphics(
        broll_video, transcription, width=width, height=height, fps=30
    )

    # Stage 5b: Punchline Meme Overlay Engine
    if use_memes:
        report_progress(82.0, "Selecting and compositing punchline memes...")
        try:
            from src.viral.meme_fetcher import MemeFetcher, composite_memes_on_video
            meme_plans = MemeFetcher().plan_meme_insertion(transcription, target_count=2)
            if meme_plans:
                print(f"[Meme Engine] Compositing {len(meme_plans)} punchline memes onto video...")
                motion_video = composite_memes_on_video(
                    motion_video, meme_plans, width=width, height=height, output_path=WORKSPACE_DIR / "meme_composited.mp4"
                )
        except Exception as e:
            print(f"[Meme Engine Warning] Could not apply memes: {e}")

    # Stage 6: Dynamic SFX & Adaptive Music Ducking
    report_progress(88.0, "Synthesizing dynamic SFX and music ducking...")
    sound_video = apply_sound_design(
        motion_video,
        manifest_path,
        hook_mode=hook_mode,
        broll_edl_path=broll_edl_path,
        custom_music_path=music_file
    )

    # Stage 7: 3D LUT Color Grading & Subtitles
    report_progress(93.0, "Applying 3D LUT color grade and animated subtitles...")
    resolved_hook = hook_title
    if not resolved_hook and viral_report.get("suggested_titles"):
        resolved_hook = viral_report["suggested_titles"][0][:45]

    final_assets = apply_color_grade_and_subtitles(
        video_path=sound_video,
        transcription_data=transcription,
        base_name=base_name,
        grade_style=grade_key,
        subtitle_style=style,
        hook_title=resolved_hook,
        add_subtitles=add_subtitles,
        custom_font=custom_font,
        font_size=font_size,
        font_color=font_color,
    )

    # Stage 8: High-CTR Viral Thumbnails
    if generate_thumb:
        report_progress(97.0, "Generating high-CTR viral thumbnails...")
        headline = "SECRET TRICK EXPOSED"
        if viral_report.get("suggested_titles"):
            headline = viral_report["suggested_titles"][0][:26]
        thumb_16_9, thumb_9_16 = generate_viral_thumbnails(
            video_path=final_assets["video"],
            base_name=base_name,
            viral_headline=headline
        )
        final_assets["thumbnail_16_9"] = thumb_16_9
        final_assets["thumbnail_9_16"] = thumb_9_16

    report_progress(100.0, "Production complete!")

    elapsed = round(time.time() - start_time, 2)
    print("\n" + "=" * 68)
    print(f"  STUDIO PRODUCTION COMPLETE IN {elapsed}s")
    print(f"  Final Video:      {final_assets['video']}")
    print(f"  Deliverables: {final_assets['video']} | Subs: {final_assets['ass']}")
    if "thumbnail_16_9" in final_assets:
        print(f"  Thumbnails: 16:9={final_assets['thumbnail_16_9']} | 9:16={final_assets['thumbnail_9_16']}")
    print(f"  Viral Report: {WORKSPACE_DIR / 'viral_report.json'}\n" + "=" * 68 + "\n")

    reclaim_memory()
    return final_assets


if __name__ == "__main__":
    args = parse_arguments()
    if not args.input:
        candidates = list(WORKSPACE_DIR.glob("*.mp4")) + list(Path("input").glob("*.mp4"))
        if candidates:
            args.input = str(candidates[0])
            print(f"[Studio Pipeline] No input specified. Auto-detected workspace video: {args.input}")
        else:
            print("[Studio Pipeline] No input specified. Starting Web Studio API (http://127.0.0.1:8000)...")
            import uvicorn
            from src.web_studio.server import app
            uvicorn.run(app, host="127.0.0.1", port=8000)
            sys.exit(0)
    try:
        run_studio_pipeline(
            input_source=args.input,
            lang=args.lang,
            style=args.style,
            grade=args.grade,
            bg_mode=args.bg_mode,
            hook_mode=args.hook_mode,
            aspect=args.aspect,
            reframe=args.reframe,
            reframe_mode=args.reframe_mode,
            broll_mode=args.broll,
            broll_interval=args.broll_interval,
            generate_thumb=args.thumbnail,
            music_file=args.music,
            extract_shorts=args.extract_shorts,
            top_k=args.top_k,
            clip_duration=args.clip_duration,
            hook_title=args.hook_title,
            gameplay_theme=args.gameplay_theme,
            use_memes=args.memes,
        )
    except Exception as exc:
        print(f"\n[Error] Studio pipeline failed: {exc}", file=sys.stderr)
        sys.exit(1)
