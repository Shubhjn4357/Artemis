"""
Animation Studio FastAPI Router.
Exposes locked character bible, reference turnaround sheets, screenplay/animatic timeline,
WebGL renderer files, and background animatic / 20m+ film render orchestration.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

from src.animation_studio import (
    ANIMATIC_OUTPUT_PATH,
    ANIMATION_OUTPUT_PATH,
    ANIMATION_REFS_DIR,
    ANIMATION_WORKSPACE_DIR,
)
from src.animation_studio.character_bible import load_locked_bible, lock_character_bible
from src.animation_studio.film_assembler import RENDER_STATUS_FILE
from src.animation_studio.script_tracker import list_script_history
from src.animation_studio.screenplay_data import build_locked_screenplay, load_locked_screenplay

animation_router = APIRouter(prefix="/api/animation", tags=["animation"])
script_history_router = APIRouter(prefix="/api/blocktoon", tags=["animation"])
RENDERER_DIR = Path(__file__).resolve().parent.parent / "animation_studio" / "hybrid_renderer"


class RenderLaunchRequest(BaseModel):
    mode: str = "final"
    workers: int = 4


@script_history_router.get("/script-history")
async def api_get_script_history(limit: int = 50):
    """Returns recent generated/published script fingerprints for duplicate review."""
    return {"history": list_script_history(limit=max(1, min(200, limit)))}


@animation_router.get("/bible")
async def api_get_character_bible():
    """Returns locked character, shadow, prop, and style continuity bible."""
    return load_locked_bible()


@animation_router.post("/bible/lock")
async def api_relock_bible():
    """Regenerates immutable SHA256 design lock and screenplay shot manifest."""
    bible = lock_character_bible()
    screenplay = build_locked_screenplay()
    return {"bible": bible, "screenplay": screenplay}


@animation_router.get("/screenplay")
async def api_get_screenplay():
    """Returns full locked 20m+ 12-sequence screenplay & shot-by-shot animatic manifest."""
    return load_locked_screenplay()


@animation_router.get("/ref/{filename}")
async def api_get_reference_image(filename: str):
    """Serves locked turnaround sheet or environment concept reference image."""
    clean = re.sub(r"[^\w\.-]", "", filename)
    target = ANIMATION_REFS_DIR / clean
    if not target.exists():
        raise HTTPException(status_code=404, detail=f"Reference asset '{clean}' not found")
    return FileResponse(path=str(target))


@animation_router.get("/viewer/{filename}")
async def api_serve_renderer_file(filename: str):
    """Serves hybrid 3D/2D WebGL viewer HTML/JS bundles for live studio inspection."""
    clean = re.sub(r"[^\w\.-]", "", filename)
    target = RENDERER_DIR / clean
    if not target.exists():
        raise HTTPException(status_code=404, detail=f"Renderer file '{clean}' not found")
    media = "text/html" if clean.endswith(".html") else "application/javascript"
    return FileResponse(path=str(target), media_type=media)


@animation_router.get("/status")
async def api_get_render_status():
    """Returns live animatic and final film render progress + output availability."""
    status_data = {}
    if RENDER_STATUS_FILE.exists():
        try:
            status_data = json.loads(RENDER_STATUS_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {
        "render": status_data,
        "animatic_ready": ANIMATIC_OUTPUT_PATH.exists(),
        "animatic_url": f"/api/media/{ANIMATIC_OUTPUT_PATH.name}" if ANIMATIC_OUTPUT_PATH.exists() else None,
        "film_ready": ANIMATION_OUTPUT_PATH.exists(),
        "film_url": f"/api/media/{ANIMATION_OUTPUT_PATH.name}" if ANIMATION_OUTPUT_PATH.exists() else None,
    }


@animation_router.get("/download/{kind}")
async def api_download_animation_video(kind: str):
    """Direct attachment download endpoint for the 20m+ film or locked animatic."""
    target = ANIMATIC_OUTPUT_PATH if kind == "animatic" else ANIMATION_OUTPUT_PATH
    if not target.exists():
        raise HTTPException(status_code=404, detail=f"{kind} video not found")
    return FileResponse(path=str(target), media_type="video/mp4", filename=target.name)


@animation_router.post("/render")
async def api_launch_render(req: RenderLaunchRequest):
    """Launches background locked animatic or Full HD 20m+ 3D/2D film production."""
    mode = "animatic" if req.mode == "animatic" else "final"
    script = Path(__file__).resolve().parent.parent / "animation_studio" / "film_assembler.py"
    subprocess.Popen(
        [sys.executable, "-u", str(script), mode, str(max(1, min(6, req.workers)))],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return {"status": "started", "mode": mode, "workers": req.workers}
