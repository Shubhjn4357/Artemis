"""
Video Library & Manual YouTube Studio Publishing API Router.
Provides endpoints for browsing storage videos and launching automated YouTube Studio manual publishing.
"""

from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.manual_studio_assistant import (
    MANUAL_JOBS,
    list_all_storage_videos,
    trigger_manual_publish_background,
)
from src.storage_scanner import delete_storage_video

library_router = APIRouter(prefix="/api/library", tags=["library"])


class ManualPublishRequest(BaseModel):
    video_path: str
    title: str
    description: Optional[str] = ""
    tags: Optional[List[str]] = None


@library_router.get("/videos")
async def api_get_storage_videos():
    """
    Returns all rendered videos found in output and ready_to_upload storage with auto-derived metadata.
    """
    videos = list_all_storage_videos()
    return {
        "videos": videos,
        "total": len(videos),
    }


@library_router.post("/manual-publish")
async def api_trigger_manual_publish(payload: ManualPublishRequest):
    """
    Launches YouTube Studio in visible browser, attaches video, auto-fills metadata,
    and leaves Chrome open on screen for 1-click manual publish.
    """
    video_p = Path(payload.video_path).resolve()
    if not video_p.exists():
        # Search candidate names
        from src.config import OUTPUT_DIR
        for cand in [OUTPUT_DIR / "ready_to_upload" / video_p.name, OUTPUT_DIR / video_p.name]:
            if cand.exists():
                video_p = cand
                break

    if not video_p.exists():
        raise HTTPException(status_code=404, detail=f"Video file '{payload.video_path}' not found in storage.")

    job_id = f"manual_{int(datetime.now().timestamp())}"
    trigger_manual_publish_background(
        job_id=job_id,
        video_path=video_p,
        title=payload.title,
        description=payload.description or "",
        tags=payload.tags,
    )

    return {
        "status": "launching",
        "job_id": job_id,
        "video": video_p.name,
        "message": "Opening YouTube Studio and auto-filling video upload form...",
    }


@library_router.delete("/videos")
async def api_delete_storage_video(path: Optional[str] = None, filename: Optional[str] = None):
    """Deletes a rendered video and its companion metadata from output storage."""
    target = path or filename or ""
    if not target:
        raise HTTPException(status_code=400, detail="Missing video path or filename")
    ok = delete_storage_video(target)
    if not ok:
        raise HTTPException(status_code=404, detail="Storage video not found or cannot be deleted")
    return {"ok": True, "deleted": target}


@library_router.get("/manual-publish/status/{job_id}")
async def api_get_manual_publish_status(job_id: str):
    """
    Checks real-time status of the YouTube Studio manual browser assistant.
    """
    job = MANUAL_JOBS.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Assistant job '{job_id}' not found.")
    return job
