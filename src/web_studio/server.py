"""
FastAPI Local Web Studio Server.
Provides REST and WebSocket endpoints for video preview, timeline editing, social scheduling,
neural voice synthesis, batch export presets, and Quick Sync rendering.
"""

from __future__ import annotations

import asyncio
import logging
import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse

from src.caption_templates import CAPTION_TEMPLATES
from src.config import OUTPUT_DIR, WORKSPACE_DIR
from src.web_studio.api_responses import api_success, register_exception_handlers
from src.web_studio.projects_manager import (
    auto_cancel_stale_projects,
    create_project,
    delete_project,
    get_project,
    list_projects,
)
from src.web_studio.queue_manager import task_queue
from src.web_studio.routes_assets import assets_router
from src.web_studio.routes_automation import automation_router
from src.web_studio.routes_studio import studio_router
from src.web_studio.routes_animation import animation_router, script_history_router
from src.web_studio.routes_social_hub import social_hub_router
from src.web_studio.routes_universal_studio import universal_studio_router
from src.web_studio.routes_agentic import agentic_router
from src.web_studio.routes_auth import auth_router
from src.web_studio.routes_coder_api import coder_settings_router, openai_compat_router
from src.web_studio.routes_chatcut import chatcut_router
from src.web_studio.routes_clips import clips_router
from src.web_studio.routes_cpp_styles import cpp_styles_router
from src.web_studio.routes_director import director_router
from src.web_studio.routes_pro_editor import pro_editor_router
from src.web_studio.routes_drive import drive_router
from src.web_studio.routes_exports import exports_router
from src.web_studio.routes_library import library_router
from src.web_studio.routes_media import media_router
from src.web_studio.routes_models import models_router
from src.web_studio.routes_memes import memes_router
from src.web_studio.routes_opuscar import opuscar_router
from src.web_studio.routes_queue import queue_router
from src.web_studio.routes_gpu import gpu_router
from src.web_studio.routes_share import share_router
from src.web_studio.routes_sniper import sniper_router
from src.web_studio.routes_social import social_router
from src.web_studio.routes_system import system_router
from src.web_studio.routes_tasks import tasks_router
from src.web_studio.routes_voice import voice_router
from src.web_studio.schemas import (
    ReRenderRequest,
    StartPipelineRequest,
    TimelineRenderRequest,
)
from src.web_studio.service import (
    broadcaster,
    dispatch_pipeline_async,
    get_clip_by_id,
    get_system_telemetry,
    list_studio_clips,
    rerender_clip_job,
)
from src.web_studio.timeline_engine import render_multitrack_timeline

async def _retention_sweep_loop():
    """Periodically sweeps video/temp assets older than 48h while the server runs."""
    from src.asset_retention import cleanup_expired_assets
    # Allow initial health/Settings traffic to settle before background /data FUSE sweep
    await asyncio.sleep(20)
    while True:
        try:
            await asyncio.to_thread(cleanup_expired_assets)
        except Exception as exc:
            logger.warning("48h asset cleanup sweep skipped: %s", exc)
        await asyncio.sleep(3600)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.loop = asyncio.get_running_loop()
    task_queue.set_broadcaster(broadcaster)
    auto_cancel_stale_projects()
    task_queue.auto_cancel_stale_jobs()
    import threading
    from src.web_studio.routes_automation import resume_autopilot_if_enabled
    from src.cpp_3d_styles.atlas_queries import get_cpp_atlas_catalog, get_cpp_sprite_sheet_path
    t = threading.Timer(15.0, resume_autopilot_if_enabled)
    t.daemon = True
    t.start()
    def _warm_atlas() -> None:
        get_cpp_atlas_catalog()
        get_cpp_sprite_sheet_path()
    threading.Thread(target=_warm_atlas, daemon=True).start()
    retention_task = asyncio.create_task(_retention_sweep_loop())
    try:
        yield
    finally:
        retention_task.cancel()

logger = logging.getLogger("artemis.server")

app = FastAPI(title="ArtemisStudio API", version="3.0.0", lifespan=lifespan)
register_exception_handlers(app)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(clips_router)
app.include_router(auth_router)
app.include_router(coder_settings_router)
app.include_router(openai_compat_router)
app.include_router(tasks_router)
app.include_router(assets_router)
app.include_router(media_router)
app.include_router(system_router)
app.include_router(social_router)
app.include_router(voice_router)
app.include_router(exports_router)
app.include_router(memes_router)
app.include_router(queue_router)
app.include_router(share_router)
app.include_router(agentic_router)
app.include_router(chatcut_router)
app.include_router(sniper_router)
app.include_router(library_router)
app.include_router(animation_router)
app.include_router(script_history_router)
app.include_router(social_hub_router)
app.include_router(universal_studio_router)
app.include_router(models_router)
app.include_router(drive_router)
app.include_router(gpu_router)
app.include_router(director_router)
app.include_router(pro_editor_router)
app.include_router(automation_router)
app.include_router(opuscar_router)
app.include_router(cpp_styles_router)
app.include_router(studio_router)

@app.get("/")
async def index_page():
    """Serves studio status page linking to modern web frontend."""
    html_content = (
        "<!DOCTYPE html><html><head><title>ArtemisStudio</title></head>"
        "<body style='font-family:sans-serif;background:#090d16;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;'>"
        "<div style='text-align:center;'><h1>🎬 ArtemisStudio</h1><p>Local AI Video Engine Running on Port 8000.</p>"
        "<p><a href='http://localhost:3000' style='color:#10b981;font-weight:bold;'>Open ArtemisStudio (http://localhost:3000) &rarr;</a></p></div></body></html>"
    )
    return HTMLResponse(content=html_content, status_code=200)


@app.get("/api/status")
async def api_status():
    """Returns local system telemetry and hardware acceleration status without blocking event loop."""
    hw = await asyncio.to_thread(get_system_telemetry)
    return api_success(status="online", hardware=hw)


@app.get("/api/templates")
async def api_templates():
    """Lists all available animated caption templates and their visual properties."""
    return api_success(templates=CAPTION_TEMPLATES)


@app.get("/api/clips")
async def api_clips():
    """Lists all generated video shorts and master edits."""
    clips = await asyncio.to_thread(list_studio_clips)
    return api_success(clips=clips)


@app.get("/api/clips/{clip_id}")
async def api_clip_details(clip_id: str):
    """Retrieves full transcript and virality rationale for a single clip."""
    clip = await asyncio.to_thread(get_clip_by_id, clip_id)
    if not clip:
        raise HTTPException(status_code=404, detail=f"Clip '{clip_id}' not found")
    return api_success(clip)


@app.get("/api/projects")
async def api_list_projects():
    """Lists all active and completed video ingest projects for the dashboard."""
    projects = await asyncio.to_thread(list_projects)
    return api_success(projects=projects)


@app.get("/api/projects/{project_id}")
async def api_get_project(project_id: str):
    """Retrieves details and status of a single project."""
    proj = get_project(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    return api_success(proj)


@app.delete("/api/projects/{project_id}")
async def api_delete_project(project_id: str):
    """Removes a project record from the catalog."""
    delete_project(project_id)
    return api_success(status="deleted", project_id=project_id)


@app.post("/api/upload/authorization")
async def api_upload_authorization():
    """Returns local upload authorization instructing direct proxy upload."""
    return api_success(
        directUpload=False,
        uploadUrl="/api/upload",
        video_path="",
    )


@app.post("/api/upload")
async def api_upload_media(
    file: Optional[UploadFile] = File(None),
    video: Optional[UploadFile] = File(None),
):
    """Receives and streams uploaded video media to workspace chunked (<8GB RAM safe)."""
    upload_file = file or video
    if not upload_file:
        raise HTTPException(status_code=400, detail="No video file provided in form data")

    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    raw_name = Path(upload_file.filename or "uploaded_video.mp4").name
    clean_filename = re.sub(r"[^\w\.-]", "_", raw_name)
    dest_path = WORKSPACE_DIR / clean_filename

    try:
        with open(dest_path, "wb") as buffer:
            while chunk := await upload_file.read(2 * 1024 * 1024):
                buffer.write(chunk)
    except OSError as exc:
        logger.error("Upload write failed for %s: %s", dest_path, exc)
        raise HTTPException(status_code=500, detail=f"Failed to save upload: {exc}")
    finally:
        await upload_file.close()

    return api_success(
        status="uploaded",
        path=str(dest_path),
        video_path=str(dest_path),
        filename=clean_filename,
        size_bytes=dest_path.stat().st_size,
    )


@app.post("/api/clips/rerender")
async def api_rerender_clip(req: ReRenderRequest):
    """Re-renders a clip with a new subtitle template and hook headline using Quick Sync."""
    try:
        loop = asyncio.get_running_loop()
        result = await loop.run_in_executor(
            None,
            rerender_clip_job,
            req.clip_id,
            req.template_name,
            req.hook_title,
            req.trim_start,
            req.trim_end,
            req.gameplay_theme,
        )
        return api_success(result) if isinstance(result, dict) else api_success(result=result)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        logger.exception("Re-render failed for clip %s", req.clip_id)
        raise HTTPException(status_code=500, detail=f"Re-render failed: {exc}")


@app.post("/api/timeline/render")
async def api_render_timeline(req: TimelineRenderRequest):
    """Compiles multi-track NLE timeline into vertical 9:16 deliverable using Intel QSV."""
    target_clip = get_clip_by_id(req.clip_id)
    video_path = Path(target_clip["path"]) if target_clip else (OUTPUT_DIR / f"{req.clip_id}.mp4")
    if not video_path.exists():
        video_path = WORKSPACE_DIR / f"{req.clip_id}.mp4"
    if not video_path.exists():
        raise HTTPException(status_code=404, detail=f"Source video '{req.clip_id}' not found")

    out_name = f"timeline_{video_path.stem}_{req.subtitle_style}.mp4"
    loop = asyncio.get_running_loop()
    try:
        result = await loop.run_in_executor(
            None,
            render_multitrack_timeline,
            video_path,
            out_name,
            req.cuts,
            req.subtitle_style,
            req.hook_title,
            req.split_gameplay,
            req.gameplay_theme,
            req.split_story_animation,
            req.transition or "cut",
            req.transition_duration or 0.35,
            req.caption_depth or "foreground",
            None,
            0.18,
            req.easing or "ease-in-out",
            req.export_preset or "tiktok_vertical",
        )
        return api_success(result) if isinstance(result, dict) else api_success(result=result)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.exception("Timeline compilation failed for clip %s", req.clip_id)
        raise HTTPException(status_code=500, detail=f"Timeline compilation failed: {exc}")


@app.post("/api/pipeline/start")
async def api_start_pipeline(req: StartPipelineRequest):
    """Launches full video production or shorts extraction in background thread."""
    if not req.input_source or not req.input_source.strip():
        raise HTTPException(status_code=400, detail="input_source is required")

    source_type = "YouTube" if ("youtube" in req.input_source.lower() or "youtu.be" in req.input_source.lower()) else "URL"
    target_k = max(1, min(50, int(req.reel_count or req.top_k or 4)))
    proj = create_project(
        title=Path(req.input_source).stem.replace("_", " ").title() if "://" not in req.input_source else req.input_source,
        source=source_type,
        source_path=req.input_source,
        video_type="Gameplay Split" if req.reframe_mode == "split_gameplay" else "Viral Clips",
        aspect_ratio="9:16" if req.reframe else req.aspect,
        reel_count=target_k,
        project_id=req.project_id,
    )

    params = req.model_dump()
    params["top_k"] = target_k
    params["extract_shorts"] = req.extract_shorts or (req.reel_count is not None and req.reel_count > 0)
    params["project_id"] = proj["id"]
    dispatch_pipeline_async(params)
    return api_success(
        status="started",
        project_id=proj["id"],
        input_source=req.input_source,
        style=req.style,
        extract_shorts=req.extract_shorts,
    )


@app.websocket("/ws/progress")
async def websocket_progress(websocket: WebSocket):
    """Real-time pipeline telemetry and progress streaming."""
    await websocket.accept()
    broadcaster.register(websocket)
    try:
        await websocket.send_json({"type": "connected", "telemetry": get_system_telemetry()})
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        broadcaster.unregister(websocket)
    except Exception as exc:
        logger.debug("WebSocket progress closed: %s", exc)
        broadcaster.unregister(websocket)
