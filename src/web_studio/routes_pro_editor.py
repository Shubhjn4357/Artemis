"""
Pro Video Editor & Automated Viral Pipeline Router.
Unifies DaVinci Resolve-style FFmpeg color grading, After Effects-style motion/keyframe
manifests, Virality Hook Ranking, and automated viral reel assembly.
"""

from __future__ import annotations

import json
import subprocess
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from src.config import OUTPUT_DIR, WORKSPACE_DIR
from src.viral.virality_ranker import generate_and_rank_viral_hooks, score_hook_text
from src.web_studio.api_responses import api_success
from src.web_studio.routes_director import DIRECTOR_STYLES, _load_projects, _save_projects, _synthesize_shots

pro_editor_router = APIRouter(prefix="/api/pro-editor", tags=["pro-editor"])

COLOR_LUT_PRESETS: List[Dict[str, Any]] = [
    {
        "id": "rec709",
        "name": "Rec.709 Clean",
        "exposure": 0.0,
        "contrast": 1.05,
        "saturation": 1.05,
        "temperature": 0,
        "tint": 0,
        "vignette": 0.1,
        "lift": {"r": 0.0, "g": 0.0, "b": 0.0},
        "gamma": {"r": 0.0, "g": 0.0, "b": 0.0},
        "gain": {"r": 0.0, "g": 0.0, "b": 0.0},
    },
    {
        "id": "teal-orange",
        "name": "Teal & Orange Cinema",
        "exposure": 0.02,
        "contrast": 1.18,
        "saturation": 1.15,
        "temperature": 12,
        "tint": -4,
        "vignette": 0.35,
        "lift": {"r": -0.06, "g": 0.01, "b": 0.08},
        "gamma": {"r": 0.02, "g": 0.0, "b": -0.02},
        "gain": {"r": 0.08, "g": 0.02, "b": -0.05},
    },
    {
        "id": "hyper-pop",
        "name": "Hyper Pop Shorts",
        "exposure": 0.05,
        "contrast": 1.22,
        "saturation": 1.32,
        "temperature": 6,
        "tint": 2,
        "vignette": 0.15,
        "lift": {"r": 0.0, "g": 0.0, "b": 0.03},
        "gamma": {"r": 0.02, "g": 0.02, "b": 0.0},
        "gain": {"r": 0.04, "g": 0.03, "b": 0.0},
    },
    {
        "id": "moody-noir",
        "name": "Moody Noir",
        "exposure": -0.06,
        "contrast": 1.32,
        "saturation": 0.65,
        "temperature": -14,
        "tint": -6,
        "vignette": 0.55,
        "lift": {"r": -0.04, "g": -0.02, "b": 0.04},
        "gamma": {"r": -0.03, "g": -0.02, "b": 0.02},
        "gain": {"r": 0.02, "g": 0.02, "b": 0.05},
    },
    {
        "id": "warm-kodak",
        "name": "Warm Kodak 2383",
        "exposure": 0.03,
        "contrast": 1.14,
        "saturation": 1.12,
        "temperature": 18,
        "tint": 4,
        "vignette": 0.25,
        "lift": {"r": 0.02, "g": 0.0, "b": -0.04},
        "gamma": {"r": 0.03, "g": 0.01, "b": -0.02},
        "gain": {"r": 0.06, "g": 0.02, "b": -0.04},
    },
]

MOTION_TEMPLATES: List[Dict[str, Any]] = [
    {"id": "kinetic-hook", "name": "Kinetic Hook Title", "category": "Title", "easing": "spring", "scale_from": 0.82, "scale_to": 1.0},
    {"id": "lower-third", "name": "Creator Lower Third", "category": "Overlay", "easing": "cubicBezier", "scale_from": 0.94, "scale_to": 1.0},
    {"id": "beat-zoom", "name": "Beat Punch Zoom", "category": "Camera", "easing": "easeInOut", "scale_from": 1.0, "scale_to": 1.08},
    {"id": "word-pop", "name": "Word-Pop Captions", "category": "Captions", "easing": "spring", "scale_from": 0.9, "scale_to": 1.04},
]

FILTERS_AND_TRANSITIONS: Dict[str, List[str]] = {
    "filters": ["None", "Film Grain", "Glow", "Sharpen", "Gaussian Blur", "Vignette"],
    "transitions": ["Cut", "Cross Dissolve", "Whip Pan", "Zoom Punch", "Flash"],
}


class ColorWheelRGB(BaseModel):
    r: float = 0.0
    g: float = 0.0
    b: float = 0.0


class ColorGradeSpec(BaseModel):
    exposure: float = 0.0
    contrast: float = 1.0
    saturation: float = 1.0
    temperature: float = 0.0
    tint: float = 0.0
    vignette: float = 0.0
    blur: float = 0.0
    sharpen: float = 0.0
    lift: ColorWheelRGB = Field(default_factory=ColorWheelRGB)
    gamma: ColorWheelRGB = Field(default_factory=ColorWheelRGB)
    gain: ColorWheelRGB = Field(default_factory=ColorWheelRGB)


class ViralityRankRequest(BaseModel):
    topic: str
    style_id: str = "roblox-stories"
    niche: str = "storytelling"
    cut_count: int = 7


class AutoViralRequest(BaseModel):
    topic: str
    style_id: str = "roblox-stories"
    lut_id: str = "teal-orange"
    motion_template_id: str = "kinetic-hook"
    aspect_ratio: str = "9:16"
    voice_provider: str = "elevenlabs"


class ProRenderRequest(BaseModel):
    source_path: Optional[str] = None
    trim_start: float = 0.0
    trim_end: Optional[float] = None
    speed: float = 1.0
    aspect_ratio: str = "9:16"
    color_grade: ColorGradeSpec = Field(default_factory=ColorGradeSpec)
    overlay_text: str = ""
    motion_template_id: str = "kinetic-hook"


def build_ffmpeg_color_filter(grade: ColorGradeSpec) -> str:
    """Builds a DaVinci Resolve-mapped FFmpeg video filtergraph string."""
    temp_shift = max(-0.35, min(0.35, grade.temperature / 100.0))
    tint_shift = max(-0.35, min(0.35, grade.tint / 100.0))

    rs = max(-1.0, min(1.0, grade.lift.r + temp_shift * 0.35))
    gs = max(-1.0, min(1.0, grade.lift.g - tint_shift * 0.25))
    bs = max(-1.0, min(1.0, grade.lift.b - temp_shift * 0.35))

    rm = max(-1.0, min(1.0, grade.gamma.r + temp_shift * 0.45))
    gm = max(-1.0, min(1.0, grade.gamma.g - tint_shift * 0.35))
    bm = max(-1.0, min(1.0, grade.gamma.b - temp_shift * 0.45))

    rh = max(-1.0, min(1.0, grade.gain.r + temp_shift * 0.35))
    gh = max(-1.0, min(1.0, grade.gain.g - tint_shift * 0.25))
    bh = max(-1.0, min(1.0, grade.gain.b - temp_shift * 0.35))

    filters: List[str] = [
        f"eq=brightness={grade.exposure:.3f}:contrast={grade.contrast:.3f}:saturation={grade.saturation:.3f}",
        f"colorbalance=rs={rs:.3f}:gs={gs:.3f}:bs={bs:.3f}:rm={rm:.3f}:gm={gm:.3f}:bm={bm:.3f}:rh={rh:.3f}:gh={gh:.3f}:bh={bh:.3f}",
    ]
    if grade.blur > 0.1:
        filters.append(f"gblur=sigma={min(10.0, grade.blur):.2f}")
    if grade.sharpen > 0.05:
        amt = min(2.0, grade.sharpen)
        filters.append(f"unsharp=5:5:{amt:.2f}:5:5:0.0")
    if grade.vignette > 0.05:
        angle = 3.14159 / max(2.2, 6.0 - grade.vignette * 3.5)
        filters.append(f"vignette=angle={angle:.3f}")
    return ",".join(filters)


def build_ffmpeg_full_filter(req: ProRenderRequest) -> str:
    """Combines aspect crop/scale, speed, color grading, and optional text overlay."""
    parts: List[str] = []
    if req.aspect_ratio == "9:16":
        parts.append("scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280")
    elif req.aspect_ratio == "1:1":
        parts.append("scale=720:720:force_original_aspect_ratio=increase,crop=720:720")
    elif req.aspect_ratio == "16:9":
        parts.append("scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720")

    if abs(req.speed - 1.0) > 0.02:
        pts_factor = 1.0 / max(0.25, min(4.0, req.speed))
        parts.append(f"setpts={pts_factor:.3f}*PTS")

    parts.append(build_ffmpeg_color_filter(req.color_grade))

    if req.overlay_text.strip():
        safe_text = req.overlay_text.strip().replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")
        parts.append(
            f"drawtext=text='{safe_text}':fontcolor=white:fontsize=32:box=1:boxcolor=black@0.65:boxborderw=10:x=(w-text_w)/2:y=h*0.82"
        )
    return ",".join(parts)


@pro_editor_router.get("/presets")
async def get_pro_editor_presets():
    """Returns color LUT presets, motion templates, director styles, and filters/transitions."""
    return api_success(
        {
            "luts": COLOR_LUT_PRESETS,
            "motion_templates": MOTION_TEMPLATES,
            "styles": DIRECTOR_STYLES,
            **FILTERS_AND_TRANSITIONS,
        }
    )


@pro_editor_router.post("/virality-rank")
async def rank_viral_hooks(req: ViralityRankRequest):
    """Generates, scores, and ranks viral hook/script variants for a topic."""
    ranked = generate_and_rank_viral_hooks(req.topic, req.style_id, req.niche)
    return api_success(ranked)


@pro_editor_router.post("/auto-viral")
async def run_automated_viral_pipeline(req: AutoViralRequest):
    """Automated Script Writer -> Virality Ranker -> Animator -> Designer pipeline."""
    ranked = generate_and_rank_viral_hooks(req.topic, req.style_id)
    winner = ranked["winner"]
    shots = _synthesize_shots(winner["hook"], req.style_id, 7)
    total_duration = round(sum(s["duration"] for s in shots), 2)

    project = {
        "id": f"viral-{uuid.uuid4().hex[:8]}",
        "title": winner["hook"][:56],
        "idea": req.topic.strip(),
        "style_id": req.style_id,
        "lut_id": req.lut_id,
        "motion_template_id": req.motion_template_id,
        "voice_provider": req.voice_provider,
        "aspect_ratio": req.aspect_ratio,
        "music_mood": "Upbeat Cinematic",
        "total_duration": total_duration,
        "virality": winner["metrics"],
        "hook_variants": ranked["variants"],
        "active_edit_summary": f"Auto-Viral Rank #1 ({winner['metrics']['overall_score']}/100) · {len(shots)} shots ready",
        "steps": {
            "storyboard_written": True,
            "scenes_built": True,
            "music_and_effects": True,
            "video_exported": False,
        },
        "shots": shots,
    }
    projects = _load_projects()
    projects.insert(0, project)
    _save_projects(projects[:25])
    return api_success({"project": project, "winner": winner, "variants": ranked["variants"]})


@pro_editor_router.post("/render")
async def render_pro_editor(req: ProRenderRequest):
    """Builds and executes the FFmpeg color-graded & keyframed render on Python backend."""
    vf_chain = build_ffmpeg_full_filter(req)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    render_id = uuid.uuid4().hex[:8]
    out_file = OUTPUT_DIR / f"pro_render_{render_id}.mp4"

    if not req.source_path:
        return api_success(
            {
                "status": "manifest_ready",
                "filtergraph": vf_chain,
                "output_path": str(out_file),
                "virality_check": score_hook_text(req.overlay_text or "Viral Short", cut_count=7),
            }
        )

    src = Path(req.source_path)
    if not src.exists():
        # Check WORKSPACE_DIR relative path
        candidate = (WORKSPACE_DIR / src.name).resolve()
        if candidate.exists():
            src = candidate
        else:
            raise HTTPException(status_code=404, detail=f"Source video not found: {req.source_path}")

    cmd = ["ffmpeg", "-y", "-ss", str(max(0.0, req.trim_start))]
    if req.trim_end and req.trim_end > req.trim_start:
        cmd.extend(["-to", str(req.trim_end)])
    cmd.extend(["-i", str(src), "-vf", vf_chain])
    if abs(req.speed - 1.0) > 0.02:
        atempo = max(0.5, min(2.0, req.speed))
        cmd.extend(["-af", f"atempo={atempo:.3f}"])
    cmd.extend(["-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "fast", str(out_file)])

    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    if proc.returncode != 0:
        raise HTTPException(status_code=500, detail=f"FFmpeg render failed: {proc.stderr[-300:]}")

    return api_success(
        {
            "status": "rendered",
            "output_path": str(out_file),
            "filename": out_file.name,
            "media_url": f"/api/media/{out_file.name}",
            "filtergraph": vf_chain,
        }
    )
