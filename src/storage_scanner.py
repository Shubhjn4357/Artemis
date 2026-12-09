"""
Storage Video Scanner & Companion Metadata Reader.
Scans output directories and indexes all rendered videos with companion metadata.
"""

from __future__ import annotations

import json
import re
from urllib.parse import quote
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import OUTPUT_DIR, WORKSPACE_DIR

READY_DIR = OUTPUT_DIR / "ready_to_upload"


def clean_title(stem: str) -> str:
    """
    Cleans raw video filename into a clean, human-readable YouTube title.
    """
    title = stem
    title = re.sub(r"^(short_|long_|raw_)", "", title, flags=re.IGNORECASE)
    title = re.sub(r"(_final|_vertical|_subtitled|_episode)$", "", title, flags=re.IGNORECASE)
    title = re.sub(r"_\d{8}_\d{6}", "", title)
    title = re.sub(r"_\d{9,12}", "", title)
    title = title.replace("_", " ").strip()
    if not title:
        title = "Viral Short Highlight"
    if "#Shorts" not in title and "#shorts" not in title:
        title = f"{title} #Shorts"
    return title[:100]


def list_all_storage_videos() -> List[Dict[str, Any]]:
    """
    Scans output directories and indexes all rendered videos with companion metadata.
    """
    READY_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    items: List[Dict[str, Any]] = []
    seen_paths = set()

    search_dirs = [
        (READY_DIR, "ready_to_upload"),
        (OUTPUT_DIR, "output"),
        (OUTPUT_DIR / "exports", "output"),
        (WORKSPACE_DIR / "animation" / "episodes", "output"),
    ]

    for dir_path, loc_tag in search_dirs:
        if not dir_path.exists():
            continue

        for mp4 in sorted(dir_path.glob("*.mp4"), key=lambda p: p.stat().st_mtime, reverse=True):
            resolved = str(mp4.resolve())
            if resolved in seen_paths or mp4.name.startswith("temp_") or mp4.name.startswith("preview_"):
                continue
            seen_paths.add(resolved)

            stat = mp4.stat()
            if stat.st_size < 4096:
                continue
            size_mb = round(stat.st_size / (1024 * 1024), 2)

            meta_candidates = [
                mp4.with_suffix(".json"),
                mp4.parent / f"{mp4.stem}_metadata.json",
                mp4.parent / f"{re.sub(r'(_final|_vertical|_subtitled)$', '', mp4.stem)}_metadata.json",
            ]
            meta: Dict[str, Any] = {}
            for mc in meta_candidates:
                if mc.exists():
                    try:
                        with open(mc, "r", encoding="utf-8") as f:
                            meta = json.load(f)
                        if meta:
                            break
                    except Exception:
                        pass

            title = meta.get("title") or clean_title(mp4.stem)
            default_desc = f"{title}\n\nGenerated with ArtemisStudio.\n\n#Shorts #AI #Explainer"
            description = meta.get("description") or meta.get("caption") or default_desc
            tags = meta.get("tags") or ["Shorts", "Explainer", "Storytelling", "AI"]
            if isinstance(tags, str):
                tags = [t.strip("# ") for t in tags.split() if t.strip()]

            thumb_cands = [mp4.with_suffix(".jpg"), mp4.parent / f"{mp4.stem}_thumbnail.jpg"]
            thumb_url = next((f"/api/media/{quote(tc.name)}" for tc in thumb_cands if tc.exists()), None)

            from src.asset_retention import DEFAULT_RETENTION_HOURS
            import time as _time
            age_hours = max(0.0, (_time.time() - stat.st_mtime) / 3600.0)
            hours_left = max(0.0, round(DEFAULT_RETENTION_HOURS - age_hours, 1))
            expires_at = datetime.fromtimestamp(stat.st_mtime + DEFAULT_RETENTION_HOURS * 3600).isoformat()

            items.append({
                "id": mp4.stem,
                "filename": mp4.name,
                "path": str(mp4),
                "size_mb": size_mb,
                "title": title,
                "description": description,
                "tags": tags,
                "thumbnail_url": thumb_url,
                "video_url": f"/api/media/{quote(mp4.name)}",
                "location": loc_tag,
                "status": "ready",
                "modified_at": datetime.fromtimestamp(stat.st_mtime).isoformat(),
                "expires_at": expires_at,
                "hours_remaining": hours_left,
            })

    return items


def delete_storage_video(path_or_filename: str) -> bool:
    """Safely deletes a rendered MP4 and companion metadata/thumbnail inside OUTPUT_DIR or WORKSPACE_DIR."""
    raw = (path_or_filename or "").strip()
    if not raw:
        return False

    allowed_roots = [OUTPUT_DIR.resolve(), WORKSPACE_DIR.resolve()]
    candidates: List[Path] = []
    cand_direct = Path(raw)
    if cand_direct.exists():
        candidates.append(cand_direct)
    name_only = Path(raw).name
    for d in (READY_DIR, OUTPUT_DIR, OUTPUT_DIR / "exports", WORKSPACE_DIR / "animation" / "episodes"):
        candidates.append(d / name_only)

    deleted = False
    for c in candidates:
        try:
            rc = c.resolve()
            if not any(rc == root or root in rc.parents for root in allowed_roots):
                continue
            if rc.exists() and rc.is_file():
                stem = rc.stem
                parent = rc.parent
                rc.unlink(missing_ok=True)
                for sidecar in [
                    parent / f"{stem}.json",
                    parent / f"{stem}_metadata.json",
                    parent / f"{stem}.jpg",
                    parent / f"{stem}_thumbnail.jpg",
                ]:
                    sidecar.unlink(missing_ok=True)
                deleted = True
                break
        except Exception:
            continue
    return deleted
