"""
Stage 00: Long-Form Video to Viral Shorts Pack Orchestrator.
Scans long horizontal videos (15-30min) audio-first, extracts top K viral moments (45-60s)
snapped to sentence boundaries, reframes to 9:16 vertical, and exports a production-ready pack.
"""

import gc
import json
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any, Optional

from src.config import FFMPEG_BIN, OUTPUT_DIR, WORKSPACE_DIR
from src.transcribe import transcribe_video
from src.viral.v01_ingest import ingest_media
from src.viral.shorts_scorer import (
    extract_scan_audio, find_candidate_windows, score_candidate_windows,
    select_top_moments_nms, re_rank_with_gemini
)
from utils.hw_accel import run_ffmpeg_with_qsv_fallback
from utils.resource_guard import ResourceGuard, reclaim_memory


def slice_short_candidate(
    src_video: Path,
    start_s: float,
    end_s: float,
    output_path: Path
) -> Path:
    """Slices a keyframe-aligned clip with dialogue preservation padding and micro-fadeout."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    pad_start = max(0.0, start_s - 0.12)
    pad_end = end_s + 0.35
    duration = max(1.0, pad_end - pad_start)
    fade_start = max(0.0, duration - 0.25)

    def build_slice_cmd(enc_args: list[str]) -> list[str]:
        return [
            str(FFMPEG_BIN), "-y",
            "-ss", f"{pad_start:.3f}",
            "-i", str(src_video),
            "-t", f"{duration:.3f}",
            *enc_args,
            "-af", f"afade=t=out:st={fade_start:.3f}:d=0.25",
            "-c:a", "aac",
            "-avoid_negative_ts", "make_zero",
            str(output_path)
        ]

    run_ffmpeg_with_qsv_fallback(build_slice_cmd, desc=f"slice short {output_path.stem}")
    return output_path


def slice_candidate_transcription(master_transcript: dict, start_s: float, end_s: float) -> dict:
    """Slices segments/words from master transcript for candidate and offsets timestamps."""
    pad_start = max(0.0, start_s - 0.12)
    pad_end = end_s + 0.35
    clip_dur = max(1.0, pad_end - pad_start)
    sliced_segments, full_text = [], []
    for seg in master_transcript.get("segments", []):
        s_start, s_end = float(seg.get("start", 0.0)), float(seg.get("end", 0.0))
        if s_end > pad_start and s_start < pad_end:
            new_s_start = max(0.0, s_start - pad_start)
            new_s_end = min(clip_dur, max(new_s_start + 0.05, s_end - pad_start))
            new_words = []
            for w in seg.get("words", []):
                w_s, w_e = float(w.get("start", 0.0)), float(w.get("end", 0.0))
                if w_e > pad_start and w_s < pad_end:
                    new_words.append({
                        **w,
                        "start": max(0.0, round(w_s - pad_start, 3)),
                        "end": min(round(clip_dur, 3), max(0.05, round(w_e - pad_start, 3))),
                    })
            new_seg = {**seg, "start": round(new_s_start, 3), "end": round(new_s_end, 3), "words": new_words}
            sliced_segments.append(new_seg)
            if seg.get("text"):
                full_text.append(seg["text"].strip())
    return {
        "text": " ".join(full_text),
        "segments": sliced_segments,
        "language": master_transcript.get("language", "en"),
        "duration": round(clip_dur, 3),
    }


def generate_upload_plan(
    shorts_meta: list[dict],
    pack_dir: Path,
    base_name: str
) -> Path:
    """Generates a multi-platform social media upload plan with titles and hashtags."""
    plan_path = pack_dir / "UPLOAD_PLAN.md"
    lines = [
        f"# Viral Shorts Upload Plan: {base_name}",
        f"\nGenerated {len(shorts_meta)} high-retention 9:16 vertical shorts from master video.\n",
        "## Performance Overview\n",
        "| Short | Duration | Viral Score | Hook Score | Best Posting Time |",
        "|---|---|---|---|---|"
    ]

    post_times = [
        "Day 1 - 09:30 AM", "Day 2 - 12:45 PM", "Day 3 - 06:15 PM",
        "Day 4 - 08:30 PM", "Day 5 - 05:00 PM"
    ]
    for idx, item in enumerate(shorts_meta):
        time_slot = post_times[idx % len(post_times)]
        lines.append(
            f"| Short #{idx+1} | {item['duration']}s | "
            f"**{item['viral_score']}/100** | {item['hook_score']}/100 | {time_slot} |"
        )

    lines.append("\n---\n\n## Platform Posting Guide\n")
    for idx, item in enumerate(shorts_meta):
        num = idx + 1
        title = item.get("suggested_title", f"The Real Secret of {base_name.replace('_', ' ').title()}")
        lines.extend([
            f"### Short #{num}: `{item['video_filename']}`",
            f"- **Clip Range:** {item['start']}s -> {item['end']}s",
            f"- **Viral Score:** {item['viral_score']} / 100",
            f"- **Opening Hook:** \"{item['text'][:90]}...\"",
            f"- **YouTube Shorts Title:** {title} #Shorts",
            "- **Instagram Caption:**",
            f"  > Stop scrolling! {item['text'][:140]}... Check out the full breakdown in bio! 🚀",
            "  > ",
            "  > #shorts #viral #growth #trending #learnontiktok #contentcreator",
            f"- **Cover Thumbnail:** `{item['cover_filename']}`",
            "\n"
        ])

    with open(plan_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    return plan_path


def cleanup_temp_workspace():
    """Removes temporary intermediate files per-short and trims working set memory."""
    patterns = ["*.rawvideo", "mastered_*.mp4", "reframed_*.mp4", "temp_viral_cut.mp4", "motion_composited.mp4"]
    for pattern in patterns:
        for p in WORKSPACE_DIR.glob(pattern):
            try:
                p.unlink(missing_ok=True)
            except Exception:
                pass
    reclaim_memory()


def orchestrate_long_to_shorts(
    input_source: str,
    top_k: int = 4,
    clip_duration: float = 58.0,
    min_clip_duration: float = 30.0,
    max_clip_duration: float = 60.0,
    lang: str = "auto",
    style: str = "hormozi",
    grade: str = "vibrant",
    bg_mode: str = "keep",
    hook_mode: bool = False,
    aspect: str = "9:16",
    reframe: bool = True,
    reframe_mode: str = "face_track",
    broll_mode: str = "hybrid",
    broll_interval: float = 5.0,
    generate_thumb: bool = True,
    music_file: Optional[Path] = None,
    target_topics: Optional[List[str]] = None,
    progress_callback: Optional[Any] = None,
    project_id: Optional[str] = None,
    use_memes: bool = False,
    add_subtitles: bool = True,
    custom_font: Optional[str] = None,
    font_size: Optional[int] = None,
    font_color: Optional[str] = None,
) -> dict:
    """Extracts top K vertical shorts from long horizontal video in memory-safe sequence."""
    from studio_pipeline import run_studio_pipeline

    def report(pct: float, msg: str):
        if progress_callback:
            try:
                progress_callback(pct, msg)
            except Exception:
                pass

    top_k = max(1, min(50, int(top_k)))
    clip_dur = max(min_clip_duration, min(max_clip_duration, float(clip_duration)))
    start_time = time.time()

    print("\n" + "=" * 68)
    print("  AI VIRAL SHORTS PACK ORCHESTRATOR (00_LONG_TO_SHORTS)")
    print(f"  Input: {input_source} | Top-K: {top_k} | Target Duration: {clip_dur}s")
    print("=" * 68 + "\n")

    # Step 1: Ingest source media
    report(8.0, "Downloading and ingesting source video...")
    src_video, _ = ingest_media(input_source, target_fps=30)
    base_name = src_video.stem.replace("norm_", "")

    # Step 2: Memory-safe audio-first scan (<300MB RAM)
    report(18.0, "Extracting audio for speech analysis...")
    scan_audio = extract_scan_audio(src_video)

    # Step 3: VAD-chunked transcription via native CTranslate2 int8
    report(28.0, "Transcribing full video with Whisper (CPU int8)...")
    transcript, _, _ = transcribe_video(scan_audio, lang_mode=lang)
    segments = transcript.get("segments", [])
    if not segments:
        duration_s = transcript.get("duration", 58.0)
        segments = [{"start": 0.0, "end": max(float(duration_s), 10.0), "text": "Viral Clip Highlight", "words": []}]

    # Step 4: Candidate windowing & multi-signal scoring
    report(45.0, "Evaluating candidate windows & AI viral scoring...")
    candidates = find_candidate_windows(
        segments, target_duration=clip_dur, min_duration=min_clip_duration, max_duration=max_clip_duration, target_topics=target_topics
    )
    scored = score_candidate_windows(candidates, scan_audio)
    scored = re_rank_with_gemini(scored)

    # Step 5: NMS Selection of distinct moments
    selected = select_top_moments_nms(scored, top_k=top_k, min_gap_seconds=60.0)
    report(55.0, f"Selected Top {len(selected)} viral moments.")

    # Step 6: Create Pack Deliverables Directory
    pack_dir = OUTPUT_DIR / f"{base_name}_shorts_pack"
    pack_dir.mkdir(parents=True, exist_ok=True)
    candidates_dir = WORKSPACE_DIR / "shorts_candidates"
    candidates_dir.mkdir(parents=True, exist_ok=True)

    shorts_meta = []
    total_moments = len(selected)
    for idx, moment in enumerate(selected):
        short_num = idx + 1
        base_pct = 55.0 + (idx / total_moments) * 40.0
        slice_pct = 40.0 / total_moments
        report(base_pct, f"Clip {short_num}/{total_moments}: slicing highlight...")

        final_video_name = f"short_{short_num:02d}_viral.mp4"
        cover_name = f"short_{short_num:02d}_cover.jpg"
        dest_video = pack_dir / final_video_name
        dest_cover = pack_dir / cover_name

        if not (dest_video.exists() and dest_video.stat().st_size > 100000):
            with ResourceGuard.stage(f"short_{short_num:02d}"):
                if not src_video.exists():
                    src_video, _ = ingest_media(input_source, target_fps=30)
                raw_clip = candidates_dir / f"clip_{short_num:02d}_raw.mp4"
                slice_short_candidate(src_video, moment["start"], moment["end"], raw_clip)

                def sub_progress(p: float, m: str):
                    report(base_pct + (p / 100.0) * slice_pct, f"Clip {short_num}/{total_moments}: {m}")

                cand_transcript = slice_candidate_transcription(transcript, moment["start"], moment["end"])
                res = run_studio_pipeline(
                    input_source=str(raw_clip), lang=lang, style=style, grade=grade, bg_mode=bg_mode,
                    hook_mode=hook_mode, aspect=aspect, reframe=reframe, reframe_mode=reframe_mode,
                    broll_mode=broll_mode, broll_interval=broll_interval, generate_thumb=generate_thumb,
                    music_file=music_file, progress_callback=sub_progress, project_id=project_id,
                    use_memes=use_memes, add_subtitles=add_subtitles, custom_font=custom_font,
                    font_size=font_size, font_color=font_color, precomputed_transcription=cand_transcript,
                )
                shutil.copy2(res["video"], dest_video)
                if "thumbnail_9_16" in res and res["thumbnail_9_16"].exists():
                    shutil.copy2(res["thumbnail_9_16"], dest_cover)

        shorts_meta.append({
            "index": short_num, "video_filename": final_video_name, "cover_filename": cover_name,
            "start": moment["start"], "end": moment["end"], "duration": moment["duration"],
            "viral_score": moment["viral_score"], "hook_score": moment["hook_score"],
            "energy_score": moment["energy_score"], "payoff_score": moment["payoff_score"],
            "suggested_title": moment.get("suggested_title", f"The Real Secret of {base_name.title()}"),
            "text": moment["text"],
        })

        # Save progressive manifest so library can show completed clips in real time
        manifest_path = pack_dir / "shorts_manifest.json"
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump({"video_name": base_name, "shorts": shorts_meta}, f, indent=2)

        if project_id:
            try:
                from src.web_studio.projects_manager import update_project_status
                update_project_status(
                    project_id, status="processing", progress=round(base_pct + slice_pct, 1),
                    clips_count=short_num, thumbnail=str(dest_cover) if dest_cover.exists() else None,
                    progress_message=f"Clip {short_num}/{total_moments} completed & ready to view",
                )
            except Exception:
                pass

        cleanup_temp_workspace()

    manifest_path = pack_dir / "shorts_manifest.json"
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump({"video_name": base_name, "shorts": shorts_meta}, f, indent=2)
    plan_path = generate_upload_plan(shorts_meta, pack_dir, base_name)
    report(100.0, f"Completed! Generated {len(shorts_meta)} viral clips.")

    return {"pack_dir": pack_dir, "manifest": manifest_path, "upload_plan": plan_path, "shorts": shorts_meta, "clips": shorts_meta}
