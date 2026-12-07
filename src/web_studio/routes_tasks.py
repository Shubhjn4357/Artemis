"""
Task Execution and Pipeline Progress API Router.
Handles task creation, SSE live updates, deliverable retrieval, cancellation, and deletion.
"""

from __future__ import annotations

import asyncio
import json
import logging
import shutil
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from src.config import OUTPUT_DIR
from src.web_studio.api_responses import api_success
from src.web_studio.projects_manager import (
    create_project,
    delete_project,
    get_project,
    list_projects,
    update_project_status,
)
from src.web_studio.queue_manager import task_queue
from src.web_studio.service import dispatch_pipeline_async, list_studio_clips

logger = logging.getLogger("artemis.tasks")
tasks_router = APIRouter(prefix="/api/tasks", tags=["tasks"])


class TaskCreateRequest(BaseModel):
    task_id: Optional[str] = None
    project_id: Optional[str] = None
    id: Optional[str] = None
    source_url: Optional[str] = None
    file_path: Optional[str] = None
    source: Optional[Dict[str, Any]] = None
    workflow: Optional[str] = "clips"
    output_format: Optional[str] = "vertical"
    clip_length: Optional[str] = "30-60"
    auto_reframe: bool = True
    add_subtitles: bool = True
    caption_template: Optional[str] = "hormozi"
    font_options: Optional[Dict[str, Any]] = None
    use_memes: Optional[bool] = False
    reference_media: Optional[Dict[str, Any]] = None
    reel_count: Optional[int] = 3
    top_k: Optional[int] = None
    instructions: Optional[str] = None
    user_prompt: Optional[str] = None
    cut_long_pauses: Optional[bool] = True
    pause_threshold_ms: Optional[int] = 1200
    remove_filler_words: Optional[bool] = True
    include_broll: Optional[bool] = False
    filtered_words: Optional[List[str]] = None


def _match_project_clips(proj: Dict[str, Any], all_clips: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Find studio clips belonging to a project by id, thumbnail stem, or source stem."""
    proj_id = str(proj.get("id") or "")
    source_path = str(proj.get("source_path") or "")
    src_stem = Path(source_path.split("?")[0]).stem
    thumb_base = (
        Path(proj["thumbnail"]).stem.replace("_thumbnail_vertical", "").replace("_thumbnail", "")
        if proj.get("thumbnail")
        else ""
    )
    return [
        c for c in all_clips
        if (
            (proj_id and (proj_id in c["id"] or proj_id in c["filename"]))
            or (thumb_base and (thumb_base in c["filename"] or thumb_base in c.get("path", "")))
            or (src_stem and len(src_stem) >= 4 and (src_stem in c["filename"] or src_stem in c.get("path", "")))
        )
    ]


@tasks_router.get("/billing-summary")
async def get_task_billing_summary():
    """Returns local studio compute quota and billing tier summary."""
    return api_success(
        monetization_enabled=False, plan="pro", subscription_status="active",
        subscription_provider="local", usage_count=0, usage_limit=None, remaining=999999,
        usage_minutes=0, minute_limit=999999, remaining_minutes=999999,
        output_short_side=1080, legacy_hd=True, can_schedule_posts=True, can_create_task=True,
        upgrade_required=False, reason=None, max_youtube_duration_seconds=14400,
        max_upload_duration_seconds=14400, max_upload_bytes=3 * 1024 * 1024 * 1024,
    )


@tasks_router.get("")
@tasks_router.get("/")
async def list_tasks():
    """Lists all generation tasks and video ingest records for the Studio Library."""
    projects, all_clips, tasks = list_projects(), list_studio_clips(), []
    for proj in projects:
        proj_id = str(proj.get("id") or "")
        source_path = str(proj.get("source_path") or "")
        status = proj.get("status", "processing")
        matching = _match_project_clips(proj, all_clips)
        cover_id = matching[0]["id"] if matching else None
        c_count = len(matching) if matching else proj.get("clips_count", 0)
        prog = proj.get("progress", 100 if status == "completed" else (0 if status == "error" else 50))
        tasks.append({
            "id": proj_id, "source_title": proj.get("title", "Untitled Project"), "source_url": source_path,
            "source_type": "youtube" if "youtube" in proj.get("source", "").lower() else "upload",
            "status": status, "progress": prog, "created_at": proj.get("created_at") or datetime.now().isoformat(),
            "clips_count": c_count, "cover_clip_id": cover_id,
            "top_virality_score": matching[0].get("virality_score", 88) if matching else 85,
        })
    return api_success(tasks=tasks, generations=tasks)


@tasks_router.post("/create")
async def create_task(req: TaskCreateRequest):
    """Initiates video clipping and AI timeline generation workflow."""
    source = req.source_url or req.file_path or (req.source.get("url") or req.source.get("file_path") if isinstance(req.source, dict) else None)
    if not source:
        raise HTTPException(status_code=400, detail="A video source link or file path is required")

    source_type = "youtube" if ("youtube" in source.lower() or "youtu.be" in source.lower()) else "upload"
    title = Path(source.split("?")[0]).stem.replace("_", " ").title() if "://" not in source else source
    target_reels = max(1, min(50, int(req.reel_count or req.top_k or 3)))
    req_id = req.task_id or req.project_id or req.id
    proj = create_project(
        title=title, source="YouTube" if source_type == "youtube" else "Upload",
        source_path=source, video_type="Viral Clips", aspect_ratio=req.output_format or "9:16",
        reel_count=target_reels,
        project_id=req_id,
    )
    # Parse clip duration window
    clip_len_str = str(req.clip_length or "30-60").lower()
    if "<30" in clip_len_str or "30s" in clip_len_str:
        target_clip_dur, min_dur, max_dur = 25.0, 15.0, 30.0
    elif "60-90" in clip_len_str:
        target_clip_dur, min_dur, max_dur = 75.0, 60.0, 90.0
    elif "90" in clip_len_str:
        target_clip_dur, min_dur, max_dur = 120.0, 90.0, 180.0
    else:
        target_clip_dur, min_dur, max_dur = 50.0, 30.0, 60.0

    # Parse framing aspect ratio & reframe mode
    output_fmt = str(req.output_format or "vertical").lower()
    if "split" in output_fmt or req.workflow == "series":
        target_aspect, reframe_mode = "9:16", "split_gameplay"
    elif "fit" in output_fmt:
        target_aspect, reframe_mode = "9:16", "fit"
    elif "pan" in output_fmt:
        target_aspect, reframe_mode = "9:16", "pan"
    elif "square" in output_fmt or "1:1" in output_fmt:
        target_aspect, reframe_mode = "1:1", "crop"
    elif "horizontal" in output_fmt or "16:9" in output_fmt or "original" in output_fmt:
        target_aspect, reframe_mode = "16:9", "original"
    else:
        target_aspect, reframe_mode = "9:16", "face_track"

    extract_shorts = True if (req.workflow in ["highlights", "series", "topic", "clips"] or source_type == "youtube") else False
    user_inst = req.instructions or req.user_prompt
    font_opts = req.font_options or {}
    dispatch_pipeline_async({
        "input_source": source,
        "style": str(req.caption_template or "hormozi").lower(),
        "extract_shorts": extract_shorts,
        "top_k": target_reels,
        "clip_duration": target_clip_dur,
        "min_clip_duration": min_dur,
        "max_clip_duration": max_dur,
        "aspect": target_aspect,
        "reframe": True if target_aspect != "16:9" else False,
        "reframe_mode": reframe_mode,
        "project_id": proj["id"],
        "instructions": user_inst,
        "use_memes": bool(req.use_memes),
        "add_subtitles": bool(req.add_subtitles),
        "include_broll": bool(req.include_broll),
        "cut_long_pauses": bool(req.cut_long_pauses),
        "pause_threshold_ms": req.pause_threshold_ms or 1200,
        "remove_filler_words": bool(req.remove_filler_words),
        "custom_font": font_opts.get("font_family"),
        "font_size": font_opts.get("font_size"),
        "font_color": font_opts.get("font_color"),
    })
    return api_success(
        status="created", task_id=proj["id"], id=proj["id"],
        task={"id": proj["id"], "source_title": proj["title"], "source_url": proj["source_path"], "status": "processing"},
    )


@tasks_router.get("/{task_id}/clips")
async def get_task_clips(task_id: str):
    """Returns list of extracted clips specifically belonging to this task."""
    proj = get_project(task_id)
    if not proj or proj.get("status") in ["pending", "processing"]:
        return api_success(clips=[], task_id=task_id)
    if proj.get("clips"):
        return api_success(clips=proj["clips"], task_id=task_id)

    matching = _match_project_clips(proj, list_studio_clips())
    return api_success(clips=matching, task_id=task_id)


@tasks_router.get("/{task_id}/progress")
async def get_task_progress(task_id: str, request: Request):
    """Live Server-Sent Events stream or polling endpoint for generation progress."""
    if "text/event-stream" in request.headers.get("accept", ""):
        async def sse_gen():
            while not await request.is_disconnected():
                try:
                    proj = get_project(task_id)
                except Exception as exc:
                    logger.warning("SSE progress query error for %s: %s", task_id, exc)
                    proj = None
                st = proj.get("status", "completed") if proj else "completed"
                is_done = (st == "completed")
                p = float(proj.get("progress", 100 if is_done else 50) if proj else 100)
                m = str(proj.get("progress_message", "Clips ready" if is_done else "Processing clips...") if proj else "Clips ready")
                payload = json.dumps({"status": st, "progress": p, "message": m})
                yield f"event: progress\ndata: {payload}\n\n"
                if st in ["completed", "error", "cancelled"]:
                    yield f"event: status\ndata: {payload}\n\n"
                    break
                await asyncio.sleep(1.0)
        return StreamingResponse(sse_gen(), media_type="text/event-stream")

    proj = get_project(task_id)
    st = proj.get("status", "processing") if proj else "completed"
    is_done, is_err = (st == "completed"), (st == "error")
    prog = proj.get("progress", 100 if is_done else (0 if is_err else 50)) if proj else 100
    msg = proj.get("progress_message", "Clips ready" if is_done else ("Pipeline error" if is_err else "Processing clips...")) if proj else "Clips ready"
    return api_success(status=st, progress=prog, stage="done" if is_done else ("error" if is_err else "rendering"), message=msg)


@tasks_router.get("/{task_id}")
async def get_task_details(task_id: str):
    """Retrieves status and details for an individual video task safely."""
    now_iso = datetime.now().isoformat()
    try:
        clean_id = task_id.split("?")[0].strip()
        proj = get_project(task_id) or get_project(clean_id)
    except Exception as exc:
        logger.error("Error querying project %s: %s", task_id, exc)
        proj = None

    if not proj:
        return api_success(
            id=task_id, source_title=task_id.split("?")[0].replace("_", " ").title() or "Studio Project",
            source_url="", source_type="upload", status="completed", progress=100,
            progress_message="Ready", created_at=now_iso, updated_at=now_iso,
            source_duration_seconds=60.0, clips_count=0,
        )

    status = proj.get("status", "processing")
    prog = proj.get("progress", 100 if status == "completed" else (0 if status == "error" else 50))
    prog_msg = proj.get("progress_message", "Clips ready" if status == "completed" else "Processing video with Intel Quick Sync...")
    return api_success(
        id=proj["id"], source_title=proj.get("title", "Studio Project"),
        source_url=proj.get("source_path", ""), source_type="youtube" if "youtube" in proj.get("source", "").lower() else "upload",
        status=status, progress=prog, progress_message=prog_msg,
        created_at=proj.get("created_at") or now_iso, updated_at=proj.get("updated_at") or now_iso,
        source_duration_seconds=proj.get("duration") or 60.0, clips_count=proj.get("clips_count", 0),
        reel_count=proj.get("reel_count", 3), top_k=proj.get("top_k", proj.get("reel_count", 3)),
    )


@tasks_router.delete("/{task_id}")
async def delete_task_handler(task_id: str):
    """Deletes task, purges associated media, and cancels any queue runs."""
    clean_id = task_id.split("?")[0]
    with task_queue._lock:
        for j in task_queue._jobs.values():
            if j.get("params", {}).get("project_id") in (task_id, clean_id) or j.get("id") in (task_id, clean_id):
                j["status"], j["completed_at"] = "cancelled", datetime.now().isoformat()
        task_queue._save_jobs_store()

    proj = get_project(task_id) or get_project(clean_id)
    src_stem = Path(proj.get("source_path", "")).stem if proj else ""

    if OUTPUT_DIR.exists():
        for f in list(OUTPUT_DIR.glob("*")):
            if (task_id and task_id in f.name) or (clean_id and clean_id in f.name) or (src_stem and len(src_stem) >= 4 and src_stem in f.name):
                try:
                    shutil.rmtree(f, ignore_errors=True) if f.is_dir() else f.unlink(missing_ok=True)
                except OSError as exc:
                    logger.warning("Failed to delete artifact %s: %s", f, exc)

    delete_project(task_id)
    delete_project(clean_id)
    return api_success(status="deleted", id=task_id, success=True)


@tasks_router.post("/{task_id}/cancel")
async def cancel_task_handler(task_id: str):
    """Cancels active background processing and marks project status as error."""
    clean_id = task_id.split("?")[0]
    with task_queue._lock:
        for j in task_queue._jobs.values():
            if j.get("params", {}).get("project_id") in (task_id, clean_id) or j.get("id") in (task_id, clean_id):
                j["status"], j["completed_at"] = "cancelled", datetime.now().isoformat()
        task_queue._save_jobs_store()
    update_project_status(task_id, "error", progress=0.0, progress_message="Cancelled by user")
    update_project_status(clean_id, "error", progress=0.0, progress_message="Cancelled by user")
    return api_success(status="cancelled", id=task_id)


@tasks_router.post("/{task_id}/resume")
async def resume_task_handler(task_id: str):
    """Retries a failed or interrupted task."""
    clean_id = task_id.split("?")[0]
    proj = get_project(task_id) or get_project(clean_id)
    if not proj:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found")
    source_path = proj.get("source_path")
    if not source_path:
        raise HTTPException(status_code=400, detail=f"Task '{task_id}' has no source_path to resume")
    update_project_status(proj["id"], "processing", progress=0.0, progress_message="Resuming processing with Intel Quick Sync...")
    dispatch_pipeline_async({"input_source": source_path, "project_id": proj["id"], "extract_shorts": True, "style": "hormozi"})
    return api_success(status="resumed", id=proj["id"])
