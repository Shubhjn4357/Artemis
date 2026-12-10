"""99-Style Lemo-Opuscar Registry, Mode Presets, and Custom Style Persistence."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import WORKSPACE_DIR

CATALOG_PATH = Path(__file__).parent / "styles_catalog.json"
CUSTOM_STYLES_FILE = WORKSPACE_DIR / "opuscar_custom_styles.json"

OPUSCAR_MODES: Dict[str, Dict[str, Any]] = {
    "auto": {
        "id": "auto",
        "label": "Auto Adaptive (RAEA 2D/3D + Magi-2 Hyper-Render)",
        "primary_engine": "sand-ai/MAGI-2-preview",
        "code_engine": "shinyobjectz/raea",
        "fps": 24,
        "dimension": "2d_3d_hybrid",
        "camera_grammar": ["push", "pull", "pan", "orbit", "scale_reveal"],
        "motion_quality": "ones_24fps_eased",
        "audio_lufs": -14.0,
    },
    "code_2d": {
        "id": "code_2d",
        "label": "Code 2D Motion (No Diffusion Model)",
        "primary_engine": "shinyobjectz/raea",
        "code_engine": "opuscar_canvas_2d",
        "fps": 24,
        "dimension": "2d_vector_shader",
        "camera_grammar": ["pan", "zoom", "parallax", "frame_within_frame"],
        "motion_quality": "ones_24fps_stroke_draw",
        "audio_lufs": -14.0,
    },
    "code_3d": {
        "id": "code_3d",
        "label": "Code 3D & Miniature (Bevy / Three.js)",
        "primary_engine": "shinyobjectz/raea",
        "code_engine": "threejs_webgl",
        "fps": 30,
        "dimension": "3d_miniature_pbr",
        "camera_grammar": ["dolly", "orbit", "tilt_shift", "crane", "oblique_reveal"],
        "motion_quality": "spring_keyframed_3d",
        "audio_lufs": -14.0,
    },
    "hybrid_2d_3d": {
        "id": "hybrid_2d_3d",
        "label": "1:1 AnimRef Hybrid 2D/3D + Sound",
        "primary_engine": "sand-ai/MAGI-2-preview",
        "code_engine": "shinyobjectz/raea",
        "fps": 24,
        "dimension": "2d_3d_hybrid",
        "camera_grammar": ["snap_pan", "dolly_orbit", "punch_in", "whip_pan"],
        "motion_quality": "anticipation_action_followthrough",
        "audio_lufs": -14.0,
    },
    "hyper_render_magi2": {
        "id": "hyper_render_magi2",
        "label": "Hyper Render (Magi-2 T2V/I2V + Native Audio)",
        "primary_engine": "sand-ai/MAGI-2-preview",
        "code_engine": "ffmpeg_post",
        "fps": 24,
        "dimension": "cinematic_hyper_render",
        "camera_grammar": ["slow_push", "tracking_shot", "rack_focus", "handheld_micro"],
        "motion_quality": "continuous_physical_sim",
        "audio_lufs": -14.0,
    },
    "edit_documentary": {
        "id": "edit_documentary",
        "label": "Edit & Documentary (Archival + Split-Screen)",
        "primary_engine": "ffmpeg_montage",
        "code_engine": "opuscar_canvas_2d",
        "fps": 30,
        "dimension": "editorial_montage",
        "camera_grammar": ["ken_burns", "match_cut", "split_screen", "archival_loupe"],
        "motion_quality": "beat_locked_montage",
        "audio_lufs": -14.0,
    },
    "custom_style": {
        "id": "custom_style",
        "label": "Custom User Mode (Full Overrides)",
        "primary_engine": "sand-ai/MAGI-2-preview",
        "code_engine": "shinyobjectz/raea",
        "fps": 24,
        "dimension": "custom",
        "camera_grammar": ["push", "pan", "orbit", "zoom"],
        "motion_quality": "custom_eased",
        "audio_lufs": -14.0,
    },
}


def _load_catalog() -> List[Dict[str, Any]]:
    if not CATALOG_PATH.exists():
        return []
    return json.loads(CATALOG_PATH.read_text(encoding="utf-8"))


def _load_custom_styles() -> List[Dict[str, Any]]:
    if not CUSTOM_STYLES_FILE.exists():
        return []
    try:
        data = json.loads(CUSTOM_STYLES_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def list_styles(
    category: Optional[str] = None,
    query: Optional[str] = None,
    include_custom: bool = True,
) -> List[Dict[str, Any]]:
    """Lists all 99 Lemo-Opuscar styles plus saved user custom styles."""
    items = _load_custom_styles() + _load_catalog() if include_custom else _load_catalog()
    if category:
        cat_low = category.strip().lower()
        items = [
            s for s in items
            if cat_low in str(s.get("category_en", "")).lower()
            or cat_low in str(s.get("category_cn", "")).lower()
        ]
    if query:
        q = query.strip().lower()
        items = [
            s for s in items
            if q in str(s.get("slug", "")).lower()
            or q in str(s.get("en", "")).lower()
            or q in str(s.get("cn", "")).lower()
            or q in " ".join(s.get("uses") or []).lower()
            or q in str(s.get("essence", "")).lower()
        ]
    return items


def list_categories() -> List[Dict[str, Any]]:
    """Returns all style categories with counts."""
    counts: Dict[str, Dict[str, Any]] = {}
    for s in _load_catalog():
        ce = s.get("category_en") or "Other"
        cc = s.get("category_cn") or ce
        if ce not in counts:
            counts[ce] = {"category_en": ce, "category_cn": cc, "count": 0}
        counts[ce]["count"] += 1
    return list(counts.values())


def get_style(slug: str) -> Optional[Dict[str, Any]]:
    """Looks up a style by exact slug (checking custom styles first)."""
    target = (slug or "").strip().lower()
    for s in list_styles(include_custom=True):
        if str(s.get("slug", "")).lower() == target:
            return s
    return None


def resolve_style(query: str) -> Dict[str, Any]:
    """Resolves a style by slug, English/Chinese name, or keyword fallback."""
    q = (query or "").strip().lower()
    all_styles = list_styles(include_custom=True)
    for s in all_styles:
        if s.get("slug", "").lower() == q or s.get("en", "").lower() == q or s.get("cn", "") == query:
            return s
    matches = list_styles(query=query, include_custom=True)
    if matches:
        return matches[0]
    return all_styles[0] if all_styles else {"slug": "swiss-motion", "en": "Swiss Motion Graphics", "palette": ["#0F172A", "#F8FAFC", "#38BDF8"]}


def resolve_mode(mode_id: Optional[str]) -> Dict[str, Any]:
    """Resolves a rendering/customization mode preset."""
    key = (mode_id or "auto").strip().lower()
    aliases = {
        "2d": "code_2d",
        "3d": "code_3d",
        "raea": "code_3d",
        "magi2": "hyper_render_magi2",
        "magi-2": "hyper_render_magi2",
        "hyper": "hyper_render_magi2",
        "hybrid": "hybrid_2d_3d",
        "doc": "edit_documentary",
        "documentary": "edit_documentary",
        "custom": "custom_style",
    }
    resolved_key = aliases.get(key, key)
    return OPUSCAR_MODES.get(resolved_key, OPUSCAR_MODES["auto"])


def recommend_opuscar_styles(topic: str, limit: int = 3) -> List[Dict[str, Any]]:
    """Recommends top fitting Lemo-Opuscar styles for any user topic."""
    low = (topic or "").lower()
    keyword_map = [
        (("blueprint", "hardware", "engine", "machine", "circuit", "code", "ai", "tech"), ["blueprint", "teardown", "dark-keynote", "hologram-hud"]),
        (("map", "history", "war", "empire", "city", "travel", "route"), ["map-explainer", "transit-map", "visual-investigation", "ukiyoe"]),
        (("data", "chart", "finance", "stock", "economy", "percent"), ["dataviz", "swiss-motion", "spreadsheet", "data-physical"]),
        (("cartoon", "comedy", "story", "funny", "character"), ["comic-history", "rubber-hose", "midcentury-toon", "crayon-book"]),
        (("3d", "product", "glass", "toy", "miniature", "lego"), ["glass-product", "brick-toy", "lowpoly-island", "tilt-shift"]),
        (("science", "physics", "biology", "cell", "space", "atom"), ["colored-pencil", "microscope", "oscilloscope-math", "flat-space-explainer"]),
    ]
    picked_slugs: List[str] = []
    for kws, slugs in keyword_map:
        if any(k in low for k in kws):
            picked_slugs.extend(slugs)
    if not picked_slugs:
        picked_slugs = ["swiss-motion", "blueprint", "iso-infographic", "dark-keynote"]
    out: List[Dict[str, Any]] = []
    seen = set()
    for slug in picked_slugs:
        if slug in seen:
            continue
        st = get_style(slug)
        if st:
            out.append(st)
            seen.add(slug)
        if len(out) >= limit:
            break
    return out


def save_custom_style(
    base_slug: str,
    custom_slug: str,
    overrides: Dict[str, Any],
) -> Dict[str, Any]:
    """Saves a customized style derivative (MY-STYLES.md workflow) to workspace."""
    base = resolve_style(base_slug)
    merged = {
        **base,
        **overrides,
        "slug": custom_slug.strip().lower().replace(" ", "-"),
        "base_style": base.get("slug"),
        "is_custom": True,
    }
    existing = [s for s in _load_custom_styles() if s.get("slug") != merged["slug"]]
    existing.insert(0, merged)
    CUSTOM_STYLES_FILE.parent.mkdir(parents=True, exist_ok=True)
    CUSTOM_STYLES_FILE.write_text(json.dumps(existing, ensure_ascii=False, indent=2), encoding="utf-8")
    return merged
