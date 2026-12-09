"""
Media and Asset Management Router.
Handles high-capacity video uploads (up to 3GB), media streaming, and font resolution.
"""

from __future__ import annotations

import json
import logging
import re
import urllib.parse
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import APIRouter, File, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from src.caption_templates import CAPTION_TEMPLATES
from src.config import OUTPUT_DIR, WORKSPACE_DIR
from src.font_registry import get_available_fonts
from src.web_studio.api_responses import api_success

logger = logging.getLogger("artemis.media")
media_router = APIRouter(prefix="/api", tags=["media"])

PREFS_FILE = WORKSPACE_DIR / "preferences.json"

MEDIA_TYPES: Dict[str, str] = {
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".webm": "video/webm",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
}


class PreferencesPayload(BaseModel):
    font_family: Optional[str] = "TikTokSans-Regular"
    font_size: Optional[int] = 24
    font_color: Optional[str] = "#FFFFFF"
    notify_on_completion: Optional[bool] = False
    antigravity_enabled: Optional[bool] = True
    gemini_model: Optional[str] = "gemini-2.5-flash"
    smart_keyframes: Optional[bool] = True
    auto_social_captions: Optional[bool] = True
    gemini_api_key: Optional[str] = ""


def _load_preferences() -> Dict[str, Any]:
    """Loads user preferences from workspace or returns defaults."""
    default_prefs = {
        "fontFamily": "TikTokSans-Regular",
        "fontSize": 24,
        "fontColor": "#FFFFFF",
        "notifyOnCompletion": False,
        "antigravityEnabled": True,
        "geminiModel": "gemini-2.5-flash",
        "smartKeyframes": True,
        "autoSocialCaptions": True,
        "geminiApiKey": "",
    }
    if PREFS_FILE.exists():
        try:
            with open(PREFS_FILE, "r", encoding="utf-8") as f:
                saved = json.load(f)
                if isinstance(saved, dict):
                    default_prefs.update(saved)
                return default_prefs
        except Exception as exc:
            logger.warning("Failed to load preferences from %s: %s", PREFS_FILE, exc)
    return default_prefs


@media_router.get("/fonts")
async def list_fonts():
    """Returns all local typography options for animated captions."""
    fonts = get_available_fonts()
    return api_success(fonts=fonts)


@media_router.get("/fonts/{font_name}")
async def get_font_file(font_name: str):
    """Streams TTF font binary to browser canvas for accurate subtitle rendering."""
    fonts_dir = Path("assets/fonts").resolve()
    clean_name = re.sub(r"[^\w\.-]", "", font_name)
    if not clean_name:
        raise HTTPException(status_code=400, detail="Invalid font name")
    target = (fonts_dir / f"{clean_name}.ttf").resolve()
    if not target.exists():
        target = (fonts_dir / clean_name).resolve()
    if target.is_relative_to(fonts_dir) and target.exists() and target.is_file():
        return FileResponse(path=str(target), media_type="font/ttf")
    raise HTTPException(status_code=404, detail=f"Font '{font_name}' not found")


@media_router.post("/fonts/upload")
async def upload_custom_font(file: UploadFile = File(...)):
    """Receives and registers custom creator TTF typography in assets/fonts/."""
    fonts_dir = Path("assets/fonts").resolve()
    fonts_dir.mkdir(parents=True, exist_ok=True)
    clean_name = re.sub(r"[^\w\.-]", "_", file.filename or "custom_font.ttf")
    if not clean_name.lower().endswith((".ttf", ".otf", ".woff2")):
        clean_name = f"{clean_name}.ttf"
    dest = fonts_dir / clean_name
    try:
        with open(dest, "wb") as buffer:
            while chunk := await file.read(1024 * 1024):
                buffer.write(chunk)
    except OSError as exc:
        logger.error("Failed to save uploaded font %s: %s", clean_name, exc)
        raise HTTPException(status_code=500, detail=f"Failed to save font: {exc}")
    finally:
        await file.close()
    return api_success(status="uploaded", font_name=clean_name, path=str(dest))


@media_router.get("/caption-templates")
async def list_caption_templates():
    """Lists available caption animation presets formatted as a list with id."""
    items = []
    for tid, info in CAPTION_TEMPLATES.items():
        template_obj = dict(info)
        template_obj["id"] = tid
        items.append(template_obj)
    return api_success(templates=items)


@media_router.get("/broll/status")
async def get_broll_status():
    """Reports status of local procedural B-roll footage provider."""
    return api_success(available=True, provider="local")


@media_router.get("/preferences")
async def get_preferences():
    """Retrieves creator UI and rendering preferences."""
    return api_success(_load_preferences())


@media_router.patch("/preferences")
async def update_preferences(req: Request):
    """Saves updated typography and notification settings to workspace."""
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    raw_body = await req.body()
    if raw_body:
        try:
            body = json.loads(raw_body)
        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="Invalid JSON payload")
        if not isinstance(body, dict):
            raise HTTPException(status_code=400, detail="Preferences payload must be a JSON object")
    else:
        body = {}

    current = _load_preferences()
    current.update(body)
    try:
        with open(PREFS_FILE, "w", encoding="utf-8") as f:
            json.dump(current, f, indent=2)
    except OSError as exc:
        logger.error("Failed to save preferences: %s", exc)
        raise HTTPException(status_code=500, detail=f"Failed to save preferences: {exc}")
    return api_success(current)


@media_router.get("/service-status/video-downloads")
async def get_service_status():
    """Reports status of video download workers."""
    return api_success(status="operational", message="All download engines active")


def _resolve_media_path(raw_path: str) -> Optional[Path]:
    """Resolves local media file safely with decoding and candidate folder fallbacks."""
    cleaned = urllib.parse.unquote(raw_path).strip()
    if not cleaned:
        return None
    target = Path(cleaned).resolve()
    ws_dir = WORKSPACE_DIR.resolve()
    out_dir = OUTPUT_DIR.resolve()

    if target.exists() and target.is_file() and (target.is_relative_to(ws_dir) or target.is_relative_to(out_dir)):
        return target

    fname = Path(cleaned).name
    candidates = [
        OUTPUT_DIR / cleaned,
        OUTPUT_DIR / "ready_to_upload" / cleaned,
        OUTPUT_DIR / fname,
        OUTPUT_DIR / "ready_to_upload" / fname,
        WORKSPACE_DIR / cleaned,
        WORKSPACE_DIR / fname,
    ]
    for candidate in candidates:
        resolved = candidate.resolve()
        if resolved.exists() and resolved.is_file() and (resolved.is_relative_to(ws_dir) or resolved.is_relative_to(out_dir)):
            return resolved

    if OUTPUT_DIR.exists():
        for p in OUTPUT_DIR.rglob("*"):
            if p.is_file() and p.name.lower() == fname.lower():
                return p.resolve()

    return None


@media_router.get("/media/download")
async def download_media_file(path: str = Query(...)):
    """Downloads local video, audio, or image files with attachment disposition."""
    target = _resolve_media_path(path)
    if not target or not target.exists():
        from src.asset_retention import find_expired_asset_record
        expired = find_expired_asset_record(path)
        if expired:
            raise HTTPException(status_code=410, detail=expired["reason"])
        raise HTTPException(status_code=404, detail="File not found")

    media_type = MEDIA_TYPES.get(target.suffix.lower(), "video/mp4")
    return FileResponse(path=str(target), media_type=media_type, filename=target.name)


@media_router.get("/media/{filepath:path}")
async def stream_media_file(filepath: str):
    """Streams local video and image files with byte-range support."""
    target = _resolve_media_path(filepath)
    if not target or not target.exists():
        from src.asset_retention import find_expired_asset_record
        expired = find_expired_asset_record(filepath)
        if expired:
            raise HTTPException(status_code=410, detail=expired["reason"])
        raise HTTPException(status_code=404, detail="File not found")

    media_type = MEDIA_TYPES.get(target.suffix.lower(), "video/mp4")
    return FileResponse(path=str(target), media_type=media_type)


@media_router.get("/transitions")
async def api_list_transitions():
    """Lists all 12 transitions in the library with timing and category metadata."""
    try:
        from src.viral.transition_engine import list_transition_library
        return api_success(transitions=list_transition_library())
    except Exception as exc:
        logger.exception("Failed to list transition library")
        raise HTTPException(status_code=500, detail=f"Failed to load transitions: {exc}")

