"""FastAPI Router for Lemo-Opuscar 99-Style Mode-Customizable Engine & Multi-Agent Packs (/api/opuscar/*)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from fastapi import APIRouter
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field

from src.opuscar_engine import (
    OPUSCAR_MODES,
    build_agent_execution_packs,
    compile_treatment,
    list_categories,
    list_styles,
    recommend_opuscar_styles,
    render_opuscar_html_page,
    resolve_style,
    save_custom_style,
)
from src.web_studio.api_responses import api_success

opuscar_router = APIRouter(prefix="/api/opuscar", tags=["opuscar"])


class OpuscarDirectRequest(BaseModel):
    topic: str
    style_query: str = "swiss-motion"
    mode: str = "auto"
    duration_sec: float = 45.0
    aspect_ratio: str = "9:16"
    language: str = "en"
    target_agents: Optional[List[str]] = None
    customizations: Dict[str, Any] = Field(default_factory=dict)


class OpuscarCustomizeRequest(BaseModel):
    base_slug: str
    custom_slug: str
    overrides: Dict[str, Any] = Field(default_factory=dict)


@opuscar_router.get("/styles")
async def api_list_opuscar_styles(category: Optional[str] = None, query: Optional[str] = None):
    """Returns all 99 Lemo-Opuscar styles + saved custom styles with optional filtering."""
    items = list_styles(category=category, query=query, include_custom=True)
    return api_success(styles=items, total=len(items), categories=list_categories())


@opuscar_router.get("/modes")
async def api_list_opuscar_modes():
    """Returns all supported rendering & customization modes (code_2d, code_3d, hybrid_2d_3d, hyper_render_magi2, etc.)."""
    return api_success(modes=list(OPUSCAR_MODES.values()))


@opuscar_router.get("/recommend")
async def api_recommend_opuscar_styles(topic: str, limit: int = 3):
    """Recommends top Lemo-Opuscar styles matching a topic."""
    return api_success(recommendations=recommend_opuscar_styles(topic, limit=limit))


@opuscar_router.post("/customize")
async def api_customize_opuscar_style(req: OpuscarCustomizeRequest):
    """Creates or updates a persistent user custom style derived from any library style."""
    saved = save_custom_style(req.base_slug, req.custom_slug, req.overrides)
    return api_success(style=saved)


@opuscar_router.post("/direct")
async def api_direct_opuscar_film(req: OpuscarDirectRequest):
    """Compiles a DIRECTOR.md treatment, cue map, sound table, and multi-agent packs (Antigravity, Qwen, Magi-2, RAEA)."""
    treatment = compile_treatment(
        req.topic,
        style_query=req.style_query,
        mode=req.mode,
        customizations=req.customizations,
        duration_sec=req.duration_sec,
        aspect_ratio=req.aspect_ratio,
        language=req.language,
    )
    packs = build_agent_execution_packs(treatment, target_agents=req.target_agents)
    return api_success(treatment=treatment, agent_packs=packs)


@opuscar_router.post("/render-html", response_class=HTMLResponse)
async def api_render_opuscar_html(req: OpuscarDirectRequest):
    """Renders a self-contained deterministic HTML5 Canvas composition (window.render(t) / window.TEXTS(t))."""
    treatment = compile_treatment(
        req.topic,
        style_query=req.style_query,
        mode=req.mode,
        customizations=req.customizations,
        duration_sec=req.duration_sec,
        aspect_ratio=req.aspect_ratio,
        language=req.language,
    )
    w, h = (1920, 1080) if req.aspect_ratio == "16:9" else ((1080, 1080) if req.aspect_ratio == "1:1" else (1080, 1920))
    return HTMLResponse(content=render_opuscar_html_page(treatment, width=w, height=h), status_code=200)
