"""Full-Atlas Catalog, Similarity Scoring, and C++20 Source Extraction Queries."""

from __future__ import annotations

import shutil
import tempfile
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import WORKSPACE_DIR
from src.cpp_3d_styles.catalog import (
    STILLS_DIR,
    _format_summary,
    _open_db,
    _read_recipe_by_number,
    extract_cpp_style,
    get_cpp_facets,
    get_cpp_style,
)

SPRITE_COLS = 21
SPRITE_ROWS = 30
SPRITE_TILE_W = 128
SPRITE_TILE_H = 72


def get_cpp_sprite_sheet_path() -> Path:
    """Build (once) and return the cached 21x30 WebP sprite sheet of all 630 C++ 3D style stills."""
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    sheet_path = WORKSPACE_DIR / "cpp3d_sprite_sheet_v1.webp"
    if sheet_path.is_file() and sheet_path.stat().st_size > 10_000:
        return sheet_path

    from PIL import Image

    sheet_w = SPRITE_COLS * SPRITE_TILE_W
    sheet_h = SPRITE_ROWS * SPRITE_TILE_H
    canvas = Image.new("RGB", (sheet_w, sheet_h), (13, 14, 12))
    for num in range(1, SPRITE_COLS * SPRITE_ROWS + 1):
        still = STILLS_DIR / f"{num}.webp"
        if not still.is_file():
            continue
        idx = num - 1
        col = idx % SPRITE_COLS
        row = idx // SPRITE_COLS
        try:
            with Image.open(still) as im:
                tile = im.convert("RGB").resize((SPRITE_TILE_W, SPRITE_TILE_H), Image.Resampling.LANCZOS)
                canvas.paste(tile, (col * SPRITE_TILE_W, row * SPRITE_TILE_H))
        except OSError:
            continue

    tmp_path = sheet_path.with_suffix(".tmp.webp")
    canvas.save(tmp_path, format="WEBP", quality=75, method=4)
    tmp_path.replace(sheet_path)
    return sheet_path


@lru_cache(maxsize=1)
def get_cpp_atlas_catalog() -> Dict[str, Any]:
    """Return compact metadata for all 630 styles plus facets for the interactive spatial atlas."""
    with _open_db() as conn:
        rows = conn.execute(
            "SELECT l.n, l.classic, COALESCE(f.restrained, 0) AS simple "
            "FROM look l LEFT JOIN focus f ON f.n = l.n ORDER BY l.n ASC"
        ).fetchall()
        focus_map = {
            int(r["n"]): {
                "classic": str(r["classic"] or ""),
                "simple": bool(r["simple"]),
            }
            for r in rows
        }

    items: List[Dict[str, Any]] = []
    for num in sorted(focus_map.keys()):
        recipe = _read_recipe_by_number(num)
        if not recipe:
            continue
        summary = _format_summary(recipe)
        meta = focus_map[num]
        summary["simple"] = summary["simple"] or meta["simple"]
        summary["classic"] = meta["classic"]
        items.append(summary)

    return {
        "total": len(items),
        "facets": get_cpp_facets(),
        "sprite": {
            "url": "/api/cpp-styles/sprite-sheet",
            "cols": SPRITE_COLS,
            "rows": SPRITE_ROWS,
            "tile_w": SPRITE_TILE_W,
            "tile_h": SPRITE_TILE_H,
        },
        "items": items,
    }


def _similarity_score(target: Dict[str, Any], candidate: Dict[str, Any]) -> float:
    """Compute facet + tag overlap score between two styles for 'More like this'."""
    score = 0.0
    weights = (
        ("collection", 3.0),
        ("family", 2.5),
        ("mood", 2.5),
        ("camera", 2.0),
        ("light", 2.0),
        ("movement", 1.5),
        ("colour", 2.0),
        ("scale", 1.5),
    )
    for field, weight in weights:
        a = str(target.get(field) or "").lower()
        b = str(candidate.get(field) or "").lower()
        if a and a == b:
            score += weight
    tags_a = {str(t).lower() for t in (target.get("tags") or [])}
    tags_b = {str(t).lower() for t in (candidate.get("tags") or [])}
    if tags_a and tags_b:
        score += 1.2 * len(tags_a & tags_b)
    return score


def find_similar_cpp_styles(key: Any, *, limit: int = 24) -> List[Dict[str, Any]]:
    """Return nearest neighbor C++ 3D styles sorted by facet and tag similarity."""
    target = get_cpp_style(key)
    if not target:
        return []
    target_num = int(target["number"])
    atlas = get_cpp_atlas_catalog()
    scored: List[tuple[float, int, Dict[str, Any]]] = []
    for cand in atlas["items"]:
        cnum = int(cand["number"])
        if cnum == target_num:
            continue
        scored.append((_similarity_score(target, cand), cnum, cand))
    scored.sort(key=lambda row: (-row[0], row[1]))
    return [row[2] for row in scored[: max(1, min(limit, 100))]]


def get_cpp_style_source(key: Any, *, new_subject: bool = False) -> Optional[Dict[str, Any]]:
    """Extract editable C++20 source files for inspection in the Screening modal."""
    item = get_cpp_style(key)
    if not item:
        return None
    tmp_root = Path(tempfile.mkdtemp(prefix=f"cpp3d_src_{item['number']}_"))
    try:
        out_dir = extract_cpp_style(item["number"], tmp_root / "study", new_subject=new_subject)
        files: List[Dict[str, Any]] = []
        allowed_ext = {".cpp", ".cc", ".hpp", ".h", ".md", ".txt", ".json"}
        for p in sorted(out_dir.rglob("*")):
            if not p.is_file() or p.suffix.lower() not in allowed_ext:
                continue
            rel = p.relative_to(out_dir).as_posix()
            text = p.read_text(encoding="utf-8", errors="replace")
            if len(text) > 80_000:
                text = text[:80_000] + "\n// ... truncated for preview ...\n"
            files.append({
                "path": rel,
                "language": "cpp" if p.suffix.lower() in {".cpp", ".cc", ".hpp", ".h"} else "text",
                "lines": text.count("\n") + 1,
                "content": text,
            })
        return {
            "style_id": item["style_id"],
            "number": item["number"],
            "name": item["name"],
            "new_subject": new_subject,
            "files": files,
        }
    finally:
        shutil.rmtree(tmp_root, ignore_errors=True)
