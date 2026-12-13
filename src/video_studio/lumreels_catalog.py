"""LumReels 163-style template catalog loader & English guidance lookup."""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

TEMPLATES_DIR = Path(__file__).resolve().parent / "lumreels_templates"
CATALOG_FILE = TEMPLATES_DIR / "catalog.json"
GUIDANCE_EN_DIR = TEMPLATES_DIR / "guidance-en"
THUMBS_DIR = Path(__file__).resolve().parents[2] / "web" / "public" / "lumreels-thumbs"


def _parse_english_meta(template_id: str) -> Dict[str, str]:
    md_path = GUIDANCE_EN_DIR / f"{template_id}.md"
    if not md_path.exists():
        return {}
    try:
        text = md_path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return {}
    meta: Dict[str, str] = {}
    fm_match = re.match(r"^---\s*\n(.*?)\n---", text, re.DOTALL)
    if fm_match:
        for line in fm_match.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                key = k.strip().lower()
                val = v.strip()
                if len(val) >= 2 and val[0] == val[-1] and val[0] in {'"', "'"}:
                    val = val[1:-1]
                if key in {"title", "genre", "category"} and val:
                    meta[key] = val
    one_line = re.search(r"##\s*1\.\s*One line\s*\n+(.+?)(?:\n\n|\n##|$)", text, re.DOTALL | re.IGNORECASE)
    if one_line:
        meta["blurb"] = " ".join(one_line.group(1).split())[:260]
    return meta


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
        en_meta = _parse_english_meta(tid)
        en_title = en_meta.get("title") or f"Style #{tid}"
        items.append({
            **entry,
            "id": tid,
            "name": en_title,
            "name_en": en_title,
            "genre": en_meta.get("genre") or str(entry.get("category") or "explainer"),
            "blurb": en_meta.get("blurb") or "",
            "category": en_meta.get("category") or entry.get("category") or "faceless",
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
            hay = f"{item.get('id')} {item.get('name_en')} {item.get('blurb')} {item.get('genre')} {' '.join(item.get('technique') or [])}".lower()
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
