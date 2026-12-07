"""
Autonomous Creative Director, Story Architect, Art Director & Tool Selection Engine (UAVS-001).
Derives project-specific storytelling structure, color/typography identity, storyboard, and engine choice.
"""

from __future__ import annotations

import hashlib
import re
import shutil
from pathlib import Path
from typing import Any, Dict, List, Tuple

from src.universal_studio.schemas import (
    CreativeBrief,
    StoryboardScene,
    StudioProjectRequest,
    UniversalStoryboard,
    VisualIdentity,
)

PLATFORM_SPECS: Dict[str, Tuple[str, int, int, int]] = {
    "youtube_shorts": ("9:16", 1080, 1920, 30),
    "instagram_reels": ("9:16", 1080, 1920, 30),
    "tiktok": ("9:16", 1080, 1920, 30),
    "youtube": ("16:9", 1920, 1080, 30),
    "cinematic": ("16:9", 1920, 1080, 24),
    "instagram_feed": ("4:5", 1080, 1350, 30),
    "square": ("1:1", 1080, 1080, 30),
    "presentation": ("16:9", 1920, 1080, 30),
}

PALETTE_PRESETS: Dict[str, Dict[str, str]] = {
    "sci_fi_cosmos": {
        "background": "#05070F",
        "surface": "#0E1428",
        "primary": "#58A6FF",
        "secondary": "#8B5CF6",
        "accent": "#F59E0B",
        "highlight": "#E0F2FE",
        "danger": "#EF4444",
        "text_primary": "#F8FAFC",
        "text_secondary": "#94A3B8",
    },
    "horror_anime": {
        "background": "#090B10",
        "surface": "#161B26",
        "primary": "#991B1B",
        "secondary": "#334155",
        "accent": "#DC2626",
        "highlight": "#E2E8F0",
        "danger": "#EF4444",
        "text_primary": "#F1F5F9",
        "text_secondary": "#64748B",
    },
    "luxury_product": {
        "background": "#0B0B0D",
        "surface": "#17171C",
        "primary": "#D4AF37",
        "secondary": "#A3A3A3",
        "accent": "#F5E6C4",
        "highlight": "#FFFFFF",
        "danger": "#B91C1C",
        "text_primary": "#FAF7F0",
        "text_secondary": "#A1A1AA",
    },
    "scientific_explainer": {
        "background": "#071326",
        "surface": "#0F2342",
        "primary": "#00D4FF",
        "secondary": "#38BDF8",
        "accent": "#22C55E",
        "highlight": "#F8FAFC",
        "danger": "#F43F5E",
        "text_primary": "#FFFFFF",
        "text_secondary": "#BAE6FD",
    },
    "historical_doc": {
        "background": "#1C1610",
        "surface": "#2A2118",
        "primary": "#C59B5F",
        "secondary": "#8C6D46",
        "accent": "#E8D5B5",
        "highlight": "#FFF8EB",
        "danger": "#991B1B",
        "text_primary": "#F5EFE6",
        "text_secondary": "#C2B29B",
    },
    "editorial_minimal": {
        "background": "#FAF9F6",
        "surface": "#EFECE6",
        "primary": "#111827",
        "secondary": "#4B5563",
        "accent": "#2563EB",
        "highlight": "#000000",
        "danger": "#DC2626",
        "text_primary": "#111827",
        "text_secondary": "#4B5563",
    },
}


def _detect_direction(prompt: str) -> str:
    p = prompt.lower()
    if any(k in p for k in ("horror", "creepy", "future self", "thriller", "haunted", "ghost")):
        return "horror_anime"
    if any(k in p for k in ("luxury", "watch", "smartwatch", "perfume", "product ad", "commercial", "brand")):
        return "luxury_product"
    if any(k in p for k in ("black hole", "cosmos", "space", "galaxy", "planet", "sci-fi", "civilization")):
        return "sci_fi_cosmos"
    if any(k in p for k in ("history", "ancient", "documentary", "war", "empire", "historical")):
        return "historical_doc"
    if any(k in p for k in ("quantum", "science", "physics", "explain", "tutorial", "math", "fastag", "rfid", "solar", "how ")):
        return "scientific_explainer"
    return "editorial_minimal"


def _detect_storytelling(prompt: str, direction: str) -> Tuple[str, str, str]:
    p = prompt.lower()
    if direction == "horror_anime" or "mystery" in p:
        return ("mystery_thriller", "Mystery Storytelling", "Build creeping psychological tension toward an unsettling reveal")
    if direction == "luxury_product":
        return ("product_ad", "Product Storytelling", "Desire, craftsmanship appreciation, and crisp call-to-action")
    if direction == "historical_doc" or "documentary" in p:
        return ("documentary", "Documentary Storytelling", "Credibility, historical perspective, and lasting insight")
    if any(k in p for k in ("what if", "story", "civilization", "adventure", "cinematic")):
        return ("cinematic_narrative", "Cinematic Storytelling", "Wonder, escalating stakes, and memorable climax")
    return ("educational_explainer", "High-Retention Explainer", "Curiosity, clarity, and aha-moment understanding")


def select_production_engine(prompt: str, direction: str, preferred_engine: str = "auto") -> Tuple[str, str]:
    """Select the most suitable engine adapter based on creative requirements and local tools."""
    valid = {"remotion", "blender", "threejs", "canvas", "ai_video", "hybrid"}
    pref = (preferred_engine or "auto").strip().lower()
    if pref in valid:
        return pref, f"Explicitly requested '{pref}' engine by user."

    p = prompt.lower()
    has_blender = shutil.which("blender") is not None
    has_remotion = (Path(__file__).resolve().parents[2] / "remotion-studio" / "node_modules").exists()

    if any(k in p for k in ("photorealistic 3d", "blender", "cycles", "simulation")) and has_blender:
        return "blender", "Photorealistic 3D / simulation requested and local Blender binary is available."
    if any(k in p for k in ("kinetic typography", "infographic", "ui/ux", "react", "remotion")) and has_remotion:
        return "remotion", "Typography/UI motion graphics fit Remotion React composition."
    if any(k in p for k in ("2d", "whiteboard", "diagram", "vector", "minimal", "math", "quantum")):
        return "canvas", "Clean procedural 2D illustration & scientific diagram animation suits CanvasEngine."
    if any(k in p for k in ("3d", "black hole", "space", "smartwatch", "product", "isometric", "world")):
        if any(k in p for k in ("diagram", "hud", "caption", "mixed", "2d", "hinglish")):
            return "hybrid", "Combines 3D world staging with 2D Canvas diagrams/HUD overlays."
        return "threejs", "Real-time 3D scene & camera choreography suits ThreeJsEngine."
    if any(k in p for k in ("anime", "ai video", "text-to-video", "image-to-video")):
        return "ai_video", "Generative character/environment style suits AIVideoEngine."
    return "hybrid", "Defaulting to HybridEngine (3D + Canvas 2D) for versatile storytelling."


def derive_visual_identity(direction: str, engine: str) -> VisualIdentity:
    """Build project-specific VisualIdentity without reusing hardcoded defaults."""
    palette = dict(PALETTE_PRESETS.get(direction, PALETTE_PRESETS["editorial_minimal"]))
    typo_map = {
        "sci_fi_cosmos": ("Space Grotesk", "Inter", "JetBrains Mono"),
        "horror_anime": ("Cinzel", "Inter", "IBM Plex Mono"),
        "luxury_product": ("Playfair Display", "Plus Jakarta Sans", "JetBrains Mono"),
        "scientific_explainer": ("Outfit", "Inter", "Fira Code"),
        "historical_doc": ("Merriweather", "Source Sans 3", "Courier Prime"),
        "editorial_minimal": ("Instrument Serif", "Inter", "JetBrains Mono"),
    }
    head_f, body_f, mono_f = typo_map.get(direction, ("Inter", "Inter", "JetBrains Mono"))
    anim_cat = {
        "canvas": "2d_procedural_vector",
        "threejs": "3d_realtime_webgl",
        "blender": "3d_cinematic_path_traced",
        "remotion": "motion_graphics_react",
        "ai_video": "ai_generative_hybrid",
        "hybrid": "hybrid_3d_and_2d_canvas",
    }.get(engine, "hybrid_3d_and_2d_canvas")

    return VisualIdentity(
        art_direction=direction.replace("_", " ").title(),
        animation_category=anim_cat,
        color_tokens=palette,
        typography={"headline": head_f, "body": body_f, "technical": mono_f},
        lighting_model="dramatic_rim_volumetric" if direction in ("sci_fi_cosmos", "horror_anime", "luxury_product") else "clean_studio_key",
        camera_language="slow_push_and_orbit" if engine in ("threejs", "blender", "hybrid") else "kinetic_pan_and_zoom",
        motion_language="spring_eased_purposeful",
        environment_design=f"{direction}_coherent_world",
        character_design="story_aligned_silhouette_consistent",
        transition_language="match_cut_and_whip_dissolve",
        consistency_constraints=[
            "Maintain locked color tokens across every scene",
            "Keep typography hierarchy readable at target resolution",
            "Preserve camera axis and lighting direction within continuous locations",
        ],
    )


def classify_and_plan(request: StudioProjectRequest) -> Tuple[CreativeBrief, VisualIdentity, UniversalStoryboard]:
    """Run Phases 1-4: classify request, design visual identity, select engine, and build storyboard."""
    plat = (request.platform or "youtube_shorts").lower().replace(" ", "_")
    aspect, w, h, default_fps = PLATFORM_SPECS.get(plat, ("9:16", 1080, 1920, 30))
    if request.aspect_ratio == "16:9":
        aspect, w, h = "16:9", 1920, 1080
    elif request.aspect_ratio == "1:1":
        aspect, w, h = "1:1", 1080, 1080

    fps = request.fps if request.fps > 0 else default_fps
    duration = request.duration_sec if request.duration_sec > 0 else (60 if aspect == "9:16" else 90)
    direction = _detect_direction(request.prompt)
    genre, structure, emotion = _detect_storytelling(request.prompt, direction)
    engine, rationale = select_production_engine(request.prompt, direction, request.preferred_engine)

    pid = request.project_id or f"uavs_{hashlib.sha1(request.prompt.encode('utf-8')).hexdigest()[:8]}"
    title = request.title.strip() or re.sub(r"\s+", " ", request.prompt.strip())[:72]
    lang = "hinglish" if "hinglish" in request.prompt.lower() else request.language

    brief = CreativeBrief(
        project_id=pid,
        title=title,
        genre=genre,
        storytelling_format=structure,
        narrative_structure=structure,
        audience="Digital-first viewers seeking high-clarity visual storytelling",
        emotional_objective=emotion,
        platform=plat,
        aspect_ratio=aspect,
        width=w,
        height=h,
        fps=fps,
        target_duration_sec=duration,
        language=lang,
        selected_engine=engine,
        engine_rationale=rationale,
        assumptions=[f"Defaulted resolution to {w}x{h} @ {fps}fps for {plat}"],
    )
    visual_identity = derive_visual_identity(direction, engine)
    storyboard = build_universal_storyboard(brief, visual_identity, request.prompt)
    return brief, visual_identity, storyboard


def build_universal_storyboard(
    brief: CreativeBrief,
    visual_identity: VisualIdentity,
    prompt: str,
) -> UniversalStoryboard:
    """Build a structured multi-scene storyboard aligned to the chosen narrative structure."""
    # 7-beat high-retention structure (/what-if-animation + /viral-video-studio + /reanimate)
    beats: List[Tuple[str, str, str, str]] = [
        ("ColdHook", f"Wait — {brief.title}?[shock] Almost everyone gets this completely wrong in the first 3 seconds![excited]", "hero_close", "whip_zoom_in"),
        ("Stakes", f"Picture losing everything because one tiny hidden rule failed right in front of you.[fear]", "dutch_tilt", "nervous_handheld"),
        ("Constraint", "You only have seconds before the system locks out — and brute force makes it worse.[cry]", "over_shoulder", "slow_push_in"),
        ("Challenge", "Stop and look from above: can you spot the exact flaw before the timer hits zero?[confused]", "overhead_90", "tilt_reveal"),
        ("Mechanism", "Here is the real trick: split the signal in two and let the physics do the work![excited]", "blueprint_2d_matrix", "locked_diagram_reveal"),
        ("Turn", "Even crazier — this single principle runs at 99.9% accuracy every millisecond![whisper]", "extreme_close", "creep_push_in"),
        ("Payoff", f"Now you know the real secret behind {brief.title} — save this before you forget![heroic]", "low_angle", "hero_orbit"),
    ]
    seg_dur = round(brief.target_duration_sec / len(beats), 2)
    scenes: List[StoryboardScene] = []
    t = 0.0
    for idx, (purpose, narration, shot, cam_move) in enumerate(beats, start=1):
        end_t = round(brief.target_duration_sec if idx == len(beats) else t + seg_dur, 2)
        scene_engine = "threejs" if (brief.selected_engine == "hybrid" and idx % 2 == 1) else (
            "canvas" if brief.selected_engine == "hybrid" else brief.selected_engine
        )
        scenes.append(
            StoryboardScene(
                id=f"scene_{idx:03d}",
                start=t,
                end=end_t,
                purpose=purpose,
                narration=narration,
                visual={
                    "style": visual_identity.animation_category,
                    "environment": visual_identity.environment_design,
                    "subject": f"{brief.project_id}_beat_{idx}",
                    "lighting": visual_identity.lighting_model,
                    "palette": visual_identity.color_tokens,
                    "prompt_context": prompt[:160],
                },
                camera={"shot": shot, "movement": cam_move},
                animation={
                    "type": "procedural",
                    "events": [{"time": round(t + 1.0, 2), "action": f"reveal_{purpose.lower()}"}],
                },
                text=[{"content": purpose.upper(), "style": "headline", "time": t}],
                audio={"music": brief.genre, "sfx": ["whoosh" if idx > 1 else "low_impact"]},
                transition="cinematic_cut" if idx < len(beats) else "fade_out",
                assets=[],
                engine_hint=scene_engine,
            )
        )
        t = end_t

    return UniversalStoryboard(
        project={
            "id": brief.project_id,
            "title": brief.title,
            "genre": brief.genre,
            "duration": brief.target_duration_sec,
            "fps": brief.fps,
            "resolution": {"width": brief.width, "height": brief.height},
            "engine": brief.selected_engine,
        },
        scenes=scenes,
    )
