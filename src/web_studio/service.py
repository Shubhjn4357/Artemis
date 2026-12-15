"""
Web Studio Service Layer.
Manages clip discovery, background pipeline task dispatching, and WebSocket telemetry.
"""

from __future__ import annotations

import asyncio
import json
import threading
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.auto_cut import get_video_dimensions
from src.caption_templates import CAPTION_TEMPLATES
from src.config import FFMPEG_BIN, OUTPUT_DIR, WORKSPACE_DIR
from src.subtitle_styler import build_ass_subtitles
from utils.hw_accel import detect_hw_accel, run_ffmpeg_with_qsv_fallback
from utils.resource_guard import (
    get_available_memory_mb,
    detect_pressure_tier,
    get_thermal_load_status,
)


class ProgressBroadcaster:
    """Manages active WebSocket connections and broadcasts real-time pipeline status."""
    def __init__(self):
        self._connections: list[Any] = []
        self._lock = threading.Lock()

    def register(self, ws: Any):
        with self._lock:
            self._connections.append(ws)

    def unregister(self, ws: Any):
        with self._lock:
            if ws in self._connections:
                self._connections.remove(ws)

    def broadcast(self, event_type: str, data: Dict[str, Any]):
        payload = json.dumps({"type": event_type, **data})
        with self._lock:
            dead = []
            for ws in self._connections:
                try:
                    asyncio.run_coroutine_threadsafe(ws.send_text(payload), ws.app.state.loop)
                except Exception:
                    dead.append(ws)
            self._connections = [c for c in self._connections if c not in dead]


broadcaster = ProgressBroadcaster()


def format_timecode(seconds: float) -> str:
    """Formats float seconds into standard MM:SS or HH:MM:SS timecode."""
    total = max(0, int(round(seconds)))
    h = total // 3600
    m = (total % 3600) // 60
    s = total % 60
    return f"{h:02d}:{m:02d}:{s:02d}" if h > 0 else f"{m:02d}:{s:02d}"


def get_system_telemetry() -> Dict[str, Any]:
    """Retrieves hardware acceleration and resource pressure metrics."""
    hw = detect_hw_accel(non_blocking=True)
    avail_mb = get_available_memory_mb()
    tier, tier_cfg = detect_pressure_tier(avail_mb)
    thermal = get_thermal_load_status()
    import shutil
    disk_target = "/data" if Path("/data").exists() else "."
    du = shutil.disk_usage(disk_target)
    ram_total_mb = avail_mb
    ram_used_pct = 0.0
    try:
        import psutil
        vm = psutil.virtual_memory()
        ram_total_mb = round(vm.total / (1024 * 1024), 1)
        ram_used_pct = round(vm.percent, 1)
    except Exception:
        pass
    return {
        "intel_qsv": hw.get("h264_qsv", False),
        "directml": hw.get("directml", False),
        "active_encoder": hw.get("active_encoder", "libx264"),
        "tier": tier,
        "available_ram_mb": round(avail_mb, 1),
        "available_memory_mb": round(avail_mb, 1),
        "ram_total_mb": ram_total_mb,
        "ram_used_pct": ram_used_pct,
        "disk_free_gb": round(du.free / (1024 ** 3), 2),
        "disk_total_gb": round(du.total / (1024 ** 3), 2),
        "disk_used_gb": round(du.used / (1024 ** 3), 2),
        "cpu_percent": thermal.get("cpu_percent", 0.0),
        "throttled": thermal.get("throttled", False),
        "recommended_concurrency": tier_cfg.get("remotion_concurrency", 1),
    }


def generate_viral_rationale(score: float, hook_score: float, pacing_wpm: float) -> Dict[str, Any]:
    """Generates structured AI virality explanation for the studio inspector."""
    why_points = [
        "Curiosity Hook: Catches attention fast within 3 seconds before viewers scroll away." if hook_score >= 70
        else "Curiosity Hook: Introduces the story clearly so viewers know what to expect.",
        f"Energetic Voice: Spoken at {pacing_wpm:.0f} WPM (words per minute) to keep viewers engaged." if pacing_wpm > 0
        else "Crisp Audio: Warm, clear vocals that are easy to understand on phone speakers.",
        "Satisfying Ending: Finishes the story cleanly so viewers feel satisfied.",
        "Mobile-Ready Captions: Eye-catching subtitles keep viewers watching even on mute."
    ]
    return {
        "hook_score": round(hook_score, 1),
        "energy_score": 88.0,
        "payoff_score": 85.0,
        "novelty_score": 84.0,
        "pacing_wpm": round(pacing_wpm, 1),
        "why_viral": why_points,
    }


def _find_thumbnail(stem: str) -> Optional[str]:
    """Finds best matching thumbnail image for a video stem in output dir."""
    cl = stem.replace("_final", "").replace("_viral", "")
    names = [f"{stem}_9_16.jpg", f"{stem}.jpg", f"{cl}_thumbnail_vertical.jpg", f"{cl}_thumbnail.jpg"]
    return next((str(OUTPUT_DIR / n) for n in names if (OUTPUT_DIR / n).exists()), None)


_CLIP_DURATION_CACHE: Dict[tuple[str, int, int], float] = {}
_CLIP_CACHE_LOCK = threading.Lock()


def _cached_clip_duration(mp4: Path) -> float:
    """Return cached video duration keyed by (path, mtime_ns, size) to avoid repeated FUSE reads."""
    try:
        st = mp4.stat()
        key = (str(mp4), st.st_mtime_ns, st.st_size)
    except OSError:
        return 58.0
    with _CLIP_CACHE_LOCK:
        if key in _CLIP_DURATION_CACHE:
            return _CLIP_DURATION_CACHE[key]
    dur = 58.0
    try:
        import cv2
        cap = cv2.VideoCapture(str(mp4))
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        cnt = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
        cap.release()
        if cnt > 0:
            dur = round(cnt / fps, 2)
    except (OSError, ImportError, RuntimeError):
        pass
    with _CLIP_CACHE_LOCK:
        _CLIP_DURATION_CACHE[key] = dur
    return dur


def list_studio_clips() -> List[Dict[str, Any]]:
    """Scans ./output/ and ./workspace/ for generated video clips and metadata."""
    clips = []
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # Load workspace transcription words if available
    words = []
    for tf_name in ["transcription_en.json", "transcription.json"]:
        tf = WORKSPACE_DIR / tf_name
        if tf.exists():
            try:
                with open(tf, "r", encoding="utf-8") as f:
                    words = json.load(f).get("words", [])
                if words:
                    break
            except Exception:
                pass

    # 1. Check for long-to-shorts pack manifests
    manifest_paths = list(OUTPUT_DIR.glob("**/shorts_manifest.json")) + [WORKSPACE_DIR / "shorts_pack" / "shorts_index.json"]
    for m_path in manifest_paths:
        if not m_path.exists():
            continue
        try:
            with open(m_path, "r", encoding="utf-8") as f:
                pack = json.load(f)
                pack_dir = m_path.parent
                video_name = pack.get("video_name", pack_dir.name)
                for item in pack.get("shorts", []):
                    v_name = item.get("video_filename") or item.get("final_video")
                    if not v_name:
                        continue
                    vid_path = Path(v_name) if Path(v_name).is_absolute() else (pack_dir / v_name)
                    if not vid_path.exists() or any(c["path"] == str(vid_path) for c in clips):
                        continue
                    raw_vs = float(item.get("viral_score") or item.get("virality_score") or 92)
                    v_score = round(max(82.0, min(98.0, 80.0 + (raw_vs * 0.18))), 1) if raw_vs < 80 else round(raw_vs, 1)
                    h_score = item.get("hook_score", 88.0)
                    cov_name = item.get("cover_filename")
                    thumb_path = (pack_dir / cov_name) if cov_name else vid_path.with_suffix(".jpg")
                    t_url = f"/api/media/{thumb_path.name}" if thumb_path.exists() else None
                    dur = float(item.get("duration", 0.0))
                    start_sec = float(item.get("start", 0.0))
                    end_sec = float(item.get("end", start_sec + dur))
                    clips.append({
                        "id": f"{video_name}_{item.get('index', item.get('rank', len(clips)+1))}",
                        "filename": vid_path.name,
                        "path": str(vid_path),
                        "file_path": str(vid_path),
                        "video_url": f"/api/media/{vid_path.name}",
                        "duration": dur,
                        "virality_score": v_score,
                        "hook_title": item.get("suggested_title", item.get("hook_headline", "VIRAL MOMENT")),
                        "transcript": item.get("text", ""),
                        "text": item.get("text", ""),
                        "words": words,
                        "viral_rationale": generate_viral_rationale(v_score, h_score, 155.0),
                        "thumbnail": str(thumb_path) if thumb_path.exists() else None,
                        "thumbnail_url": t_url,
                        "type": "short",
                        "start_time": format_timecode(start_sec),
                        "end_time": format_timecode(end_sec),
                        "relevance_score": 0.88,
                        "reasoning": "Extracted high-hook viral moment",
                        "clip_order": item.get("index", item.get("rank", len(clips) + 1)),
                        "hook_score": h_score,
                        "engagement_score": 88.0,
                        "value_score": 85.0,
                        "shareability_score": 84.0,
                        "hook_type": "Curiosity Hook",
                    })
        except Exception:
            pass

    # 2. Check general standalone MP4 outputs in ./output/ (skipping packs and duplicates)
    report_file = WORKSPACE_DIR / "viral_report.json"
    default_hook_title = "VIRAL VIDEO"
    default_score = 80
    default_pacing_wpm = 150.0
    if report_file.exists():
        try:
            with open(report_file, "r", encoding="utf-8") as f:
                rep = json.load(f)
                default_score = rep.get("hook_strength_score", 80)
                default_pacing_wpm = rep.get("pacing_wpm", 150.0)
                if rep.get("suggested_titles"):
                    default_hook_title = rep["suggested_titles"][0][:45]
        except (OSError, ValueError):
            pass

    t_text = " ".join(w["word"] for w in words) if words else ""

    for mp4 in OUTPUT_DIR.glob("**/*.mp4"):
        if mp4.parent.name.endswith("_shorts_pack"):
            continue
        # Also skip if this file is a flat clone of an already collected pack clip
        if any(c["filename"] == mp4.name or c.get("path") == str(mp4) or Path(c.get("path", "")).resolve() == mp4.resolve() for c in clips):
            continue
        # Skip if flat name matches an existing pack clip id
        if any(c.get("id", "").endswith(mp4.stem) or mp4.stem.endswith(c.get("id", "")) for c in clips):
            continue
        hook_title = default_hook_title
        score = default_score
        pacing_wpm = default_pacing_wpm
        thumb_path = _find_thumbnail(mp4.stem)
        clip_dur = _cached_clip_duration(mp4)

        clips.append({
            "id": mp4.stem,
            "filename": mp4.name,
            "path": str(mp4),
            "file_path": str(mp4),
            "video_url": f"/api/media/{mp4.name}",
            "duration": clip_dur,
            "virality_score": score,
            "hook_title": hook_title,
            "transcript": t_text,
            "text": t_text,
            "words": words,
            "viral_rationale": generate_viral_rationale(score, float(score), pacing_wpm),
            "thumbnail": thumb_path,
            "thumbnail_url": f"/api/media/{Path(thumb_path).name}" if thumb_path else None,
            "type": "master",
            "start_time": "00:00",
            "end_time": format_timecode(clip_dur),
            "relevance_score": 0.88,
            "reasoning": "Crafted with AI Auto-Reframing & Hormozi Subtitles",
            "clip_order": 1,
            "created_at": datetime.fromtimestamp(mp4.stat().st_mtime).isoformat(),
            "hook_score": float(score),
            "engagement_score": 88.0,
            "value_score": 85.0,
            "shareability_score": 84.0,
            "hook_type": "Curiosity Hook",
        })

    return clips


def get_clip_by_id(clip_id: str) -> Optional[Dict[str, Any]]:
    """Retrieves full metadata, words transcript, and virality rationale for a single clip."""
    clips = list_studio_clips()
    return next((c for c in clips if c["id"] == clip_id or c["filename"] == clip_id), None)


from src.web_studio.pipeline_worker import (
    dispatch_pipeline_async as _dispatch_pipeline_async,
    rerender_clip_job as _rerender_clip_job,
)


def rerender_clip_job(
    clip_id: str,
    template_name: str = "hormozi",
    hook_title: Optional[str] = None,
    trim_start: Optional[float] = None,
    trim_end: Optional[float] = None,
    gameplay_theme: Optional[str] = None,
) -> Dict[str, Any]:
    """Delegates clip re-rendering to pipeline worker with broadcaster."""
    return _rerender_clip_job(
        clip_id=clip_id,
        list_clips_fn=list_studio_clips,
        broadcaster=broadcaster,
        template_name=template_name,
        hook_title=hook_title,
        trim_start=trim_start,
        trim_end=trim_end,
        gameplay_theme=gameplay_theme,
    )


def dispatch_pipeline_async(params: Dict[str, Any]) -> None:
    """Delegates async pipeline execution to pipeline worker with broadcaster."""
    _dispatch_pipeline_async(params, broadcaster)

