"""
FastAPI Router for Universal Agentic Video Studio (UAVS-001).
Exposes engine registry status, autonomous creative/storyboard planning, and orchestration.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional
from fastapi import APIRouter
from pydantic import BaseModel

from src.config import OUTPUT_DIR
from src.universal_studio import (
    StudioProjectRequest,
    UniversalVideoStudio,
    classify_and_plan,
    list_engines_status,
)
from src.universal_studio.asset_intelligence import search_all_assets
from src.universal_studio.director_pipeline import AutonomousProductionJob, run_autonomous_raw_production
from src.universal_studio.lip_sync_and_shaders import CAPTION_STYLE_FAMILIES, MOTION_GRAPHICS_SKILL_TREE, SHADER_PRESETS, list_lip_sync_providers
from src.universal_studio.motion_templates import list_motion_templates, render_custom_template_video
from src.universal_studio.effects_engine import plan_dynamic_effects_for_video, search_effects
from src.universal_studio.reel_template_runner import apply_reel_template, list_reel_templates

universal_studio_router = APIRouter(prefix="/api/universal-studio", tags=["universal-studio"])


class StudioPlanPayload(BaseModel):
    prompt: str
    title: str = ""
    platform: str = "youtube_shorts"
    aspect_ratio: str = ""
    duration_sec: int = 0
    fps: int = 0
    language: str = "en"
    preferred_engine: str = "auto"
    voice_preference: str = "auto"
    visual_style_id: str = "auto"
    video_model: str = "auto"
    caption_style_id: str = "kinetic_yellow_pop"
    character_guidance: str = ""
    character_preset: str = "paper_billions_hero"
    negative_prompt: str = ""
    animation_mode: str = "auto_character_first"
    allow_render: bool = True


@universal_studio_router.get("/engines")
async def api_list_universal_engines():
    """List all 6 engine adapters (Remotion, Blender, ThreeJs, Canvas, AIVideo, Hybrid) and readiness."""
    return {"engines": list_engines_status()}


@universal_studio_router.post("/plan")
async def api_plan_universal_project(req: StudioPlanPayload):
    """Run Phases 1-4 (creative brief, visual identity, storyboard, engine selection)."""
    studio_req = StudioProjectRequest(**req.model_dump())
    brief, visual_identity, storyboard = classify_and_plan(studio_req)
    return {
        "creative_brief": brief.to_dict(),
        "visual_identity": visual_identity.to_dict(),
        "storyboard": storyboard.to_dict(),
    }


@universal_studio_router.post("/produce")
async def api_produce_universal_project(req: StudioPlanPayload):
    """Execute full UAVS-001 orchestrator, prepare/render with selected engine, and run QA Gates A-E."""
    studio = UniversalVideoStudio()
    return studio.produce(StudioProjectRequest(**req.model_dump()))


class RawProducePayload(BaseModel):
    instruction: str
    raw_video_path: Optional[str] = None
    narration_text: str = ""
    lip_sync_mode: str = "caption_sync"
    caption_family: str = "kinetic"
    include_external_assets: bool = True
    job_id: Optional[str] = None
    regenerate_from: Optional[str] = None
    allow_render: bool = False


@universal_studio_router.post("/raw-produce")
async def api_raw_produce(req: RawProducePayload):
    """Run checkpointed Raw Video + Instruction -> Gemini Director -> Research -> Compositing -> QA pipeline."""
    return run_autonomous_raw_production(**req.model_dump())


@universal_studio_router.get("/assets/search")
async def api_search_assets(q: str = "", external: bool = True):
    """Search Openverse, Wikimedia Commons, Poly Haven, and internal visual asset catalog."""
    return {"query": q, "assets": search_all_assets(q, include_external=external)}


@universal_studio_router.get("/shaders")
async def api_list_shaders_and_lipsync():
    """Return cached GLSL shader presets, caption style families, and 4 separate lip-sync modes."""
    return {
        "shaders": SHADER_PRESETS,
        "caption_families": CAPTION_STYLE_FAMILIES,
        "lip_sync_providers": list_lip_sync_providers(),
        "skill_tree": MOTION_GRAPHICS_SKILL_TREE,
    }


@universal_studio_router.post("/jobs/{job_id}/cancel")
async def api_cancel_job(job_id: str):
    """Cancel a checkpointed autonomous production job."""
    return AutonomousProductionJob(job_id).cancel()


class TemplateRenderPayload(BaseModel):
    style_id: str = "swiss_grid"
    title: str = "Free Local AI"
    subtitle: str = "8GB VRAM Studio"
    kicker: str = "OPEN SOURCE"
    highlight_word: str = "AI"
    metric_value: int = 100
    metric_suffix: str = "%"
    bg_color: Optional[str] = None
    ink_color: Optional[str] = None
    accent_color: Optional[str] = None
    duration_sec: float = 4.0
    fps: int = 30
    width: int = 1080
    height: int = 1920
    items: List[str] = ["Fast", "Local", "Private", "Free"]


@universal_studio_router.get("/templates")
async def api_list_motion_templates():
    """List all 17 customizable AwesomeClaude motion graphics templates."""
    return {"templates": list_motion_templates()}


@universal_studio_router.post("/templates/render")
async def api_render_motion_template(req: TemplateRenderPayload):
    """Render any customizable AwesomeClaude template to MP4."""
    cfg = {k: v for k, v in req.model_dump().items() if v is not None and k != "style_id"}
    out_path = OUTPUT_DIR / "templates" / f"template_{req.style_id}.mp4"
    rendered = render_custom_template_video(req.style_id, cfg, out_path)
    return {"status": "rendered", "style_id": req.style_id, "output_path": str(rendered)}


class EffectPlanPayload(BaseModel):
    duration_sec: float
    cut_timestamps: List[float] = []
    context_summary: str = ""


@universal_studio_router.get("/effects")
async def api_search_effects(category: Optional[str] = None, q: str = ""):
    """Search registered cinematic effects across all 7 families."""
    return {"effects": search_effects(category=category, query=q)}


@universal_studio_router.post("/effects/plan")
async def api_plan_dynamic_effects(req: EffectPlanPayload):
    """Generate a dynamic cut-synced multi-beat effect plan for a video."""
    return plan_dynamic_effects_for_video(
        duration_sec=req.duration_sec,
        cut_timestamps=req.cut_timestamps,
        context_summary=req.context_summary,
    )


class ReelTemplateApplyPayload(BaseModel):
    raw_video_path: str
    output_path: Optional[str] = None
    template_id: str = "studio_slate_reel"
    context_summary: str = "FreeVideo Local 8GB AI Video Tool"


@universal_studio_router.get("/reel-templates")
async def api_list_reel_templates():
    """List premade one-call Instagram Reel templates."""
    return {"reel_templates": list_reel_templates()}


@universal_studio_router.post("/reel-templates/apply")
async def api_apply_reel_template(req: ReelTemplateApplyPayload):
    """Directly apply a premade Instagram Reel template to a raw video."""
    raw = Path(req.raw_video_path)
    out = Path(req.output_path) if req.output_path else (Path("export") / f"{raw.stem}_{req.template_id}.mp4")
    return apply_reel_template(raw, out, template_id=req.template_id, context_summary=req.context_summary)
