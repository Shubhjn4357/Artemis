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

from src.config import OUTPUT_DIR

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
            size_mb = round(stat.st_size / (1024 * 1024), 2)
            if size_mb < 0.5:
                continue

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
            default_desc = f"{title}\n\nSubscribe to @lifetale.official for more viral moments!\n\n#Shorts #Viral #Gaming"
            description = meta.get("description") or meta.get("caption") or default_desc
            tags = meta.get("tags") or ["Shorts", "Viral", "Gaming", "Trending", "GTA6"]
            if isinstance(tags, str):
                tags = [t.strip("# ") for t in tags.split() if t.strip()]

            thumb_cands = [mp4.with_suffix(".jpg"), mp4.parent / f"{mp4.stem}_thumbnail.jpg"]
            thumb_url = next((f"/api/media/{quote(tc.name)}" for tc in thumb_cands if tc.exists()), None)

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
            })

    return items
