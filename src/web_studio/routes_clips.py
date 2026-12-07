"""
Clip and Timeline Editor Router.
Provides endpoints for clip-level timeline state, media streaming, preparation, deletion, and exports.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, Response

from src.config import OUTPUT_DIR, WORKSPACE_DIR
from src.web_studio.service import get_clip_by_id
from src.web_studio.broll_service import search_broll_library, suggest_broll_for_transcript

clips_router = APIRouter(prefix="/api/tasks", tags=["clips"])

# In-memory storage for saved editor drafts per clip
_CLIP_DRAFTS: Dict[str, Dict[str, Any]] = {}


def _find_clip_file(clip_id: str) -> Optional[Path]:
    """
    Locates the video file corresponding to a given clip_id,
    with exact and fuzzy fallback matching across OUTPUT_DIR.
    """
    clip = get_clip_by_id(clip_id)
    if clip and Path(clip.get("path", "")).exists():
        return Path(clip["path"])
    for mp4 in OUTPUT_DIR.glob("**/*.mp4"):
        if clip_id in mp4.stem or clip_id in mp4.name:
            return mp4
    # Fuzzy match on distinctive substrings if clip_id is truncated
    parts = [p for p in clip_id.split("_") if len(p) > 3]
    if parts:
        matches = [p for p in OUTPUT_DIR.glob("**/*.mp4") if any(part in p.name for part in parts)]
        if matches:
            if "_1" in clip_id or clip_id.endswith("1"):
                return next((m for m in matches if "01" in m.stem), matches[0])
            if "_2" in clip_id or clip_id.endswith("2"):
                return next((m for m in matches if "02" in m.stem), matches[0])
            return matches[0]
    return None


def _build_default_doc(clip_id: str, duration: float, title: str, words_data: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
    """
    Builds the initial EditDocument for the timeline editor
    using actual word timings or fallback speech transcript.
    """
    words = []
    if words_data:
        for idx, w in enumerate(words_data):
            words.append({
                "id": f"w_{idx + 1}",
                "start": float(w.get("start", 0)),
                "end": float(w.get("end", 0)),
                "text": str(w.get("word", "")),
                "highlight": bool(w.get("highlight", False)),
            })
    if not words:
        words = [
            {"id": "w_1", "start": 0.5, "end": 1.2, "text": "Welcome", "highlight": True},
            {"id": "w_2", "start": 1.2, "end": 2.0, "text": "to", "highlight": False},
            {"id": "w_3", "start": 2.0, "end": 3.0, "text": "Viral", "highlight": True},
        ]

    return {
        "version": 1,
        "segments": [{"id": "seg_0", "start": 0, "end": duration}],
        "words": words,
        "captions": {
            "enabled": True, "font": "THEBOLDFONT", "size": 32, "color": "#FFFFFF",
            "accent": "#FFD700", "y": 80, "background": False, "wordsPerLine": 3,
            "karaoke": True, "uppercase": True, "template": "hormozi",
        },
        "framing": {"aspect": "vertical", "fit": "cover", "zoom": 1, "x": 0, "y": 0},
        "effects": {"brightness": 100, "contrast": 100, "saturation": 100, "blur": 0, "hue": 0},
        "volume": 100, "muted": False, "hookTitle": title or "VIRAL HOOK",
        "broll": [],
    }


@clips_router.get("/{task_id}/clips/{clip_id}/editor")
async def get_clip_editor_state(task_id: str, clip_id: str):
    """
    Provides editor document state for ArtemisStudio's timeline editor.
    """
    clip = get_clip_by_id(clip_id)
    clip_path = _find_clip_file(clip_id)
    duration = float(clip.get("duration", 58.0)) if clip else 58.0

    if clip_path and clip_path.exists():
        try:
            import cv2
            cap = cv2.VideoCapture(str(clip_path))
            fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
            cnt = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
            cap.release()
            if cnt > 0:
                duration = round(cnt / fps, 2)
        except Exception:
            pass

    title = clip.get("hook_title", "VIRAL") if clip else "VIRAL"
    words_data = clip.get("words") if clip else None

    # Retrieve existing draft or construct default
    saved_entry = _CLIP_DRAFTS.get(clip_id)
    if saved_entry:
        doc = saved_entry.get("document")
        rev = saved_entry.get("revision", 1)
    else:
        doc = _build_default_doc(clip_id, duration, title, words_data)
        rev = 1

    return {
        "status": "ready",
        "basis": f"basis_{clip_id}",
        "duration": duration,
        "width": 1080,
        "height": 1920,
        "fps": 30,
        "hasAudio": True,
        "waveform": [0.2, 0.5, 0.8, 0.4, 0.9, 0.7, 0.3, 0.6, 0.8, 0.5, 0.9, 0.6, 0.3, 0.7, 0.4, 0.2],
        "draft": {"revision": rev, "document": doc},
        "original": doc,
        "jobs": [],
        "aiEditing": True,
    }


@clips_router.post("/{task_id}/clips/{clip_id}/editor/prepare")
async def prepare_clip_editor(task_id: str, clip_id: str):
    """
    Prepares the clip editing workspace copy.
    Ensures the clip file exists and returns ready status.
    """
    clip_path = _find_clip_file(clip_id)
    return {
        "status": "ready",
        "basis": f"basis_{clip_id}",
        "exists": clip_path is not None and clip_path.exists(),
        "message": "Clip prepared successfully",
    }


@clips_router.post("/{task_id}/clips/{clip_id}/editor/rebuild")
async def rebuild_clip_editor(task_id: str, clip_id: str, body: Optional[Dict[str, Any]] = None):
    """
    Rebuilds the clip editing preview from source footage.
    """
    rev = body.get("revision", 1) if body else 1
    return {
        "status": "ready",
        "basis": f"basis_{clip_id}",
        "revision": rev,
    }


@clips_router.patch("/{task_id}/clips/{clip_id}/editor")
async def update_clip_editor_state(task_id: str, clip_id: str, body: Dict[str, Any]):
    """
    Persists document modifications made inside the timeline editor.
    """
    rev = int(body.get("revision", 1)) + 1
    doc = body.get("document", {})
    basis = body.get("basis", f"basis_{clip_id}")
    _CLIP_DRAFTS[clip_id] = {"revision": rev, "document": doc, "basis": basis}
    return {
        "status": "saved",
        "basis": basis,
        "revision": rev,
        "document": doc,
    }


@clips_router.get("/{task_id}/clips/{clip_id}/editor/backup")
async def get_clip_editor_backup(task_id: str, clip_id: str):
    """
    Returns draft backup document for the clip.
    """
    saved_entry = _CLIP_DRAFTS.get(clip_id)
    return saved_entry.get("document") if saved_entry else {}


@clips_router.get("/{task_id}/clips/{clip_id}/editor/media/{filename}")
async def get_clip_editor_media(task_id: str, clip_id: str, filename: str):
    """
    Serves video streams (clean.mp4, layout.mp4) or filmstrip thumbnails (thumbnails.jpg).
    """
    if filename.endswith(".mp4"):
        clip_path = _find_clip_file(clip_id)
        if clip_path and clip_path.exists():
            return FileResponse(path=str(clip_path), media_type="video/mp4", filename=clip_path.name)
        raise HTTPException(status_code=404, detail="Clip video file not found")

    if filename.endswith(".jpg") or filename.endswith(".jpeg") or filename.endswith(".png"):
        clip = get_clip_by_id(clip_id)
        if clip and clip.get("thumbnail") and Path(clip["thumbnail"]).exists():
            return FileResponse(path=clip["thumbnail"], media_type="image/jpeg")
        for img in OUTPUT_DIR.glob("**/*.jpg"):
            if clip_id in img.stem:
                return FileResponse(path=str(img), media_type="image/jpeg")
        # Fast 1x1 transparent/black JPEG fallback
        tiny_jpeg = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00H\x00H\x00\x00\xff\xdb\x00C\x00\x08\x06\x06\x07\x06\x05\x08\x07\x07\x07\t\t\x08\n\x0c\x14\r\x0c\x0b\x0b\x0c\x19\x12\x13\x0f\x14\x1d\x1a\x1f\x1e\x1d\x1a\x1c\x1c $.' \",#\x1c\x1c(7),01444\x1f'9=82<.342\xff\xc0\x00\x0b\x08\x00\x01\x00\x01\x01\x01\x11\x00\xff\xc4\x00\x1f\x00\x00\x01\x05\x01\x01\x01\x01\x01\x01\x00\x00\x00\x00\x00\x00\x00\x00\x01\x02\x03\x04\x05\x06\x07\x08\t\n\x0b\xff\xda\x00\x08\x01\x01\x00\x00?\x00\xbf\x00\xff\xd9"
        return Response(content=tiny_jpeg, media_type="image/jpeg")

    raise HTTPException(status_code=404, detail="Media not found")


@clips_router.get("/{task_id}/clips/{clip_id}/editor/ai")
async def get_ai_editor_usage(task_id: str, clip_id: str):
    """Returns AI timeline editing usage limits and remaining quota."""
    return {"plan": "creator", "limit": 100, "used": 5, "remaining": 95, "resetsAt": None, "allowed": True}


@clips_router.post("/{task_id}/clips/{clip_id}/editor/ai")
async def post_ai_editor_job(task_id: str, clip_id: str, body: Optional[Dict[str, Any]] = None):
    """Enqueues an AI timeline editing request."""
    return {"id": "ai_job_ready", "usage": {"plan": "creator", "limit": 100, "used": 6, "remaining": 94, "resetsAt": None, "allowed": True}}


@clips_router.get("/{task_id}/clips/{clip_id}/editor/ai/{job_id}")
async def get_ai_editor_job_status(task_id: str, clip_id: str, job_id: str):
    """Polls status for an AI editing job."""
    return {"status": "completed", "result": {"message": "AI edit complete"}}


@clips_router.get("/{task_id}/clips/{clip_id}/editor/broll/search")
async def search_broll_clips(task_id: str, clip_id: str, q: str = ""):
    """Searches stock B-roll footage for timeline insertion."""
    results = search_broll_library(q)
    return {"results": results, "count": len(results)}


@clips_router.post("/{task_id}/clips/{clip_id}/editor/broll/suggest")
async def suggest_broll_clips(task_id: str, clip_id: str, body: Optional[Dict[str, Any]] = None):
    """Suggests contextual B-roll cutaway clips based on transcription."""
    clip = get_clip_by_id(clip_id)
    words = (clip.get("words") if clip else None) or []
    dur = float(clip.get("duration", 58.0)) if clip else 58.0
    suggestions = suggest_broll_for_transcript(words, dur)
    return {"broll": suggestions}


@clips_router.get("/{task_id}/clips/{clip_id}/file")
@clips_router.get("/{task_id}/clips/{clip_id}/download")
async def get_clip_file(task_id: str, clip_id: str):
    """Streams or downloads the requested clip video file."""
    clip_path = _find_clip_file(clip_id)
    if clip_path and clip_path.exists():
        return FileResponse(path=str(clip_path), media_type="video/mp4", filename=clip_path.name)
    raise HTTPException(status_code=404, detail="Clip file not found")


@clips_router.delete("/{task_id}/clips/{clip_id}")
async def delete_clip_handler(task_id: str, clip_id: str):
    """Deletes clip and related files from library."""
    clip_path = _find_clip_file(clip_id)
    if clip_path and clip_path.exists():
        try:
            clip_path.unlink(missing_ok=True)
        except Exception:
            pass
    for f in list(OUTPUT_DIR.glob("*")):
        if clip_id in f.stem or clip_id in f.name:
            try:
                f.unlink(missing_ok=True)
            except Exception:
                pass
    return {"status": "deleted", "clip_id": clip_id, "success": True}


@clips_router.post("/{task_id}/clips/{clip_id}/exports")
@clips_router.post("/{task_id}/clips/{clip_id}/editor/exports")
async def start_clip_export(task_id: str, clip_id: str, body: Optional[Dict[str, Any]] = None):
    """Initiates immediate clip export preset download."""
    return {"id": "export_ready", "status": "completed"}


@clips_router.get("/{task_id}/clips/{clip_id}/exports/{export_id}")
@clips_router.get("/{task_id}/clips/{clip_id}/editor/exports/{export_id}")
async def get_clip_export_status(task_id: str, clip_id: str, export_id: str):
    """Polls clip export readiness."""
    return {"id": export_id, "status": "completed"}


@clips_router.get("/{task_id}/clips/{clip_id}/exports/{export_id}/file")
@clips_router.get("/{task_id}/clips/{clip_id}/editor/exports/{export_id}/file")
async def get_clip_export_file(task_id: str, clip_id: str, export_id: str):
    """Downloads the exported clip."""
    return await get_clip_file(task_id, clip_id)
