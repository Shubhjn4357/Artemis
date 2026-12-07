"""
Stage 04b: Semantic B-Roll Engine & Visual Query Planner.
Segments transcript into ~5s topic windows snapped to sentence boundaries.
Acquires stock/AI visuals and applies Ken Burns motion and PiP framing.
Composites B-roll overlays onto video timeline and exports broll_edl.json.
"""

import gc
import json
import random
import subprocess
from pathlib import Path
from src.config import FFMPEG_BIN, WORKSPACE_DIR
from src.viral.broll_fetcher import acquire_broll_asset
from src.viral.broll_motion import render_ken_burns_clip, render_pip_card_clip
from utils.hw_accel import run_ffmpeg_with_qsv_fallback


def plan_broll_segments(
    transcription_data: dict,
    target_interval_sec: float = 5.0,
    min_window_sec: float = 4.2,
    max_window_sec: float = 6.8
) -> list[dict]:
    """
    Analyzes transcript word/sentence boundaries to plan non-intrusive B-roll cut points.
    Rules:
    - Never insert B-roll during first 3.0s (establish speaker face trust).
    - Snap to natural phrase/sentence boundaries.
    - Max 50-60% total runtime coverage (alternating A-roll / B-roll).
    """
    segments = transcription_data.get("segments", [])
    total_dur = transcription_data.get("duration", 10.0)

    if not segments or total_dur < 7.0:
        print("[Stage 04b - B-Roll] Video too short for semantic B-roll insertion.")
        return []

    planned_windows = []
    current_time = 3.5  # Start after first 3.5s
    broll_active = False

    for s in segments:
        s_start = s["start"]
        s_end = s["end"]

        # Only evaluate once we pass current_time
        if s_start < current_time:
            continue

        s_dur = s_end - s_start
        if not broll_active:
            # Plan a B-roll window if sentence is substantial
            if s_dur >= min_window_sec:
                win_dur = min(s_dur, max_window_sec)
                # 75% full-screen cutaway, 25% PiP card
                mode = "cutaway" if random.random() < 0.75 else "pip"
                planned_windows.append({
                    "start": round(s_start, 2),
                    "end": round(s_start + win_dur, 2),
                    "duration": round(win_dur, 2),
                    "topic_text": s["text"],
                    "mode": mode,
                    "transition": "crossfade"
                })
                current_time = s_start + win_dur + target_interval_sec  # Enforce gap
                broll_active = False
            else:
                current_time = s_end + 1.0

    return planned_windows


def execute_broll_pipeline(
    video_path: Path,
    transcription_data: dict,
    broll_mode: str = "hybrid",
    interval_sec: float = 5.0,
    width: int = 1080,
    height: int = 1920,
    fps: int = 30
) -> tuple[Path, Path]:
    """
    Coordinates asset fetching, Ken Burns rendering, and timeline compositing.
    
    Returns:
        tuple[Path, Path]: (composited_video_path, broll_edl_path)
    """
    if broll_mode == "off":
        print("[Stage 04b - B-Roll] Mode is 'off'. Bypassing B-roll insertion.")
        dummy_edl = WORKSPACE_DIR / "broll_edl.json"
        dummy_edl.write_text(json.dumps([], indent=2), encoding="utf-8")
        return video_path, dummy_edl

    print(f"\n[Stage 04b - B-Roll] Planning semantic B-roll ({broll_mode} mode, ~{interval_sec}s interval)...")
    planned = plan_broll_segments(transcription_data, target_interval_sec=interval_sec)

    if not planned:
        dummy_edl = WORKSPACE_DIR / "broll_edl.json"
        dummy_edl.write_text(json.dumps([], indent=2), encoding="utf-8")
        return video_path, dummy_edl

    rendered_edl = []
    # Build each B-roll clip sequentially with memory cleanup
    for i, item in enumerate(planned):
        print(f"[Stage 04b - B-Roll] Fetching B-roll {i+1}/{len(planned)}: \"{item['topic_text'][:30]}...\" ({item['mode']})")
        raw_asset = acquire_broll_asset(item["topic_text"], mode=broll_mode, width=width, height=height)

        clip_out = WORKSPACE_DIR / f"broll_rendered_{i}_{item['mode']}.mp4"
        if item["mode"] == "cutaway":
            render_ken_burns_clip(raw_asset, clip_out, duration_sec=item["duration"], width=width, height=height, fps=fps)
        else:
            render_pip_card_clip(raw_asset, clip_out, duration_sec=item["duration"], main_width=width, main_height=height, fps=fps)

        rendered_edl.append({
            **item,
            "file_path": str(clip_out.resolve())
        })
        gc.collect()

    edl_path = WORKSPACE_DIR / "broll_edl.json"
    edl_path.write_text(json.dumps(rendered_edl, indent=2, ensure_ascii=False), encoding="utf-8")

    # Composite B-roll clips onto base video using FFmpeg
    output_video = WORKSPACE_DIR / "broll_composited.mp4"
    print(f"[Stage 04b - B-Roll] Compositing {len(rendered_edl)} B-roll segments onto timeline...")

    # Build multi-input FFmpeg command
    inputs = [str(FFMPEG_BIN), "-y", "-i", str(video_path)]
    filter_chains = []
    last_v = "0:v"

    for idx, b_item in enumerate(rendered_edl, start=1):
        inputs.extend(["-i", b_item["file_path"]])
        t_start = b_item["start"]
        t_end = b_item["end"]
        pts_v = f"broll_pts_{idx}"
        out_v = f"v_broll_{idx}"

        # Align B-roll clip presentation timestamps so frames play at t_start
        filter_chains.append(f"[{idx}:v]setpts=PTS-STARTPTS+{t_start:.2f}/TB[{pts_v}]")

        if b_item["mode"] == "cutaway":
            # Full screen overlay with frame-accurate timing
            filter_chains.append(
                f"[{last_v}][{pts_v}]overlay=0:0:enable='between(t,{t_start:.2f},{t_end:.2f})':shortest=0[{out_v}]"
            )
        else:
            # Picture-in-picture floating card
            card_x = width - int(width * 0.45) - 30
            card_y = int(height * 0.12)
            filter_chains.append(
                f"[{last_v}][{pts_v}]overlay={card_x}:{card_y}:enable='between(t,{t_start:.2f},{t_end:.2f})':shortest=0[{out_v}]"
            )
        last_v = out_v

    filter_complex_str = ";".join(filter_chains)

    def build_broll_cmd(enc_args: list[str]) -> list[str]:
        return inputs + [
            "-filter_complex", filter_complex_str,
            "-map", f"[{last_v}]",
            "-map", "0:a?",
            *enc_args,
            "-c:a", "copy",
            str(output_video)
        ]

    try:
        run_ffmpeg_with_qsv_fallback(build_broll_cmd, desc="B-roll composite")
    except Exception as exc:
        print(f"[Stage 04b - B-Roll] Warning: B-roll composite failed, keeping original video: {exc}")
        return video_path, edl_path

    gc.collect()
    print(f"[Stage 04b - B-Roll] Complete: {output_video.name}")
    return output_video, edl_path
