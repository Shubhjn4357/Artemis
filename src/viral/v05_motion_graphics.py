"""
Stage 5: Automated Animated Assets & Motion Graphics.
Parses speech transcript for semantic triggers (stats, numbers, topic transitions).
Generates timeline_manifest.json and renders transparent Remotion overlay track.
Composites overlays over video with alpha preservation.
"""

import gc
import json
import re
import subprocess
from pathlib import Path
from typing import Optional
from src.config import FFMPEG_BIN, WORKSPACE_DIR
from src.viral.smart_asset_director import SmartAssetDirector
from utils.hw_accel import run_ffmpeg_with_qsv_fallback
from utils.resource_guard import ResourceGuard


REMOTION_STUDIO_DIR = Path("remotion-studio").resolve()


def extract_semantic_overlay_events(
    transcript_data: dict,
    fps: int = 30,
    video_path: Optional[Path] = None,
    width: int = 1080,
    height: int = 1920
) -> list[dict]:
    """
    Scans transcript segments for semantic triggers and uses SmartAssetDirector
    for spatial placement in empty quadrants and gesture vectors.
    """
    events = []

    # 1. Spatial AI placement if video is available
    if video_path and Path(video_path).exists():
        try:
            director = SmartAssetDirector()
            placements = director.analyze_and_plan_placements(
                Path(video_path), transcript_data, target_count=3, video_width=width, video_height=height
            )
            for idx, p in enumerate(placements):
                events.append({
                    "id": f"spatial-asset-{idx}",
                    "type": "callout" if p["asset_type"] in ["widget", "callout_card"] else "highlight",
                    "startFrame": int(p["start"] * fps),
                    "durationInFrames": int(p["duration"] * fps),
                    "title": p["title"],
                    "value": p.get("badge", ""),
                    "color": p["color"],
                    "pixelX": p["pixel_x"],
                    "pixelY": p["pixel_y"],
                    "sfxCue": p.get("sfx_cue", "pop"),
                    "packId": p.get("pack_id"),
                })
        except Exception:
            pass

    if events:
        return events

    # 2. Fallback heuristic triggers
    segments = transcript_data.get("segments", [])
    if segments:
        first_seg = segments[0]
        f_txt = first_seg["text"].lower()
        if any(w in f_txt for w in ["secret", "truth", "nobody", "hidden"]):
            topic_title = "THE SECRET"
        elif any(w in f_txt for w in ["mistake", "wrong", "stop", "never"]):
            topic_title = "WARNING"
        elif any(w in f_txt for w in ["rule", "method", "step", "how to"]):
            topic_title = "THE METHOD"
        else:
            topic_title = "KEY INSIGHT"

        subtitle = first_seg["text"][:34].strip()
        events.append({
            "id": "intro-topic-badge",
            "type": "lower_third",
            "startFrame": max(5, int(first_seg["start"] * fps)),
            "durationInFrames": 75,
            "title": topic_title,
            "subtitle": subtitle,
            "color": "#38BDF8"
        })

    for i, seg in enumerate(segments[1:], start=1):
        txt = seg["text"]
        start_f = int(seg["start"] * fps)
        dur_f = max(45, int((seg["end"] - seg["start"]) * fps))

        num_match = re.search(r"(\$?\d+(?:\.\d+)?%?|\b\d+k\b)", txt, re.IGNORECASE)
        if num_match:
            val_str = num_match.group(1).upper()
            stat_title = "REVENUE" if "$" in val_str else ("GROWTH" if "%" in val_str else "KEY METRIC")
            events.append({
                "id": f"callout-stat-{i}",
                "type": "callout",
                "startFrame": start_f,
                "durationInFrames": min(dur_f, 90),
                "title": stat_title,
                "value": val_str,
                "color": "#10B981"
            })
            continue

        if any(w in txt.lower() for w in ["secret", "warning", "important", "stop", "mistake"]):
            h_title = "AVOID THIS" if ("mistake" in txt.lower() or "stop" in txt.lower()) else "CRUCIAL"
            events.append({
                "id": f"highlight-badge-{i}",
                "type": "highlight",
                "startFrame": start_f,
                "durationInFrames": min(dur_f, 60),
                "title": h_title,
                "color": "#F59E0B"
            })

    return events


def render_remotion_overlay(
    manifest_data: dict,
    total_frames: int,
    output_webm: Path,
    width: int = 1080,
    height: int = 1920,
    fps: int = 30
) -> Path:
    """
    Renders transparent animated overlay video via Remotion CLI with memory limits.
    
    Args:
        manifest_data: JSON properties forwarded to Remotion.
        total_frames: Video length in frames.
        output_webm: Output WebM destination path.
        width, height: Composition dimensions.
        fps: Frame rate.
        
    Returns:
        Path: Rendered transparent WebM video.
    """
    manifest_data["videoDurationSec"] = round(total_frames / max(1, fps), 2)
    manifest_data["width"] = width
    manifest_data["height"] = height
    props_json_path = WORKSPACE_DIR / "remotion_props.json"
    props_json_path.write_text(json.dumps(manifest_data, ensure_ascii=False), encoding="utf-8")

    events = manifest_data.get("events", [])
    if not events:
        print("[Stage 5 - Motion Graphics] No kinetic overlay events found. Skipping Remotion render.")
        return output_webm

    from utils.resource_guard import get_available_memory_mb
    free_ram = get_available_memory_mb()
    if free_ram < 2048.0:
        print(f"[Stage 5 - Motion Graphics] Low RAM safeguard ({free_ram:.1f}MB < 2048MB). Bypassing heavy Chromium render to protect system stability.")
        return output_webm

    max_event_frame = max((e.get("startFrame", 0) + e.get("durationInFrames", 60) for e in events), default=0)
    end_frame = max(30, min(90, total_frames, max_event_frame + 15))

    with ResourceGuard.stage("05_motion_graphics") as profile:
        concurrency = profile.get("concurrency", 1)
        print(f"[Stage 5 - Motion Graphics] Rendering Remotion overlays ({end_frame} frames, concurrency={concurrency})...")

        if output_webm.exists():
            try:
                output_webm.unlink(missing_ok=True)
            except Exception:
                pass

        local_bin = REMOTION_STUDIO_DIR / "node_modules" / ".bin" / "remotion.cmd"
        remotion_exec = str(local_bin) if local_bin.exists() else "npx.cmd"
        cmd = [
            remotion_exec, *(["render"] if local_bin.exists() else ["remotion", "render"]),
            "src/index.ts", "OverlayTrack",
            str(output_webm.resolve()),
            f"--props={props_json_path.resolve()}",
            f"--frames=0-{end_frame}",
            f"--width={width}",
            f"--height={height}",
            "--gl=angle",
            f"--concurrency={concurrency}",
            "--pixel-format=yuva420p",
            "--video-image-format=png",
            "--codec=vp8",
            "--log=warn"
        ]

        try:
            proc = subprocess.Popen(
                cmd,
                cwd=str(REMOTION_STUDIO_DIR),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                stdin=subprocess.DEVNULL,
                text=True
            )
            stdout, stderr = proc.communicate(timeout=25)
            if proc.returncode != 0:
                print(f"[Stage 5 - Motion Graphics] Warning: Remotion render exited with code {proc.returncode}:\n{stderr[:200]}")
            else:
                print("[Stage 5 - Motion Graphics] Remotion transparent overlay successfully generated.")
        except subprocess.TimeoutExpired:
            print("[Stage 5 - Motion Graphics] Warning: Remotion render timed out (25s limit). Terminating process tree...")
            import sys
            if sys.platform == "win32":
                subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], capture_output=True)
            else:
                proc.kill()
            try:
                proc.communicate(timeout=2)
            except Exception:
                pass
            if output_webm.exists():
                output_webm.unlink(missing_ok=True)

    gc.collect()
    return output_webm


def apply_motion_graphics(
    video_path: Path,
    transcription_data: dict,
    output_path: Path = None,
    width: int = 1080,
    height: int = 1920,
    fps: int = 30
) -> tuple[Path, Path]:
    """
    Extracts events, renders Remotion overlays, and composites over video.
    
    Returns:
        tuple[Path, Path]: (composited_video_path, timeline_manifest_path)
    """
    if output_path is None:
        output_path = WORKSPACE_DIR / "motion_composited.mp4"

    events = extract_semantic_overlay_events(
        transcription_data, fps=fps, video_path=video_path, width=width, height=height
    )
    duration_sec = transcription_data.get("duration", 10.0)
    total_frames = int(duration_sec * fps)

    manifest_data = {
        "events": events,
        "videoDurationSec": duration_sec,
        "width": width,
        "height": height,
        "accentColor": "#FFDD00"
    }

    manifest_path = WORKSPACE_DIR / "timeline_manifest.json"
    manifest_path.write_text(json.dumps(manifest_data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[Stage 5 - Motion Graphics] Extracted {len(events)} kinetic overlay events.")

    if not events:
        print("[Stage 5 - Motion Graphics] No kinetic overlay events found. Passing base video.")
        return video_path, manifest_path

    overlay_webm = WORKSPACE_DIR / "remotion_overlay.webm"
    render_remotion_overlay(
        manifest_data=manifest_data,
        total_frames=total_frames,
        output_webm=overlay_webm,
        width=width,
        height=height,
        fps=fps
    )

    if overlay_webm.exists() and overlay_webm.stat().st_size > 1000:
        # Composite transparent WebM overlay onto base video with libvpx alpha preservation
        print("[Stage 5 - Motion Graphics] Compositing transparent overlay onto video (QSV/Hardware)...")
        def build_comp_cmd(enc_args: list[str]) -> list[str]:
            return [
                str(FFMPEG_BIN), "-y",
                "-i", str(video_path),
                "-c:v", "libvpx",
                "-i", str(overlay_webm),
                "-filter_complex", "[0:v][1:v]overlay=0:0:eof_action=pass[v_out]",
                "-map", "[v_out]",
                "-map", "0:a?",
                *enc_args,
                "-c:a", "copy",
                str(output_path)
            ]
        try:
            run_ffmpeg_with_qsv_fallback(build_comp_cmd, desc="motion graphics composite")
            return output_path, manifest_path
        except Exception:
            pass

    # If overlay wasn't rendered or failed, keep original video
    return video_path, manifest_path
