"""LumReels 163-style template catalog loader & guidance lookup."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

TEMPLATES_DIR = Path(__file__).resolve().parent / "lumreels_templates"
CATALOG_FILE = TEMPLATES_DIR / "catalog.json"
GUIDANCE_EN_DIR = TEMPLATES_DIR / "guidance-en"
THUMBS_DIR = Path(__file__).resolve().parents[2] / "web" / "public" / "lumreels-thumbs"


def _extract_english_title(template_id: str, fallback: str) -> str:
    md_path = GUIDANCE_EN_DIR / f"{template_id}.md"
    if not md_path.exists():
        return fallback
    try:
        for line in md_path.read_text(encoding="utf-8", errors="ignore").splitlines():
            stripped = line.strip()
            if stripped.startswith("# "):
                return stripped[2:].strip() or fallback
    except OSError:
        pass
    return fallback


@lru_cache(maxsize=1)
def load_lumreels_catalog() -> List[Dict[str, Any]]:
    if not CATALOG_FILE.exists():
        return []
    try:
        raw = json.loads(CATALOG_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    items: List[Dict[str, Any]] = []
    for entry in raw:
        if not isinstance(entry, dict):
            continue
        tid = str(entry.get("id") or "").strip()
        if not tid:
            continue
        thumb_exists = (THUMBS_DIR / f"{tid}.webp").exists()
        en_name = _extract_english_title(tid, str(entry.get("name") or tid))
        items.append({
            **entry,
            "id": tid,
            "name_en": en_name,
            "thumb_url": f"/lumreels-thumbs/{tid}.webp" if thumb_exists else None,
        })
    return items


def list_lumreels_templates(q: str = "", category: str = "") -> List[Dict[str, Any]]:
    items = load_lumreels_catalog()
    q_l = q.strip().lower()
    cat_l = category.strip().lower()
    out: List[Dict[str, Any]] = []
    for item in items:
        if cat_l and cat_l != "all" and str(item.get("category") or "").lower() != cat_l:
            continue
        if q_l:
            hay = f"{item.get('id')} {item.get('name_en')} {item.get('name')} {item.get('blurb')} {item.get('genre')} {' '.join(item.get('technique') or [])}".lower()
            if q_l not in hay:
                continue
        out.append(item)
    return out


def get_lumreels_guidance(template_id: str) -> Optional[str]:
    tid = str(template_id or "").strip()
    md_path = GUIDANCE_EN_DIR / f"{tid}.md"
    if md_path.exists():
        return md_path.read_text(encoding="utf-8", errors="ignore")
    return None
