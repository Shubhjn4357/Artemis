"""Read-only catalog, faceted search, recommendation, and source extraction for the 630 C++ 3D Styles."""

from __future__ import annotations

import importlib.util
import json
import re
import sqlite3
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

CPP_STYLES_ROOT = Path(__file__).resolve().parent
LIBRARY_DIR = CPP_STYLES_ROOT / "library"
INDEX_DB = LIBRARY_DIR / "index.sqlite"
RECIPES_DIR = LIBRARY_DIR / "recipes"
STILLS_DIR = LIBRARY_DIR / "stills"
PREVIEWS_DIR = LIBRARY_DIR / "previews"
SCRIPTS_PATH = CPP_STYLES_ROOT / "scripts" / "styles.py"

LEGACY_STYLE_QUERY_MAP: Dict[str, str] = {
    "paper_billions_comedy": "paper cutout playful bright graphic",
    "geoglobe_history_map": "topographic map globe parchment architecture",
    "history_chapter_doc": "sepia lantern documentary chiaroscuro architecture",
    "cinematic_documentary": "cinematic night reflections moody atmosphere",
    "realistic_3d_animation": "wet enamel brass studio reflections",
    "stylized_3d_cartoon": "playful clay diorama bright",
    "2d_explainer": "isometric graphic clean minimal lines",
    "viral_story_shorts": "kinetic neon contrast street",
    "swiss_grid": "bauhaus geometric precision typography",
    "neon_cyberpunk": "rain soaked neon reflections night",
    "paper_collage": "cut paper shadow theatre",
    "minimal_monochrome": "monochrome ink minimalism",
    "data_journalism": "architectural linework grid clean",
    "isometric_tech": "isometric pixel art cutaway world",
    "retro_pc98": "pixel dither CRT retro terminal",
    "golden_luxury": "brushed brass gold studio caustic",
    "risograph_comic": "risograph print halftone ink",
    "medical_atlas": "transmitted glass anatomical light",
    "liquid_gradient": "fluid refraction caustic flow",
    "kurzgesagt_cosmic": "cosmic emissive orbit glow",
    "vox_motion_essay": "editorial paper diagram minimal",
    "oversimplified_satire": "flat bright playful miniature",
    "chalkboard_stick": "chalk architectural sketch dark",
    "manga_action_ink": "sumi ink brushwork contrast",
    "clay_stopmotion": "clay stop motion tactile",
    "synthwave_arcade": "neon horizon grid sunset",
    "watercolor_storybook": "watercolor wash gentle daylight",
    "anime_sakuga_2d": "painterly sky anime cloud light",
    "hybrid_2d_3d_story": "wet streets at night cinematic reflections",
}


@lru_cache(maxsize=1)
def _load_styles_module():
    spec = importlib.util.spec_from_file_location("cpp3d_styles_cli", str(SCRIPTS_PATH))
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Missing cpp-3d-styles script at {SCRIPTS_PATH}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _open_db() -> sqlite3.Connection:
    if not INDEX_DB.is_file():
        raise FileNotFoundError(f"Missing C++ 3D styles SQLite index: {INDEX_DB}")
    conn = sqlite3.connect(INDEX_DB.as_uri() + "?mode=ro&immutable=1", uri=True)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA query_only=ON")
    return conn


def _parse_style_number(key: Any) -> Optional[int]:
    if key is None:
        return None
    raw = str(key).strip()
    if not raw:
        return None
    m = re.fullmatch(r"(?:cpp[_-])?(\d{1,3})", raw, re.I)
    if m:
        return int(m.group(1))
    return None


@lru_cache(maxsize=640)
def _read_recipe_by_number(number: int) -> Optional[Dict[str, Any]]:
    path = RECIPES_DIR / f"{int(number)}.json"
    if not path.is_file():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def _format_summary(recipe: Dict[str, Any]) -> Dict[str, Any]:
    num = int(recipe["number"])
    r = recipe.get("recipe") or {}
    v = recipe.get("visual") or {}
    return {
        "number": num,
        "style_id": f"cpp_{num}",
        "code": recipe.get("id", ""),
        "name": recipe.get("style") or recipe.get("title") or f"Style #{num}",
        "title": recipe.get("title") or recipe.get("style") or f"Style #{num}",
        "action": recipe.get("action") or "",
        "description": recipe.get("description") or recipe.get("action") or "",
        "mechanism": recipe.get("mechanism") or "",
        "collection": recipe.get("collection") or r.get("family") or "",
        "family": r.get("family") or "",
        "mood": r.get("mood") or "",
        "scale": r.get("scale") or "",
        "camera": r.get("camera") or "",
        "light": r.get("light") or "",
        "movement": r.get("movement") or "",
        "colour": v.get("colour") or "",
        "palette": v.get("palette") or ["#111827", "#1f2937", "#38bdf8", "#f59e0b", "#f8fafc"],
        "tags": r.get("tags") or [],
        "still_url": f"/api/cpp-styles/{num}/still",
        "has_sample": (PREVIEWS_DIR / f"{num}.mp4").is_file(),
        "sample_url": f"/api/cpp-styles/{num}/sample" if (PREVIEWS_DIR / f"{num}.mp4").is_file() else None,
        "simple": bool(recipe.get("simple", False)),
    }


def get_cpp_style(key: Any) -> Optional[Dict[str, Any]]:
    """Return full recipe + summary metadata for a C++ 3D style number, cpp_<n>, code, or name."""
    num = _parse_style_number(key)
    if num is None and key:
        try:
            mod = _load_styles_module()
            with _open_db() as conn:
                num = mod.identify(conn, str(key).strip(), fail=False)
        except (sqlite3.Error, KeyError, ValueError, RuntimeError, OSError):
            num = None
    if num is None:
        return None
    recipe = _read_recipe_by_number(num)
    if not recipe:
        return None
    summary = _format_summary(recipe)
    return {**summary, "raw_recipe": recipe}


def get_cpp_still_path(key: Any) -> Optional[Path]:
    """Return path to the bundled WebP still preview for style key."""
    item = get_cpp_style(key)
    if not item:
        return None
    p = STILLS_DIR / f"{item['number']}.webp"
    return p if p.is_file() else None


def get_cpp_sample_path(key: Any) -> Optional[Path]:
    """Return path to a bundled 6s sample MP4 if present in the library."""
    item = get_cpp_style(key)
    if not item:
        return None
    p = PREVIEWS_DIR / f"{item['number']}.mp4"
    return p if p.is_file() else None


def get_cpp_facets() -> Dict[str, List[str]]:
    """Return sorted distinct facet values across all 630 C++ 3D styles."""
    fields = ("collection", "family", "mood", "scale", "camera", "light", "movement", "colour")
    out: Dict[str, List[str]] = {f: [] for f in fields}
    with _open_db() as conn:
        for field in fields:
            rows = conn.execute(
                f"SELECT DISTINCT {field} AS val FROM look WHERE {field} IS NOT NULL AND {field}<>'' ORDER BY {field}"
            ).fetchall()
            out[field] = [str(row["val"]) for row in rows if row["val"]]
    return out


def search_cpp_styles(
    query: str = "",
    *,
    collection: str = "",
    family: str = "",
    mood: str = "",
    scale: str = "",
    camera: str = "",
    light: str = "",
    movement: str = "",
    colour: str = "",
    simple: bool = False,
    limit: int = 24,
    offset: int = 0,
) -> Dict[str, Any]:
    """Search or browse the 630 C++ 3D styles using the SQLite atlas index."""
    filters = {
        "collection": collection.strip(),
        "family": family.strip(),
        "mood": mood.strip(),
        "scale": scale.strip(),
        "camera": camera.strip(),
        "light": light.strip(),
        "movement": movement.strip(),
        "colour": colour.strip(),
    }
    clean_query = (query or "").strip()
    mod = _load_styles_module()

    with _open_db() as conn:
        if clean_query:
            exact_num = _parse_style_number(clean_query)
            if exact_num is not None and _read_recipe_by_number(exact_num):
                ordered_nums = [exact_num]
            else:
                match = mod.identify(conn, clean_query, False)
                scores = mod.rank(conn, clean_query, match)
                ordered_nums = sorted((int(k) for k in scores.keys()), key=lambda num: (-scores[num], num))
        else:
            ordered_nums = [int(r["n"]) for r in conn.execute("SELECT n FROM look ORDER BY n ASC").fetchall()]

        where_parts: List[str] = []
        params: List[Any] = []
        for field, val in filters.items():
            if val:
                where_parts.append(f"lower({field})=lower(?)")
                params.append(val)
        if simple:
            where_parts.append("n IN (SELECT n FROM focus WHERE restrained=1)")

        if where_parts:
            sql = "SELECT n FROM look WHERE " + " AND ".join(where_parts)
            allowed = {int(r["n"]) for r in conn.execute(sql, tuple(params)).fetchall()}
            ordered_nums = [n for n in ordered_nums if n in allowed]

    total = len(ordered_nums)
    page_nums = ordered_nums[max(0, offset) : max(0, offset) + max(1, min(limit, 100))]
    items: List[Dict[str, Any]] = []
    for num in page_nums:
        recipe = _read_recipe_by_number(num)
        if recipe:
            items.append(_format_summary(recipe))
    return {"total": total, "offset": offset, "limit": limit, "items": items}


def recommend_cpp_style(prompt: str, genre: str = "", mood: str = "") -> Dict[str, Any]:
    """Recommend the highest-scoring C++ 3D style for a story prompt/genre."""
    combined = " ".join(part for part in (prompt, genre, mood) if part).strip()
    if combined:
        res = search_cpp_styles(combined, limit=1)
        if res["items"]:
            return res["items"][0]
    return get_cpp_style(503) or get_cpp_style(113) or search_cpp_styles(limit=1)["items"][0]


def resolve_cpp_style_id(style_id: Optional[str], prompt: str = "", genre: str = "") -> Dict[str, Any]:
    """Resolve explicit cpp_<id>, legacy template IDs, lumreels_<id>, or 'auto' to a C++ 3D style."""
    raw = str(style_id or "").strip()
    low = raw.lower()
    if low and low not in {"auto", "cpp_auto"}:
        direct = get_cpp_style(raw)
        if direct:
            return direct
        if low in LEGACY_STYLE_QUERY_MAP:
            res = search_cpp_styles(LEGACY_STYLE_QUERY_MAP[low], limit=1)
            if res["items"]:
                return res["items"][0]
        if low.startswith("lumreels_"):
            seed_num = (sum(ord(ch) for ch in low) % 630) + 1
            found = get_cpp_style(seed_num)
            if found:
                return found
    return recommend_cpp_style(prompt or raw, genre=genre)


def extract_cpp_style(key: Any, dest_dir: Path, new_subject: bool = False) -> Path:
    """Extract the editable C++20 source project for a style into dest_dir."""
    item = get_cpp_style(key)
    if not item:
        raise ValueError(f"Unknown C++ 3D style: {key}")
    mod = _load_styles_module()
    with _open_db() as conn:
        row = mod.record(conn, str(item["number"]))
        out = Path(mod.extract(conn, row, dest_dir, new_subject=new_subject))
    return out
