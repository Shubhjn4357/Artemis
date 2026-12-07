"""
Stream Sniper & Viral Production Pipeline Router.
Coordinates multi-stream monitoring, dual HLS audio muxing,
viral 1080x1000 layout rendering, and Zero-Quota YouTube Studio publishing.
"""

from __future__ import annotations

import asyncio
import json
import threading
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel

from src.config import OUTPUT_DIR, WORKSPACE_DIR, get_upload_destination, set_upload_destination
from src.long_video_producer import (
    build_long_video_metadata,
    extract_long_stream_segment,
)
from src.stream_sniper import (
    extract_clip_from_stream,
    get_stream_hls_url,
    get_stream_video_id,
    sanitize_filename,
)
from src.studio_browser_uploader import upload_short_via_studio
from src.viral_hook_generator import generate_viral_hook_and_title, get_creator_meta
from src.viral_layout_engine import compose_viral_short_layout

sniper_router = APIRouter(prefix="/api/sniper", tags=["stream-sniper"])

TARGETS_FILE = WORKSPACE_DIR / "stream_targets.json"
READY_DIR = OUTPUT_DIR / "ready_to_upload"
READY_DIR.mkdir(parents=True, exist_ok=True)

# In-memory background task registry
_ACTIVE_SNIPER_JOBS: Dict[str, Dict[str, Any]] = {}


class StreamTargetItem(BaseModel):
    name: str
    url: str
    enabled: bool = True


class UpdateTargetsPayload(BaseModel):
    streams: List[StreamTargetItem]
    spike_sensitivity: Optional[float] = 2.2
    clip_duration_seconds: Optional[int] = 30
    lead_time_seconds: Optional[int] = 20


class SnipeRequest(BaseModel):
    stream_url: str
    streamer_name: str
    duration_seconds: Optional[int] = 30
    lead_time_seconds: Optional[int] = 20
    hook_text: Optional[str] = None
    badge_text: Optional[str] = None
    badge_color: Optional[str] = "0x00FF66"
    video_top_y: Optional[int] = 920
    fit_mode: Optional[str] = "cupoftrending"
    facecam_corner: Optional[str] = "auto"
    auto_upload: Optional[bool] = False


class LongEpisodeRequest(BaseModel):
    stream_url: str
    streamer_name: str
    duration_seconds: Optional[int] = 240
    episode_title: Optional[str] = None


class StudioUploadRequest(BaseModel):
    video_path: str
    title: str
    description: Optional[str] = ""
    tags: Optional[List[str]] = None
    headless: Optional[bool] = True


class LayoutRenderRequest(BaseModel):
    input_video: str
    hook_text: str = "WAIT FOR THE END 😭"
    badge_text: str = "🔴 LIVE STREAM CLIP"
    badge_color: str = "0x00FF66"
    video_top_y: int = 920
    fit_mode: str = "cupoftrending"
    facecam_corner: str = "auto"


def _read_targets_file() -> Dict[str, Any]:
    """Reads stream target configurations from workspace."""
    if TARGETS_FILE.exists():
        try:
            with open(TARGETS_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {"spike_sensitivity": 2.2, "clip_duration_seconds": 30, "lead_time_seconds": 20, "streams": []}


@sniper_router.get("/targets")
async def get_stream_targets():
    """Returns active stream targets and detection thresholds."""
    return _read_targets_file()


@sniper_router.post("/targets")
async def update_stream_targets(payload: UpdateTargetsPayload):
    """Saves updated stream targets and monitoring thresholds."""
    data = {
        "spike_sensitivity": payload.spike_sensitivity or 2.2,
        "clip_duration_seconds": payload.clip_duration_seconds or 30,
        "lead_time_seconds": payload.lead_time_seconds or 20,
        "streams": [s.model_dump() for s in payload.streams],
    }
    TARGETS_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(TARGETS_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    return {"status": "saved", "config": data}


@sniper_router.get("/ready-clips")
async def list_ready_clips():
    """Lists all rendered viral shorts and long marathon episodes ready for upload."""
    clips: List[Dict[str, Any]] = []
    scanned_paths = list(READY_DIR.glob("*.mp4")) + list(OUTPUT_DIR.glob("*.mp4"))
    seen_names = set()

    for p in sorted(scanned_paths, key=lambda x: x.stat().st_mtime, reverse=True):
        if p.name in seen_names:
            continue
        seen_names.add(p.name)

        is_long = p.name.startswith("long_")
        is_short = p.name.startswith("short_")
        streamer = "Streamer"
        for candidate in ["Kai Cenat", "IShowSpeed", "Typical Gamer", "BattleKing", "Mythpat", "Deadlox", "Dattrax"]:
            if candidate.lower() in p.name.lower() or candidate.replace(" ", "_").lower() in p.name.lower():
                streamer = candidate
                break

        # Check for matching thumbnail
        thumb_name = p.stem + ".jpg"
        thumb_url = f"/api/media/{thumb_name}" if (p.parent / thumb_name).exists() else None
        meta_file = p.parent / f"{p.stem}_metadata.json"
        meta: Dict[str, Any] = {}
        if meta_file.exists():
            try:
                with open(meta_file, "r", encoding="utf-8") as mf:
                    meta = json.load(mf)
            except Exception:
                pass

        clips.append({
            "filename": p.name,
            "path": str(p),
            "video_url": f"/api/media/{p.name}",
            "thumbnail_url": thumb_url,
            "size_mb": round(p.stat().st_size / (1024 * 1024), 2),
            "created_at": datetime.fromtimestamp(p.stat().st_mtime).isoformat(),
            "type": "long_episode" if is_long else ("short" if is_short else "clip"),
            "streamer": streamer,
            "title": meta.get("title", p.stem.replace("_", " ").title()),
            "description": meta.get("description", ""),
            "tags": meta.get("tags", []),
        })
    return {"clips": clips}


def _run_snipe_job(job_id: str, req: SnipeRequest) -> None:
    """Executes live HLS audio sync, dual-stream clipping, and viral layout styling."""
    try:
        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "resolving_stream"
        video_id = get_stream_video_id(req.stream_url)
        hls_urls = get_stream_hls_url(video_id)
        if not hls_urls:
            raise RuntimeError(f"Could not resolve live HLS stream for {req.streamer_name}")

        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "extracting_dual_hls"
        clean_name = sanitize_filename(req.streamer_name)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        raw_clip = WORKSPACE_DIR / f"snipe_{clean_name}_{timestamp}_raw.mp4"

        extract_clip_from_stream(
            hls_urls=hls_urls,
            output_path=raw_clip,
            duration_seconds=req.duration_seconds or 30,
            lookback_seconds=req.lead_time_seconds or 20,
        )

        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "composing_viral_layout"
        hook_info = generate_viral_hook_and_title(
            streamer_name=req.streamer_name,
            spike_keywords=["insane", "gta6", "viral"],
            detected_lang="hi" if "battleking" in req.streamer_name.lower() or "mythpat" in req.streamer_name.lower() else "en",
        )

        hook_line = req.hook_text or hook_info.get("hook_text", "WAIT FOR THE END 😭")
        badge_line = req.badge_text or f"🔴 {req.streamer_name.upper()} GTA 6"
        final_video = READY_DIR / f"short_{clean_name}_{timestamp}_final.mp4"

        compose_viral_short_layout(
            input_video=raw_clip,
            output_video=final_video,
            hook_text=hook_line,
            badge_text=badge_line,
            fit_mode=req.fit_mode or "cupoftrending",
            video_top_y=req.video_top_y,
            badge_color=req.badge_color or "0x00FF66",
            facecam_corner=req.facecam_corner or "auto",
        )

        # Save metadata companion
        meta_file = READY_DIR / f"{final_video.stem}_metadata.json"
        with open(meta_file, "w", encoding="utf-8") as f:
            json.dump(hook_info, f, indent=2)

        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "completed"
        _ACTIVE_SNIPER_JOBS[job_id]["output_file"] = str(final_video)
        _ACTIVE_SNIPER_JOBS[job_id]["video_url"] = f"/api/media/{final_video.name}"
    except Exception as exc:
        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "failed"
        _ACTIVE_SNIPER_JOBS[job_id]["error"] = str(exc)


@sniper_router.post("/snipe")
async def trigger_snipe(req: SnipeRequest, background_tasks: BackgroundTasks):
    """Triggers immediate dual-stream live clip capture with layout styling."""
    job_id = f"snipe_{int(datetime.now().timestamp())}"
    _ACTIVE_SNIPER_JOBS[job_id] = {
        "job_id": job_id,
        "streamer": req.streamer_name,
        "status": "queued",
        "created_at": datetime.now().isoformat(),
    }
    background_tasks.add_task(_run_snipe_job, job_id, req)
    return {"status": "queued", "job_id": job_id}


def _run_long_episode_job(job_id: str, req: LongEpisodeRequest) -> None:
    """Extracts extended multi-minute gameplay cut and builds YouTube long-form metadata."""
    try:
        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "resolving_stream"
        video_id = get_stream_video_id(req.stream_url)
        hls_urls = get_stream_hls_url(video_id)
        if not hls_urls:
            raise RuntimeError(f"Could not resolve live HLS stream for {req.streamer_name}")

        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "extracting_long_segment"
        clean_name = sanitize_filename(req.streamer_name)
        timestamp = int(datetime.now().timestamp())
        episode_path = OUTPUT_DIR / f"long_{clean_name}_{timestamp}_episode.mp4"

        extract_long_stream_segment(
            hls_urls=hls_urls,
            output_path=episode_path,
            duration_seconds=req.duration_seconds or 240,
            lookback_seconds=120,
        )

        meta = build_long_video_metadata(
            streamer_name=req.streamer_name,
            climax_keywords=["GTA 6", "Marathon", "Gameplay", "Live"],
            episode_duration_s=float(req.duration_seconds or 240),
        )
        meta_file = OUTPUT_DIR / f"{episode_path.stem}_metadata.json"
        with open(meta_file, "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2)

        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "completed"
        _ACTIVE_SNIPER_JOBS[job_id]["output_file"] = str(episode_path)
        _ACTIVE_SNIPER_JOBS[job_id]["video_url"] = f"/api/media/{episode_path.name}"
    except Exception as exc:
        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "failed"
        _ACTIVE_SNIPER_JOBS[job_id]["error"] = str(exc)


@sniper_router.post("/long-episode")
async def trigger_long_episode(req: LongEpisodeRequest, background_tasks: BackgroundTasks):
    """Compiles multi-minute high-action widescreen marathon cut."""
    job_id = f"long_{int(datetime.now().timestamp())}"
    _ACTIVE_SNIPER_JOBS[job_id] = {
        "job_id": job_id,
        "streamer": req.streamer_name,
        "status": "queued",
        "created_at": datetime.now().isoformat(),
    }
    background_tasks.add_task(_run_long_episode_job, job_id, req)
    return {"status": "queued", "job_id": job_id}


def _run_studio_upload_job(job_id: str, req: StudioUploadRequest) -> None:
    """Executes Zero-Quota Playwright browser automation against YouTube Studio."""
    try:
        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "uploading_via_studio"
        result = upload_short_via_studio(
            video_path=req.video_path,
            title=req.title,
            description=req.description or "",
            tags=req.tags,
            headless=req.headless if req.headless is not None else True,
        )
        if result.get("success"):
            _ACTIVE_SNIPER_JOBS[job_id]["status"] = "completed"
            _ACTIVE_SNIPER_JOBS[job_id]["result"] = result
        else:
            _ACTIVE_SNIPER_JOBS[job_id]["status"] = "failed"
            _ACTIVE_SNIPER_JOBS[job_id]["error"] = result.get("error", "Studio upload failed")
    except Exception as exc:
        _ACTIVE_SNIPER_JOBS[job_id]["status"] = "failed"
        _ACTIVE_SNIPER_JOBS[job_id]["error"] = str(exc)


@sniper_router.post("/upload-studio")
async def trigger_studio_upload(req: StudioUploadRequest, background_tasks: BackgroundTasks):
    """Directly uploads video to YouTube Studio channel unOptimise Ai with zero API quota."""
    job_id = f"upload_{int(datetime.now().timestamp())}"
    _ACTIVE_SNIPER_JOBS[job_id] = {
        "job_id": job_id,
        "video": Path(req.video_path).name,
        "status": "queued",
        "created_at": datetime.now().isoformat(),
    }
    background_tasks.add_task(_run_studio_upload_job, job_id, req)
    return {"status": "queued", "job_id": job_id}


@sniper_router.post("/render-layout")
async def render_custom_layout(req: LayoutRenderRequest):
    """Re-renders or previews a clip with custom vertical offset, colors, and titles."""
    in_path = Path(req.input_video).resolve()
    if not in_path.exists():
        # Look in OUTPUT_DIR or READY_DIR
        cand = list(OUTPUT_DIR.glob(f"**/{Path(req.input_video).name}"))
        if cand:
            in_path = cand[0]
        else:
            raise HTTPException(status_code=404, detail="Input video file not found")

    out_file = OUTPUT_DIR / f"preview_layout_{int(datetime.now().timestamp())}.mp4"
    rendered = compose_viral_short_layout(
        input_video=in_path,
        output_video=out_file,
        hook_text=req.hook_text,
        badge_text=req.badge_text,
        fit_mode=req.fit_mode,
        video_top_y=req.video_top_y,
        badge_color=req.badge_color,
        facecam_corner=req.facecam_corner,
    )
    return {
        "status": "rendered",
        "video_url": f"/api/media/{rendered.name}",
        "path": str(rendered),
    }


@sniper_router.get("/upload-destination")
async def api_get_upload_destination():
    """Returns the active upload destination: 'youtube_api' or 'google_drive'."""
    return {"destination": get_upload_destination()}


@sniper_router.get("/youtube-quota")
async def api_get_youtube_quota():
    """Returns live daily YouTube upload quota tracking (10,000 units, ~1,600/video)."""
    from src.youtube_quota_manager import get_daily_quota_tracker
    return get_daily_quota_tracker()


@sniper_router.post("/upload-destination")
async def api_set_upload_destination(payload: Dict[str, str]):
    """Updates active upload destination to 'youtube_api' or 'google_drive'."""
    dest = payload.get("destination", "google_drive")
    try:
        updated = set_upload_destination(dest)
        return {"status": "updated", "destination": updated}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@sniper_router.get("/jobs/{job_id}")
async def get_job_status(job_id: str):
    """Polls progress and result of a sniper or studio upload task."""
    job = _ACTIVE_SNIPER_JOBS.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job
