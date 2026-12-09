"""
Inbuilt Queue Engine & Worker REST Router for ArtemisStudio.
Exposes queue telemetry, active worker state, pause/resume, cancel, and retry capabilities.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from src.web_studio.queue_manager import task_queue

queue_router = APIRouter(prefix="/api/queue", tags=["queue"])


class JobEnqueuePayload(BaseModel):
    job_type: str
    params: Dict[str, Any]
    priority: int = 5
    title: Optional[str] = None


@queue_router.get("")
@queue_router.get("/status")
async def api_get_queue_status():
    """Returns unified queue telemetry combining task_queue, Chat Studio renders, and Autopilot jobs."""
    telemetry = dict(task_queue.get_telemetry())
    recent_jobs = list(task_queue.list_jobs()[:15])
    extra_active: List[Dict[str, Any]] = []

    try:
        from src.video_studio.store import get_video_studio_store
        st = get_video_studio_store()
        with st._conn() as conn:
            rows = conn.execute(
                """SELECT v.id, v.project_id, v.version_number, v.status, v.created_at, p.title
                FROM project_versions v
                JOIN video_projects p ON p.id = v.project_id
                WHERE v.status IN ('queued', 'running')
                ORDER BY v.created_at DESC LIMIT 5"""
            ).fetchall()
        for r in rows:
            extra_active.append({
                "id": r["id"],
                "type": "studio_render",
                "title": f"{r['title']} (v{r['version_number']})",
                "status": r["status"],
                "progress": 45 if r["status"] == "running" else 10,
                "message": "Rendering Chat Studio scenes & voiceover...",
                "created_at": r["created_at"],
            })
    except Exception:
        pass

    try:
        from src.autopilot.store import get_autopilot_store
        ap = get_autopilot_store()
        with ap._conn() as conn:
            rows = conn.execute(
                "SELECT id, stage, status, updated_at FROM video_jobs WHERE status IN ('queued','running') ORDER BY updated_at DESC LIMIT 3"
            ).fetchall()
        for r in rows:
            extra_active.append({
                "id": r["id"],
                "type": "autopilot_cycle",
                "title": f"Autopilot · {r['stage']}",
                "status": r["status"],
                "progress": 55 if r["status"] == "running" else 15,
                "message": f"Pipeline stage: {r['stage']}",
                "created_at": r["updated_at"],
            })
    except Exception:
        pass

    if extra_active:
        telemetry["active_jobs_count"] = int(telemetry.get("active_jobs_count") or 0) + len(extra_active)
        if not telemetry.get("current_job"):
            telemetry["current_job"] = extra_active[0]
        recent_jobs = [*extra_active, *recent_jobs][:15]

    return {
        **telemetry,
        "recent_jobs": recent_jobs,
    }


@queue_router.get("/jobs")
async def api_list_queue_jobs(status: Optional[str] = Query(None)):
    """Lists queued, running, and historical jobs with optional status filter."""
    jobs = task_queue.list_jobs(status=status)
    return {"jobs": jobs, "total": len(jobs)}


@queue_router.get("/jobs/{job_id}")
async def api_get_job_details(job_id: str):
    """Retrieves full metadata, logs, and progress for a single background job."""
    job = task_queue.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")
    return job


@queue_router.post("/jobs")
async def api_enqueue_custom_job(payload: JobEnqueuePayload):
    """Submits a custom work request to the background queue."""
    job = task_queue.enqueue_job(
        job_type=payload.job_type,
        params=payload.params,
        priority=payload.priority,
        title=payload.title,
    )
    return {"status": "enqueued", "job": job}


@queue_router.post("/pause")
async def api_pause_queue():
    """Pauses background worker consumption."""
    task_queue.pause()
    return {"status": "paused", "message": "Worker queue processing paused"}


@queue_router.post("/resume")
async def api_resume_queue():
    """Resumes background worker consumption."""
    task_queue.resume()
    return {"status": "running", "message": "Worker queue processing resumed"}


@queue_router.post("/jobs/{job_id}/cancel")
async def api_cancel_queue_job(job_id: str):
    """Cancels a queued or executing background job."""
    success = task_queue.cancel_job(job_id)
    if not success:
        raise HTTPException(status_code=400, detail=f"Job '{job_id}' cannot be cancelled")
    return {"status": "cancelled", "job_id": job_id}


@queue_router.post("/jobs/{job_id}/retry")
async def api_retry_queue_job(job_id: str):
    """Re-enqueues a previously failed or cancelled job."""
    new_job = task_queue.retry_job(job_id)
    if not new_job:
        raise HTTPException(status_code=404, detail=f"Source job '{job_id}' not found")
    return {"status": "re-enqueued", "job": new_job}


@queue_router.post("/clear")
async def api_clear_completed_jobs():
    """Purges finished and cancelled jobs from persistent storage."""
    count = task_queue.clear_completed()
    return {"status": "cleared", "purged_count": count}
