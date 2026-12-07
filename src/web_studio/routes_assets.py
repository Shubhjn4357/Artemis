"""
Asset Catalog and Google Drive Resource Router.
Provides indexing, filtering, search, and pipeline wiring for external video editing assets.
"""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from src.config import ASSETS_DIR, WORKSPACE_DIR

logger = logging.getLogger("assets_router")
assets_router = APIRouter(prefix="/api/assets", tags=["assets"])

CATALOG_FILE = ASSETS_DIR / "external_assets.json"


class AssetApplyRequest(BaseModel):
    asset_id: str
    target_project_id: Optional[str] = None
    role: Optional[str] = "broll"  # "broll", "sfx", "lut", "overlay", "font"


def _load_catalog() -> List[Dict[str, Any]]:
    """Loads external assets catalog from JSON store with robust fallback."""
    if not CATALOG_FILE.exists():
        return []
    try:
        with open(CATALOG_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data.get("assets", [])
    except Exception as exc:
        logger.error(f"Failed to load asset catalog: {exc}")
        return []


@assets_router.get("/catalog")
async def get_asset_catalog(
    category: Optional[str] = Query(None, description="Filter by category"),
    asset_type: Optional[str] = Query(None, description="Filter by type (sfx, raw_clip, transition, mogrt, overlay, lut, plugin)"),
    search: Optional[str] = Query(None, description="Search query"),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """
    Returns indexed assets from the Google Drive repository with search and categorization.
    """
    all_assets = _load_catalog()

    filtered = all_assets
    if category and category.lower() != "all":
        cat_lower = category.lower()
        filtered = [a for a in filtered if a.get("category", "").lower() == cat_lower]

    if asset_type and asset_type.lower() != "all":
        type_lower = asset_type.lower()
        filtered = [a for a in filtered if a.get("type", "").lower() == type_lower]

    if search:
        s_clean = search.lower().strip()
        filtered = [
            a for a in filtered
            if s_clean in a.get("title", "").lower()
            or s_clean in a.get("id", "").lower()
            or s_clean in a.get("category", "").lower()
            or s_clean in a.get("type", "").lower()
        ]

    total = len(filtered)
    paged = filtered[offset : offset + limit]

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "assets": paged,
    }


@assets_router.get("/categories")
async def get_asset_categories():
    """
    Returns catalog categories, types, and count statistics for the Studio UI.
    """
    all_assets = _load_catalog()

    categories: Dict[str, int] = {}
    types: Dict[str, int] = {}

    for a in all_assets:
        cat = a.get("category", "Editing Assets")
        t = a.get("type", "pack")
        categories[cat] = categories.get(cat, 0) + 1
        types[t] = types.get(t, 0) + 1

    return {
        "total_assets": len(all_assets),
        "categories": [{"name": k, "count": v} for k, v in sorted(categories.items())],
        "types": [{"name": k, "count": v} for k, v in sorted(types.items())],
    }


@assets_router.get("/{asset_id}")
async def get_asset_details(asset_id: str):
    """
    Retrieves metadata and direct Google Drive download link for a single asset.
    """
    all_assets = _load_catalog()
    for a in all_assets:
        if a.get("id") == asset_id:
            return a

    raise HTTPException(status_code=404, detail=f"Asset '{asset_id}' not found in catalog")


@assets_router.post("/apply")
async def apply_asset_to_project(req: AssetApplyRequest):
    """
    Wires selected Drive asset into project timeline or active production pipeline.
    """
    all_assets = _load_catalog()
    asset = next((a for a in all_assets if a.get("id") == req.asset_id), None)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")

    target_dir = WORKSPACE_DIR / "applied_assets"
    target_dir.mkdir(parents=True, exist_ok=True)

    # Record applied asset mapping
    applied_record = {
        "asset_id": asset["id"],
        "title": asset["title"],
        "type": asset["type"],
        "drive_url": asset["drive_url"],
        "role": req.role,
        "project_id": req.target_project_id,
        "status": "linked_to_pipeline",
        "action": f"Configured {asset['title']} for {req.role} in pipeline",
    }

    record_file = target_dir / "active_pipeline_assets.json"
    existing = []
    if record_file.exists():
        try:
            with open(record_file, "r", encoding="utf-8") as f:
                existing = json.load(f)
        except Exception:
            existing = []

    existing.insert(0, applied_record)
    with open(record_file, "w", encoding="utf-8") as f:
        json.dump(existing[:50], f, indent=2)

    return {
        "success": True,
        "message": f"Successfully wired '{asset['title']}' to {req.role}",
        "asset": applied_record,
    }
