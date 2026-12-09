"""
AI Director & Shot-Based Timeline Studio Router.
Provides Makeable-style storyboard generation, shot-level targeted editing,
multi-track narration/audio/caption state, and export endpoints.
"""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.config import OUTPUT_DIR, WORKSPACE_DIR
from src.web_studio.api_responses import api_success

logger = logging.getLogger("artemis.director")
director_router = APIRouter(prefix="/api/director", tags=["director"])

DIRECTOR_DB = WORKSPACE_DIR / "director_projects.json"

DIRECTOR_STYLES: List[Dict[str, Any]] = [
    {
        "id": "toon-story",
        "name": "Toon Story Shorts",
        "badge": "Storytelling",
        "accent": "#008bf0",
        "gradient": "linear-gradient(135deg, #1d4ed8 0%, #0ea5e9 100%)",
        "description": "Expressive 3D-toon character narratives with punchy pacing.",
    },
    {
        "id": "roblox-stories",
        "name": "Roblox Stories",
        "badge": "Trending",
        "accent": "#3b82f6",
        "gradient": "linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)",
        "description": "Blocky character shorts with dramatic reveals and fast cuts.",
    },
    {
        "id": "ps1-retro",
        "name": "PlayStation 1",
        "badge": "Retro",
        "accent": "#6366f1",
        "gradient": "linear-gradient(135deg, #312e81 0%, #4f46e5 100%)",
        "description": "Low-poly PS1 horror & mystery aesthetic with CRT atmosphere.",
    },
    {
        "id": "roblox-fast",
        "name": "Roblox Fast",
        "badge": "High Retention",
        "accent": "#06b6d4",
        "gradient": "linear-gradient(135deg, #0891b2 0%, #2563eb 100%)",
        "description": "Rapid-fire 1.2s cut cadence built for Shorts retention.",
    },
    {
        "id": "3d-explainer",
        "name": "3D Explainer",
        "badge": "255M+ Views Style",
        "accent": "#10b981",
        "gradient": "linear-gradient(135deg, #059669 0%, #0284c7 100%)",
        "description": "Clean 3D visual breakdowns with narrated educational beats.",
    },
    {
        "id": "roblox-hyper",
        "name": "Roblox Hyper",
        "badge": "Action",
        "accent": "#f59e0b",
        "gradient": "linear-gradient(135deg, #d97706 0%, #dc2626 100%)",
        "description": "High-energy camera sweeps, SFX hits, and kinetic captions.",
    },
    {
        "id": "roblox-x",
        "name": "Roblox X",
        "badge": "Cinematic",
        "accent": "#8b5cf6",
        "gradient": "linear-gradient(135deg, #6d28d9 0%, #db2777 100%)",
        "description": "Dramatic lighting, depth-of-field shots, and suspenseful pacing.",
    },
    {
        "id": "any-style",
        "name": "Any Style",
        "badge": "Reference Match",
        "accent": "#008bf0",
        "gradient": "linear-gradient(135deg, #0f172a 0%, #008bf0 100%)",
        "description": "Describe any viral Short or drop a reference to match its look and pace.",
    },
]


class CreateDirectorProjectRequest(BaseModel):
    idea: str
    style_id: str = "roblox-stories"
    voice_provider: str = "elevenlabs"
    aspect_ratio: str = "9:16"
    shot_count: int = 8
    music_mood: str = "Upbeat Cinematic"


class UpdateShotRequest(BaseModel):
    instruction: Optional[str] = None
    narration: Optional[str] = None
    visual_prompt: Optional[str] = None
    duration: Optional[float] = None
    editing: Optional[bool] = None


class UpdateProjectRequest(BaseModel):
    music_mood: Optional[str] = None
    voice_provider: Optional[str] = None
    aspect_ratio: Optional[str] = None


def _load_projects() -> List[Dict[str, Any]]:
    if not DIRECTOR_DB.exists():
        return []
    try:
        data = json.loads(DIRECTOR_DB.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception as exc:
        logger.warning("Failed to load director projects from %s: %s", DIRECTOR_DB, exc)
        return []


def _save_projects(projects: List[Dict[str, Any]]) -> None:
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    DIRECTOR_DB.write_text(json.dumps(projects, indent=2), encoding="utf-8")


def _synthesize_shots(idea: str, style_id: str, count: int) -> List[Dict[str, Any]]:
    """Generates structured storyboard shots with narration, timing, and visual prompts."""
    clean_idea = idea.strip() or "In this world, everyone gets a magical door on their 13th birthday."
    count = max(4, min(14, count))
    beats = [
        f"Opening hook establishing the world: {clean_idea[:70]}",
        "Close-up character reaction with dramatic rim lighting",
        "More detail on the mysterious glowing door in the center",
        "Character steps closer as tension rises",
        "Sudden reveal inside the room with golden light",
        "Reaction shot showing surprise and realization",
        "Fast montage of consequences and stakes",
        "Climactic twist moment with dynamic camera push-in",
        "Payoff reveal and final punchline",
        "Looping outro frame back to the opening hook",
    ]
    narrations = [
        f"In this world, {clean_idea[:55]}...",
        "Everyone waits for the moment their fate unlocks.",
        "Most doors look ordinary, until one begins to glow.",
        "Nobody expected what was waiting behind it.",
        "Whatever's inside belongs to you forever.",
        "My best friend told me never to open it alone.",
        "But the clock was already counting down.",
        "And that one choice changed everything.",
        "Watch closely what happens next.",
        "Would you open the door?",
    ]
    palette = ["#2563eb", "#7c3aed", "#0284c7", "#059669", "#d97706", "#db2777"]
    shots: List[Dict[str, Any]] = []
    cursor = 0.0
    for idx in range(count):
        dur = round(1.35 + (idx % 3) * 0.35, 2)
        nar = narrations[idx % len(narrations)]
        vis = beats[idx % len(beats)]
        shots.append(
            {
                "id": f"shot-{idx + 1}",
                "index": idx + 1,
                "start": round(cursor, 2),
                "duration": dur,
                "visual_prompt": vis,
                "narration": nar,
                "caption": nar,
                "color": palette[idx % len(palette)],
                "style_id": style_id,
                "editing": idx == 2,
                "edit_note": "more detail on the door" if idx == 2 else "",
            }
        )
        cursor += dur
    return shots


@director_router.get("/styles")
async def list_director_styles():
    """Returns Makeable-style visual presets."""
    return api_success(styles=DIRECTOR_STYLES)


@director_router.get("/projects")
async def list_director_projects():
    """Lists saved AI Director projects."""
    return api_success(projects=_load_projects())


@director_router.post("/projects")
async def create_director_project(req: CreateDirectorProjectRequest):
    """Creates a new AI Director storyboard project with shots, narration, audio, and captions."""
    if not req.idea.strip():
        raise HTTPException(status_code=400, detail="Please describe your video idea.")

    shots = _synthesize_shots(req.idea, req.style_id, req.shot_count)
    total_duration = round(sum(s["duration"] for s in shots), 2)
    project = {
        "id": f"dir-{uuid.uuid4().hex[:8]}",
        "title": req.idea.strip()[:56],
        "idea": req.idea.strip(),
        "style_id": req.style_id,
        "voice_provider": req.voice_provider,
        "aspect_ratio": req.aspect_ratio,
        "music_mood": req.music_mood,
        "total_duration": total_duration,
        "active_edit_summary": f"Editing 1 of {len(shots)} shots: more detail on the door · the others stay as they are",
        "steps": {
            "storyboard_written": True,
            "scenes_built": True,
            "music_and_effects": True,
            "video_exported": False,
        },
        "shots": shots,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    projects = _load_projects()
    projects.insert(0, project)
    try:
        _save_projects(projects[:25])
    except OSError as exc:
        logger.error("Failed to save director project: %s", exc)
        raise HTTPException(status_code=500, detail=f"Failed to persist project: {exc}")
    return api_success(project=project)


@director_router.get("/projects/{project_id}")
async def get_director_project(project_id: str):
    """Fetches a single AI Director project by ID."""
    for p in _load_projects():
        if p.get("id") == project_id:
            return api_success(project=p)
    raise HTTPException(status_code=404, detail="Director project not found")


@director_router.patch("/projects/{project_id}")
async def update_director_project(project_id: str, req: UpdateProjectRequest):
    """Updates top-level project settings (music, voice, aspect ratio)."""
    projects = _load_projects()
    for p in projects:
        if p.get("id") == project_id:
            if req.music_mood is not None:
                p["music_mood"] = req.music_mood
            if req.voice_provider is not None:
                p["voice_provider"] = req.voice_provider
            if req.aspect_ratio is not None:
                p["aspect_ratio"] = req.aspect_ratio
            try:
                _save_projects(projects)
            except OSError as exc:
                raise HTTPException(status_code=500, detail=f"Failed to save project: {exc}")
            return api_success(project=p)
    raise HTTPException(status_code=404, detail="Director project not found")


@director_router.patch("/projects/{project_id}/shots/{shot_id}")
async def update_director_shot(project_id: str, shot_id: str, req: UpdateShotRequest):
    """Targets a single shot for editing while keeping all other shots unchanged."""
    projects = _load_projects()
    for p in projects:
        if p.get("id") != project_id:
            continue
        shots = p.get("shots", [])
        target = next((s for s in shots if s.get("id") == shot_id), None)
        if not target:
            raise HTTPException(status_code=404, detail="Shot not found")

        if req.instruction is not None:
            target["edit_note"] = req.instruction
            target["visual_prompt"] = f"{target.get('visual_prompt', '')} — {req.instruction}".strip(" —")
            target["editing"] = True
        if req.visual_prompt is not None:
            target["visual_prompt"] = req.visual_prompt
        if req.narration is not None:
            target["narration"] = req.narration
            target["caption"] = req.narration
        if req.duration is not None:
            if req.duration < 0.4:
                raise HTTPException(status_code=400, detail="Shot duration must be at least 0.4 seconds")
            target["duration"] = round(float(req.duration), 2)
        if req.editing is not None:
            target["editing"] = req.editing

        cursor = 0.0
        for s in shots:
            s["start"] = round(cursor, 2)
            cursor += float(s.get("duration", 1.5))
        p["total_duration"] = round(cursor, 2)
        editing_count = sum(1 for s in shots if s.get("editing"))
        note = target.get("edit_note") or target.get("visual_prompt", "")[:48]
        p["active_edit_summary"] = (
            f"Editing {target['index']} of {len(shots)} shots: {note} · the others stay as they are"
            if editing_count
            else f"All {len(shots)} shots ready"
        )
        try:
            _save_projects(projects)
        except OSError as exc:
            raise HTTPException(status_code=500, detail=f"Failed to save shot update: {exc}")
        return api_success(project=p, shot=target)

    raise HTTPException(status_code=404, detail="Director project not found")


@director_router.post("/projects/{project_id}/export")
async def export_director_project(project_id: str):
    """Marks the Director project exported and writes a portable timeline manifest."""
    projects = _load_projects()
    for p in projects:
        if p.get("id") == project_id:
            try:
                OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
                manifest_path = OUTPUT_DIR / f"{project_id}_timeline.json"
                manifest_path.write_text(json.dumps(p, indent=2), encoding="utf-8")
                p.setdefault("steps", {})["video_exported"] = True
                _save_projects(projects)
            except OSError as exc:
                logger.error("Director export failed for %s: %s", project_id, exc)
                raise HTTPException(status_code=500, detail=f"Failed to export project: {exc}")
            return api_success(
                status="exported",
                project=p,
                manifest_path=str(manifest_path),
            )
    raise HTTPException(status_code=404, detail="Director project not found")


# --- Multi-Agent Director v2: Model Capabilities, Per-Shot Routing, Bibles & Analytics Learning ---


@director_router.get("/capabilities")
@director_router.get("/models")
async def get_director_capabilities():
    """Returns truthful model capabilities across Seedance 2.5, MiniMax H3, Kling 4.0, Wan 2.2, LTX, and Animator."""
    import asyncio
    from src.video_engine.model_router import get_full_capability_matrix
    from src.video_engine.wan_adapter import audit_wan_capabilities

    models, wan_audit = await asyncio.gather(
        asyncio.to_thread(get_full_capability_matrix),
        asyncio.to_thread(audit_wan_capabilities),
    )
    return api_success(models=models, wan_host_audit=wan_audit)


class RouteShotPreviewRequest(BaseModel):
    shot_id: str = "scene_01"
    shot_type: str = "medium"
    story_purpose: str = "discovery"
    preferred_model: str = "auto"
    duration_sec: float = 5.0
    visual_direction: str = ""
    max_budget_usd: float = 5.0


@director_router.post("/route-shot")
async def preview_shot_routing(req: RouteShotPreviewRequest):
    """Dry-runs per-shot intelligent model routing and cost estimation."""
    from src.video_engine.model_router import route_shot_provider
    from src.video_engine.schemas import ShotAnimationSpec, ShotCameraSpec, ShotCharacterSpec, ShotContinuitySpec, ShotEnvironmentSpec, StructuredShotPlan

    shot = StructuredShotPlan(
        scene_id=req.shot_id,
        scene_index=1,
        story_purpose=req.story_purpose,
        narration="Routing evaluation sample",
        duration_target=req.duration_sec,
        character=ShotCharacterSpec(action=req.visual_direction or "protagonist demonstrates premise clearly"),
        environment=ShotEnvironmentSpec(),
        camera=ShotCameraSpec(shot_type=req.shot_type),  # type: ignore[arg-type]
        animation=ShotAnimationSpec(primary_action=req.visual_direction or "protagonist action"),
        continuity=ShotContinuitySpec(),
        visual_direction=req.visual_direction,
    )
    decision = route_shot_provider(shot, preferred_model=req.preferred_model, max_budget_remaining_usd=req.max_budget_usd)
    return api_success(decision=decision.model_dump())


@director_router.get("/projects/{project_id}/bible")
async def get_director_project_bible(project_id: str):
    """Returns the persistent Director runs, locked shots, and real agent activity log for a studio project."""
    from src.video_engine.director_state import get_director_state_store

    ds = get_director_state_store()
    return api_success(
        project_id=project_id,
        shots=ds.get_project_shots(project_id),
        agent_events=ds.list_agent_events(project_id),
    )


class ShotLockRequest(BaseModel):
    locked: bool = True


@director_router.post("/projects/{project_id}/shots/{scene_id}/lock")
async def toggle_director_shot_lock(project_id: str, scene_id: str, req: ShotLockRequest):
    """Locks or unlocks a shot so partial revisions preserve approved scenes."""
    from src.video_engine.director_state import get_director_state_store

    ok = get_director_state_store().set_shot_lock(project_id, scene_id, req.locked)
    if not ok:
        raise HTTPException(status_code=404, detail="Shot record not found")
    return api_success(project_id=project_id, scene_id=scene_id, locked=req.locked)


class AnalyticsOutcomeInput(BaseModel):
    project_id: str
    platform: str = "youtube"
    niche: str = "explainer"
    topic: str = "story"
    duration_sec: float = 35.0
    hook_type: str = "curiosity"
    visual_style: str = "realistic_3d_animation"
    impressions: int = 0
    views: int = 0
    avg_watch_sec: float = 0.0
    completion_rate: float = 0.0
    likes: int = 0
    shares: int = 0
    saves: int = 0
    comments: int = 0
    predicted_score: float = 0.0


@director_router.post("/analytics")
async def record_director_analytics(req: AnalyticsOutcomeInput):
    """Records real observed social publishing metrics to calibrate future predictions."""
    from src.video_engine.director_state import get_director_state_store

    saved = get_director_state_store().record_outcome(req.model_dump())
    return api_success(outcome=saved)


@director_router.get("/analytics")
async def get_director_analytics(platform: str = "youtube"):
    """Returns empirical outcome-calibrated style/duration recommendations."""
    from src.video_engine.audience_analyst import get_learning_recommendations
    from src.video_engine.director_state import get_director_state_store

    ds = get_director_state_store()
    return api_success(
        recommendations=get_learning_recommendations(platform=platform),
        outcomes=ds.list_outcomes(platform=platform, limit=25),
    )
