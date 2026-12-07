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
    """Returns real-time queue telemetry, active worker status, and RAM headroom."""
    telemetry = task_queue.get_telemetry()
    recent_jobs = task_queue.list_jobs()[:15]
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
