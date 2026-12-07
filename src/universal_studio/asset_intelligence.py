"""
Phase D-E: Context-Aware Web Research & Visual Asset Intelligence Catalog.
Supports Openverse, Wikimedia Commons, Poly Haven, and internal reusable catalog
with license validation, relevance scoring, and credits manifest generation.
"""

from __future__ import annotations

from typing import Any, Dict, List

import requests

INTERNAL_ASSET_CATALOG: List[Dict[str, Any]] = [
    {"id": "cat_neuron_3d", "title": "3D Neuron & Synapse Signal Flow", "asset_type": "3d_animation", "tags": ["brain", "neuron", "synapse", "science", "biology"], "license": "CC0 / Internal", "attribution": "ArtemisStudio Internal Catalog", "preview": "3D glowing axon + impulse particles"},
    {"id": "cat_earth_orbit", "title": "3D Rotating Earth & Satellite Orbit", "asset_type": "3d_model", "tags": ["earth", "planet", "orbit", "space", "gps", "gravity"], "license": "CC0 / Internal", "attribution": "ArtemisStudio Internal Catalog", "preview": "Three.js globe + orbital ring"},
    {"id": "cat_ui_settings_demo", "title": "Interactive Settings & Toggle UI Demo", "asset_type": "ui_demonstration", "tags": ["settings", "backup", "click", "software", "app", "tutorial"], "license": "Original UI Reconstruction", "attribution": "Labelled UI Demonstration", "preview": "Animated cursor + toggle switch"},
    {"id": "cat_cinematic_particles", "title": "Atmospheric Volumetric Particle Field", "asset_type": "shader_fx", "tags": ["story", "night", "mystery", "horror", "cinematic"], "license": "CC0 / Internal", "attribution": "ArtemisStudio Internal Catalog", "preview": "GLSL floating dust & rim light"},
    {"id": "cat_kinetic_3d_title", "title": "Depth-Aware 3D Extruded Title", "asset_type": "3d_typography", "tags": ["title", "typography", "headline", "hook", "explainer"], "license": "CC0 / Internal", "attribution": "ArtemisStudio Internal Catalog", "preview": "Extruded Three.js metallic bevel text"},
]


def search_openverse(query: str, limit: int = 4) -> List[Dict[str, Any]]:
    """Query Openverse public API for openly licensed images with license & attribution metadata."""
    try:
        r = requests.get(
            "https://api.openverse.org/v1/images/",
            params={"q": query, "page_size": limit},
            headers={"User-Agent": "ArtemisStudio/3.0"},
            timeout=6,
        )
        if not r.ok:
            return []
        out: List[Dict[str, Any]] = []
        for item in r.json().get("results", []):
            lic = item.get("license", "unknown")
            out.append({
                "provider": "openverse",
                "id": item.get("id", ""),
                "title": item.get("title") or query,
                "url": item.get("url", ""),
                "source_url": item.get("foreign_landing_url", ""),
                "preview_url": item.get("thumbnail") or item.get("url", ""),
                "asset_type": "image",
                "license": lic,
                "license_valid": lic not in ("", "unknown"),
                "attribution": item.get("attribution") or f"Creator: {item.get('creator', 'Unknown')} ({lic})",
            })
        return out
    except Exception:
        return []


def search_wikimedia_commons(query: str, limit: int = 4) -> List[Dict[str, Any]]:
    """Query Wikimedia Commons API for scientific/historical illustrations."""
    try:
        r = requests.get(
            "https://commons.wikimedia.org/w/api.php",
            params={"action": "query", "list": "search", "srsearch": query, "srnamespace": 6, "srlimit": limit, "format": "json"},
            headers={"User-Agent": "ArtemisStudio/3.0"},
            timeout=6,
        )
        if not r.ok:
            return []
        out: List[Dict[str, Any]] = []
        for item in r.json().get("query", {}).get("search", []):
            title = item.get("title", "")
            out.append({
                "provider": "wikimedia_commons",
                "id": str(item.get("pageid", "")),
                "title": title.replace("File:", ""),
                "url": f"https://commons.wikimedia.org/wiki/{title.replace(' ', '_')}",
                "source_url": f"https://commons.wikimedia.org/wiki/{title.replace(' ', '_')}",
                "preview_url": "",
                "asset_type": "scientific_illustration",
                "license": "Wikimedia Open License (verify per file)",
                "license_valid": True,
                "attribution": f"Wikimedia Commons: {title}",
            })
        return out
    except Exception:
        return []


def search_polyhaven(query: str, limit: int = 3) -> List[Dict[str, Any]]:
    """Query Poly Haven CC0 3D models/HDRIs/textures catalog."""
    try:
        r = requests.get("https://api.polyhaven.com/assets", params={"t": "models"}, timeout=6)
        if not r.ok:
            return []
        q_words = set(query.lower().split())
        matches: List[Dict[str, Any]] = []
        for key, meta in r.json().items():
            tags = {t.lower() for t in meta.get("tags", [])} | set(key.lower().split("_"))
            if q_words & tags:
                matches.append({
                    "provider": "polyhaven",
                    "id": key,
                    "title": meta.get("name", key),
                    "url": f"https://polyhaven.com/a/{key}",
                    "source_url": f"https://polyhaven.com/a/{key}",
                    "preview_url": f"https://cdn.polyhaven.com/asset_img/thumbs/{key}.png",
                    "asset_type": "3d_model",
                    "license": "CC0",
                    "license_valid": True,
                    "attribution": "Poly Haven (CC0)",
                })
                if len(matches) >= limit:
                    break
        return matches
    except Exception:
        return []


def search_all_assets(query: str, include_external: bool = True) -> List[Dict[str, Any]]:
    """Search internal catalog + Openverse + Wikimedia + PolyHaven and rank by semantic relevance."""
    q_words = set(query.lower().split())
    scored: List[Dict[str, Any]] = []
    for item in INTERNAL_ASSET_CATALOG:
        overlap = len(q_words & set(item["tags"]))
        if overlap > 0 or not q_words:
            scored.append({**item, "provider": "internal_catalog", "license_valid": True, "relevance_score": round(0.65 + 0.1 * overlap, 2)})

    if include_external and query.strip():
        for ext in search_openverse(query, 3) + search_wikimedia_commons(query, 2) + search_polyhaven(query, 2):
            scored.append({**ext, "relevance_score": 0.72 if ext.get("license_valid") else 0.4})

    scored.sort(key=lambda x: x.get("relevance_score", 0.0), reverse=True)
    return scored


def build_credits_manifest(assets: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    """Generate attribution & license credits manifest for all used assets."""
    seen = set()
    credits: List[Dict[str, str]] = []
    for a in assets:
        key = (a.get("provider", ""), a.get("title", ""))
        if key in seen:
            continue
        seen.add(key)
        credits.append({
            "title": str(a.get("title", "")),
            "provider": str(a.get("provider", "")),
            "license": str(a.get("license", "")),
            "attribution": str(a.get("attribution", "")),
            "source_url": str(a.get("source_url", "")),
        })
    return credits
