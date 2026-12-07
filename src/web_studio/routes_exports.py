"""
Export Presets and Batch Video Rendering Router.
Provides endpoints for exporting clips across social presets (TikTok, YouTube Shorts, Reels)
and queuing multi-clip batch rendering jobs.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query

from src.config import OUTPUT_DIR, WORKSPACE_DIR
from src.web_studio.export_presets import (
    export_clip_with_preset,
    get_available_presets,
    get_preset_by_id,
)
from src.web_studio.queue_manager import task_queue
from src.web_studio.schemas import BatchExportRequest, ExportRenderRequest
from src.web_studio.service import get_clip_by_id

exports_router = APIRouter(prefix="/api/exports", tags=["exports"])


def _execute_export_job(params: Dict[str, Any], progress_cb: Any) -> Dict[str, Any]:
    """Worker job handler for single preset export."""
    clip_id = params["clip_id"]
    preset = params.get("preset", "tiktok_vertical")

    clip = get_clip_by_id(clip_id)
    if clip and Path(clip.get("path", "")).exists():
        video_path = Path(clip["path"])
    else:
        for cand in [OUTPUT_DIR / f"{clip_id}.mp4", WORKSPACE_DIR / f"{clip_id}.mp4"]:
            if cand.exists():
                video_path = cand
                break
        else:
            raise FileNotFoundError(f"Clip '{clip_id}' could not be located")

    out_name = f"export_{video_path.stem}_{preset}.mp4"
    return export_clip_with_preset(video_path, out_name, preset, progress_callback=progress_cb)


def _execute_batch_export_job(params: Dict[str, Any], progress_cb: Any) -> Dict[str, Any]:
    """Worker job handler for multi-clip batch export."""
    clip_ids = params.get("clip_ids", [])
    preset = params.get("preset", "tiktok_vertical")
    total = len(clip_ids)
    if total == 0:
        return {"status": "completed", "exported": []}

    results = []
    for idx, cid in enumerate(clip_ids):
        progress_cb((idx / total) * 100.0, f"Exporting clip {idx+1}/{total} ({cid})...")
        single_res = _execute_export_job({"clip_id": cid, "preset": preset}, None)
        results.append(single_res)

    progress_cb(100.0, f"Successfully batch exported {total} clips")
    return {
        "status": "completed",
        "total_clips": total,
        "preset": preset,
        "exported": results,
    }


# Register handlers with task_queue
task_queue.register_handler("export_single", _execute_export_job)
task_queue.register_handler("export_batch", _execute_batch_export_job)


@exports_router.get("/presets")
async def api_get_presets():
    """Lists all available social export presets and specifications."""
    return {"presets": get_available_presets()}


@exports_router.post("/render")
async def api_render_export(req: ExportRenderRequest):
    """Enqueues single clip export using chosen preset."""
    job = task_queue.enqueue_job(
        job_type="export_single",
        params=req.model_dump(),
        title=f"Export {req.clip_id} ({req.preset})",
    )
    return {"status": "queued", "job_id": job["id"], "job": job}


@exports_router.post("/batch")
async def api_render_batch(req: BatchExportRequest):
    """Enqueues multi-clip batch render across all chosen clips."""
    if not req.clip_ids:
        raise HTTPException(status_code=400, detail="clip_ids list cannot be empty")
    job = task_queue.enqueue_job(
        job_type="export_batch",
        params=req.model_dump(),
        priority=4,
        title=f"Batch Export ({len(req.clip_ids)} clips)",
    )
    return {"status": "queued", "job_id": job["id"], "job": job}


@exports_router.get("/jobs")
async def api_list_export_jobs(status: Optional[str] = Query(None)):
    """Lists active and completed render queue jobs."""
    return {"jobs": task_queue.list_jobs(status=status)}


@exports_router.get("/jobs/{job_id}")
async def api_get_export_job(job_id: str):
    """Retrieves progress and status of a single export job."""
    job = task_queue.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@exports_router.delete("/jobs/{job_id}")
async def api_cancel_export_job(job_id: str):
    """Cancels a queued or executing export job."""
    if not task_queue.cancel_job(job_id):
        raise HTTPException(status_code=400, detail="Job cannot be cancelled")
    return {"status": "cancelled", "job_id": job_id}


@exports_router.get("/queue")
async def api_get_queue_status():
    """Returns real-time queue status summary."""
    jobs = task_queue.list_jobs()
    running = [j for j in jobs if j["status"] == "running"]
    queued = [j for j in jobs if j["status"] == "queued"]
    return {
        "active_jobs": len(running),
        "queued_jobs": len(queued),
        "current_job": running[0] if running else None,
        "total_jobs": len(jobs),
    }
