"""
Projects and Video Ingest Management Service.
Tracks imported video projects, execution statuses, and generated clips for the Studio Dashboard.
"""

from __future__ import annotations

import json
import logging
import re
import time
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import OUTPUT_DIR, WORKSPACE_DIR

logger = logging.getLogger("artemis.projects")
PROJECTS_FILE = WORKSPACE_DIR / "projects.json"
_SESSION_BOOT_TIME = time.time()


def _clean_identifier(raw: Any) -> str:
    """Sanitizes an input string into a URL-safe alphanumeric identifier."""
    if not raw:
        return ""
    text = str(raw).strip().split("?")[0]
    return re.sub(r"[^a-zA-Z0-9_-]", "_", text).strip("_")


def _load_projects_store() -> List[Dict[str, Any]]:
    """Loads persistent projects catalog from workspace JSON file, sanitizing IDs and deduplicating."""
    if not PROJECTS_FILE.exists():
        return []
    try:
        with open(PROJECTS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            raw = data.get("projects", []) if isinstance(data, dict) else (data if isinstance(data, list) else [])
            seen: set[str] = set()
            deduped: List[Dict[str, Any]] = []
            for p in raw:
                if not isinstance(p, dict):
                    continue
                raw_id = str(p.get("id") or "").strip()
                clean_id = _clean_identifier(raw_id) or f"proj_{uuid.uuid4().hex[:8]}"
                p["id"] = clean_id
                # Auto-cancel orphaned stuck tasks from previous sessions on restart
                is_stale = float(p.get("created_timestamp") or 0.0) < (_SESSION_BOOT_TIME - 1.0)
                if is_stale and p.get("status") in ("processing", "queued", "pending", "running"):
                    scan_dirs = (OUTPUT_DIR, OUTPUT_DIR / "ready_to_upload", OUTPUT_DIR / "exports")
                    has_clips = any(
                        clean_id in mp4.name
                        for d in scan_dirs
                        if d.is_dir()
                        for mp4 in d.glob("*.mp4")
                    )
                    if has_clips:
                        p["status"], p["progress"], p["progress_message"] = "completed", 100.0, "Clips ready"
                    else:
                        p["status"], p["progress"] = "cancelled", 0.0
                        p["progress_message"] = "Auto-cancelled: server or pipeline was closed or restarted"
                if clean_id not in seen:
                    seen.add(clean_id)
                    deduped.append(p)
            return deduped
    except Exception as exc:
        logger.error(f"Failed to load projects store: {exc}")
        return []


def _save_projects_store(projects: List[Dict[str, Any]]) -> None:
    """Persists projects catalog to workspace JSON file."""
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    try:
        with open(PROJECTS_FILE, "w", encoding="utf-8") as f:
            json.dump({"projects": projects, "updated_at": datetime.now().isoformat()}, f, indent=2)
    except Exception as exc:
        logger.error(f"Failed to save projects store: {exc}")


def list_projects() -> List[Dict[str, Any]]:
    """Retrieves all video projects sorted by creation date descending."""
    return sorted(_load_projects_store(), key=lambda p: str(p.get("created_at") or ""), reverse=True)


def get_project(project_id: str) -> Optional[Dict[str, Any]]:
    """Finds a single project by unique identifier, original ID, or token matching."""
    if not project_id:
        return None
    projects = _load_projects_store()
    raw_target = str(project_id).strip()
    clean_target = _clean_identifier(raw_target)
    tokens = [t for t in re.split(r"[^a-zA-Z0-9]", raw_target) if len(t) >= 6 and t not in ("task", "proj", "project")]
    for p in projects:
        if not isinstance(p, dict):
            continue
        pid = str(p.get("id") or "").strip()
        orig_id = str(p.get("original_id") or "").strip()
        if not pid:
            continue
        # Exact match
        if raw_target in (pid, orig_id) or clean_target in (pid, orig_id):
            return p
        # Token match (e.g. timestamp token 1795116489)
        if any(t in pid or (orig_id and t in orig_id) for t in tokens):
            return p
        # Prefix or substring match for resilient URL recovery
        if clean_target and len(clean_target) >= 8:
            if pid.startswith(clean_target) or clean_target.startswith(pid) or clean_target in pid or pid in clean_target:
                return p
    return None


def create_project(
    title: str,
    source: str,
    source_path: str,
    video_type: str = "Viral Clips",
    aspect_ratio: str = "9:16",
    duration: float = 0.0,
    reel_count: int = 3,
    project_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Creates and records a new video production project with an assigned or URL-safe ID."""
    projects = _load_projects_store()
    raw_stem = Path(str(source_path).split("?")[0]).stem
    clean_stem = _clean_identifier(raw_stem)[:12] or "source"
    assigned_id = _clean_identifier(project_id) if project_id else f"proj_{int(time.time())}_{uuid.uuid4().hex[:6]}_{clean_stem}"
    new_proj = {
        "id": assigned_id,
        "original_id": str(project_id or assigned_id),
        "title": title or raw_stem.replace("_", " ").title(),
        "source": source,
        "source_path": source_path,
        "video_type": video_type,
        "aspect_ratio": aspect_ratio,
        "status": "processing",
        "progress": 0.0,
        "progress_message": "Initializing video ingest with Intel Quick Sync...",
        "duration": duration,
        "created_at": datetime.now().strftime("%b %d, %Y"),
        "created_timestamp": time.time(),
        "thumbnail": None,
        "clips_count": 0,
        "reel_count": reel_count,
        "top_k": reel_count,
    }
    projects.insert(0, new_proj)
    _save_projects_store(projects)
    return new_proj


def update_project_status(
    project_id: str,
    status: str,
    progress: float = 100.0,
    thumbnail: Optional[str] = None,
    clips_count: Optional[int] = None,
    clips: Optional[List[Dict[str, Any]]] = None,
    progress_message: Optional[str] = None,
    stage: Optional[str] = None,
    clip_index: Optional[int] = None,
    total_clips: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    """Updates progress, stage, state, and deliverable counts for an active project."""
    if not project_id:
        return None
    projects = _load_projects_store()
    raw_target = str(project_id).strip()
    clean_target = _clean_identifier(raw_target)
    target = None
    for p in projects:
        pid = str(p.get("id") or "").strip()
        if pid in (raw_target, clean_target) or (clean_target and len(clean_target) >= 8 and clean_target in pid):
            target = p
            break

    if not target:
        return None

    target["status"] = status
    target["progress"] = progress
    if progress_message:
        target["progress_message"] = progress_message
    if stage:
        target["stage"] = stage
    if clip_index is not None:
        target["clip_index"] = clip_index
    if total_clips is not None:
        target["total_clips"] = total_clips
    if thumbnail:
        target["thumbnail"] = thumbnail
    if clips_count is not None:
        target["clips_count"] = clips_count
    if clips is not None:
        target["clips"] = clips

    _save_projects_store(projects)
    return target


def delete_project(project_id: str) -> bool:
    """Deletes project entry from persistent catalog with fuzzy fallback matching."""
    if not project_id:
        return False
    projects = _load_projects_store()
    raw_target = str(project_id).strip()
    clean_target = _clean_identifier(raw_target)
    tokens = [t for t in re.split(r"[^a-zA-Z0-9]", raw_target) if len(t) >= 8 and t not in ("task", "proj", "project")]
    filtered, found = [], False
    for p in projects:
        if not isinstance(p, dict):
            continue
        pid = str(p.get("id") or "").strip()
        token_match = any(t in pid for t in tokens)
        is_match = (
            pid == raw_target
            or pid == clean_target
            or token_match
            or (clean_target and len(clean_target) >= 8 and (pid.startswith(clean_target) or clean_target.startswith(pid) or clean_target in pid or pid in clean_target))
        )
        if is_match and not found:
            found = True
        else:
            filtered.append(p)

    if found or len(filtered) < len(projects):
        _save_projects_store(filtered)
        return True
    return False


def auto_cancel_stale_projects() -> int:
    """Scans and auto-cancels any stuck processing/queued projects from prior sessions."""
    projects = _load_projects_store()
    _save_projects_store(projects)
    return len([p for p in projects if p.get("status") == "cancelled"])

