"""
Unified AI Video Editing & Subtitle Pipeline CLI.
Coordinates Ingestion, Audio Mastering, Silence Trimming, Transcription, and Subtitle Burn-In.

Usage:
  python edit_pipeline.py --input "<URL_OR_LOCAL_PATH>" --lang auto --style hormozi --denoise --cut-silence
"""

import argparse
import sys
import time
from pathlib import Path

from src.config import OUTPUT_DIR, WORKSPACE_DIR, ensure_directories
from src.ingest import ingest_input, sanitize_filename
from src.audio_master import master_audio
from src.auto_cut import execute_auto_cut, get_video_dimensions
from src.transcribe import transcribe_video
from src.subtitle_styler import build_ass_subtitles
from src.burn_subtitles import burn_subtitles_to_video, export_final_assets


def parse_arguments() -> argparse.Namespace:
    """
    Parses command-line arguments for the video editing pipeline.
    
    Returns:
        argparse.Namespace: Parsed CLI options.
    """
    parser = argparse.ArgumentParser(
        description="Local-first AI Video Editing & Subtitle Pipeline for Windows 11"
    )
    parser.add_argument(
        "--input", "-i",
        required=True,
        help="Input video source: YouTube/Instagram/Drive URL or local file path"
    )
    parser.add_argument(
        "--lang", "-l",
        choices=["auto", "en", "hi", "hinglish"],
        default="auto",
        help="Transcription language mode: auto, en, hi (Devanagari), or hinglish (Roman script)"
    )
    parser.add_argument(
        "--style", "-s",
        choices=["hormozi", "minimal", "cinema", "karaoke"],
        default="hormozi",
        help="Visual subtitle template: hormozi, minimal, cinema, or karaoke"
    )
    parser.add_argument(
        "--denoise",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Apply neural/spectral audio denoising blended 80/20 with vocal mastering"
    )
    parser.add_argument(
        "--cut-silence",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Detect and trim dead pauses (>0.65s) with punch-in zoom cuts"
    )
    parser.add_argument(
        "--cinema-crop",
        action="store_true",
        default=False,
        help="Apply cinematic 2.35:1 aspect ratio crop (recommended for cinema style)"
    )
    parser.add_argument(
        "--model-size",
        default=None,
        help="Faster-whisper model size (small, medium, base, etc.)"
    )

    return parser.parse_args()


def run_pipeline(
    input_source: str,
    lang: str = "auto",
    style: str = "hormozi",
    denoise: bool = True,
    cut_silence: bool = True,
    cinema_crop: bool = False,
    model_size: str = None
) -> dict:
    """
    Executes all pipeline stages sequentially.
    
    Returns:
        dict: Summary of final generated asset paths.
    """
    start_time = time.time()
    ensure_directories()

    print("=" * 65)
    print("   AI VIDEO EDITING & SUBTITLE PIPELINE")
    print(f"   Input:   {input_source}")
    print(f"   Lang:    {lang}")
    print(f"   Style:   {style}")
    print(f"   Denoise: {denoise}")
    print(f"   Cut:     {cut_silence}")
    print("=" * 65)

    # Stage 1: Smart Ingestion
    print("\n[Stage 1/5] Ingesting & Normalizing Video...")
    normalized_video = ingest_input(input_source)
    base_name = sanitize_filename(normalized_video.stem.replace("norm_", ""))

    # Stage 2: Audio Denoise & Broadcast Mastering
    print("\n[Stage 2/5] Denoising & Mastering Vocal Audio...")
    mastered_video, mastered_wav = master_audio(normalized_video, enable_denoise=denoise)

    # Stage 3: Video Analysis & Auto-Cut
    print("\n[Stage 3/5] Analyzing Pacing & Executing Auto-Cut...")
    temp_cut_video = WORKSPACE_DIR / "temp_cut.mp4"
    cut_video = execute_auto_cut(
        video_path=mastered_video,
        wav_path=mastered_wav,
        output_path=temp_cut_video,
        cut_silence=cut_silence
    )

    # Stage 4: Multilingual & Hinglish Transcription
    print("\n[Stage 4/5] Transcribing Audio with Word-Level Timestamps...")
    transcription_data, json_path, srt_path = transcribe_video(
        video_or_audio_path=cut_video,
        lang_mode=lang,
        model_size=model_size
    )

    # Stage 5: Multi-Template Animated Subtitles & Burn-In
    print(f"\n[Stage 5/5] Generating '{style}' Subtitles & Burning In...")
    width, height = get_video_dimensions(cut_video)
    ass_path = build_ass_subtitles(
        transcription_data=transcription_data,
        style_name=style,
        video_width=width,
        video_height=height
    )

    burned_temp_mp4 = WORKSPACE_DIR / f"burned_{style}.mp4"
    burn_subtitles_to_video(
        video_path=cut_video,
        ass_path=ass_path,
        output_mp4=burned_temp_mp4,
        cinema_crop=(cinema_crop or (style == "cinema" and cinema_crop))
    )

    # Export Final Assets
    final_assets = export_final_assets(
        final_video=burned_temp_mp4,
        ass_path=ass_path,
        srt_path=srt_path,
        base_name=base_name
    )

    elapsed = round(time.time() - start_time, 2)
    print("\n" + "=" * 65)
    print(f" PIPELINE COMPLETED SUCCESSFULLY IN {elapsed}s")
    print(f" Final Video: {final_assets['video']}")
    print(f" Subtitle ASS: {final_assets['ass']}")
    print(f" Subtitle SRT: {final_assets['srt']}")
    print("=" * 65)

    return final_assets


if __name__ == "__main__":
    args = parse_arguments()
    try:
        run_pipeline(
            input_source=args.input,
            lang=args.lang,
            style=args.style,
            denoise=args.denoise,
            cut_silence=args.cut_silence,
            cinema_crop=args.cinema_crop,
            model_size=args.model_size
        )
    except Exception as exc:
        print(f"\n[Error] Pipeline execution failed: {exc}", file=sys.stderr)
        sys.exit(1)
