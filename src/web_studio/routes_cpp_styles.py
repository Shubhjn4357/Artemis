"""FastAPI Router for C++20 3D Styles (630 Styles Atlas, Stills, Previews, Source, and Live Renders)."""

from __future__ import annotations

import asyncio
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse

from src.config import OUTPUT_DIR, WORKSPACE_DIR
from src.cpp_3d_styles.atlas_queries import (
    find_similar_cpp_styles,
    get_cpp_atlas_catalog,
    get_cpp_sprite_sheet_path,
    get_cpp_style_source,
)
from src.cpp_3d_styles.catalog import (
    get_cpp_facets,
    get_cpp_sample_path,
    get_cpp_still_path,
    get_cpp_style,
    search_cpp_styles,
)
from src.cpp_3d_styles.compiler import find_cpp_compiler
from src.universal_studio.engines.cpp3d_engine import render_cpp_study_preview

cpp_styles_router = APIRouter(prefix="/api/cpp-styles", tags=["cpp-styles"])


@cpp_styles_router.get("/status")
async def get_cpp_styles_status():
    """Report C++20 compiler readiness and 630-style library status."""
    compiler = find_cpp_compiler()
    return {
        "ok": True,
        "total_styles": 630,
        "compiler_available": compiler is not None,
        "compiler": compiler,
    }


@cpp_styles_router.get("/atlas")
async def get_cpp_atlas():
    """Return all 630 style summaries and facets for the full-bleed spatial atlas."""
    atlas = await asyncio.to_thread(get_cpp_atlas_catalog)
    return {"ok": True, **atlas}


@cpp_styles_router.get("/sprite-sheet")
async def get_cpp_sprite_sheet():
    """Serve the packed 21x30 WebP sprite sheet covering all 630 styles in a single HTTP request."""
    sheet_path = await asyncio.to_thread(get_cpp_sprite_sheet_path)
    return FileResponse(
        path=str(sheet_path),
        media_type="image/webp",
        headers={"Cache-Control": "public, max-age=86400, immutable"},
    )


@cpp_styles_router.get("/facets")
async def list_cpp_style_facets():
    """Return all distinct filter facets across the 630 C++ 3D styles."""
    return {"ok": True, "facets": get_cpp_facets()}


@cpp_styles_router.get("")
async def list_cpp_styles(
    q: str = Query(default="", description="Search query (style number, name, material, light, or mood)"),
    collection: str = Query(default=""),
    family: str = Query(default=""),
    mood: str = Query(default=""),
    scale: str = Query(default=""),
    camera: str = Query(default=""),
    light: str = Query(default=""),
    movement: str = Query(default=""),
    colour: str = Query(default=""),
    simple: bool = Query(default=False),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    """Search and paginate all 630 C++ 3D styles."""
    res = search_cpp_styles(
        q,
        collection=collection,
        family=family,
        mood=mood,
        scale=scale,
        camera=camera,
        light=light,
        movement=movement,
        colour=colour,
        simple=simple,
        limit=limit,
        offset=offset,
    )
    return {"ok": True, **res}


@cpp_styles_router.get("/{style_id}")
async def get_cpp_style_detail(style_id: str):
    """Return full recipe details for a C++ 3D style."""
    item = get_cpp_style(style_id)
    if not item:
        raise HTTPException(status_code=404, detail=f"C++ 3D style '{style_id}' not found")
    return {"ok": True, "style": item}


@cpp_styles_router.get("/{style_id}/similar")
async def get_cpp_style_similar(style_id: str, limit: int = Query(default=24, ge=1, le=100)):
    """Return facet-matched neighbor C++ 3D styles."""
    items = await asyncio.to_thread(find_similar_cpp_styles, style_id, limit=limit)
    if not items:
        raise HTTPException(status_code=404, detail=f"C++ 3D style '{style_id}' not found")
    return {"ok": True, "items": items}


@cpp_styles_router.get("/{style_id}/source")
async def get_cpp_style_source_files(style_id: str, new_subject: bool = Query(default=False)):
    """Extract and return editable C++20 source files for the selected style."""
    data = await asyncio.to_thread(get_cpp_style_source, style_id, new_subject=new_subject)
    if not data:
        raise HTTPException(status_code=404, detail=f"C++ 3D style '{style_id}' not found")
    return {"ok": True, **data}


@cpp_styles_router.get("/{style_id}/still")
async def get_cpp_style_still(style_id: str):
    """Serve the bundled WebP still preview for a C++ 3D style."""
    still = get_cpp_still_path(style_id)
    if not still:
        raise HTTPException(status_code=404, detail="Still preview not found")
    return FileResponse(
        path=str(still),
        media_type="image/webp",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@cpp_styles_router.get("/{style_id}/sample")
async def get_cpp_style_sample(style_id: str):
    """Serve a bundled or cached sample MP4 for a C++ 3D style."""
    sample = get_cpp_sample_path(style_id)
    if sample:
        return FileResponse(path=str(sample), media_type="video/mp4")
    item = get_cpp_style(style_id)
    if not item:
        raise HTTPException(status_code=404, detail="Style not found")
    cached_mp4 = OUTPUT_DIR / f"cpp3d_preview_{item['number']}.mp4"
    if cached_mp4.is_file():
        return FileResponse(path=str(cached_mp4), media_type="video/mp4")
    raise HTTPException(status_code=404, detail="No cached MP4 sample; call POST /render-preview to compile and render.")


@cpp_styles_router.post("/{style_id}/render-preview")
async def render_cpp_style_preview(style_id: str):
    """Compile and render a 3-second C++20 3D preview MP4 for the selected style."""
    item = get_cpp_style(style_id)
    if not item:
        raise HTTPException(status_code=404, detail=f"C++ 3D style '{style_id}' not found")
    out_mp4 = OUTPUT_DIR / f"cpp3d_preview_{item['number']}.mp4"
    if out_mp4.is_file():
        return {"ok": True, "preview_url": f"/api/media/{out_mp4.name}", "cached": True, "style": item}
    work_dir = WORKSPACE_DIR / "cpp3d_previews"
    res = await asyncio.to_thread(render_cpp_study_preview, item["number"], out_mp4, work_dir=work_dir)
    if not res.get("ok"):
        raise HTTPException(status_code=503, detail=str(res.get("error") or "C++20 preview render failed"))
    return {"ok": True, "preview_url": f"/api/media/{out_mp4.name}", "cached": False, "style": item}
