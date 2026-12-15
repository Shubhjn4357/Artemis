"""
Autonomous Creative Director, Story Architect, Art Director & Tool Selection Engine (UAVS-001).
Derives project-specific storytelling structure, color/typography identity, storyboard, and engine choice.
"""

from __future__ import annotations

import hashlib
import re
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
    "hybrid_2d_3d_story": {"background": "#17243A", "surface": "#395B67", "accent": "#F2B35F", "highlight": "#F4ECDD"},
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


def select_production_engine(prompt: str, direction: str, preferred_engine: str = "auto", visual_style_id: str = "auto") -> Tuple[str, str]:
    """Select the most suitable engine adapter; defaults permanently to Cpp3DEngine when available."""
    valid = {"cpp3d", "remotion", "blender", "threejs", "canvas", "ai_video", "hybrid"}
    pref = (preferred_engine or "auto").strip().lower()
    if pref == "lumreels":
        pref = "cpp3d"
    if pref in valid:
        return pref, f"Explicitly requested '{pref}' engine by user."

    from src.cpp_3d_styles.compiler import find_cpp_compiler

    cpp_ready = find_cpp_compiler() is not None
    style_low = str(visual_style_id or "").strip().lower()
    if style_low.startswith("cpp_"):
        return "cpp3d", f"Selected C++20 3D Styles engine for '{style_low}'."

    p = prompt.lower()
    if any(k in p for k in ("anime", "ai video", "text-to-video", "image-to-video")):
        return "ai_video", "Generative character/environment style suits AIVideoEngine."

    if cpp_ready:
        return "cpp3d", "Primary C++20 3D Styles engine selected for procedural software-rasterized 3D production."

    if style_low == "hybrid_2d_3d_story":
        return "hybrid", "Fallback 2D Cast · 3D World route (no local C++20 compiler detected)."
    if any(k in p for k in ("2d", "whiteboard", "diagram", "vector", "minimal", "math", "quantum")):
        return "canvas", "Fallback 2D Canvas renderer (no local C++20 compiler detected)."
    if any(k in p for k in ("3d", "black hole", "space", "smartwatch", "product", "isometric", "world")):
        return "hybrid", "Fallback hybrid route (no local C++20 compiler detected)."
    return "canvas", "Fallback local Canvas renderer (no local C++20 compiler detected)."


def derive_visual_identity(direction: str, engine: str) -> VisualIdentity:
    """Build project-specific VisualIdentity without reusing hardcoded defaults."""
    palette = dict(PALETTE_PRESETS.get(direction, PALETTE_PRESETS["editorial_minimal"]))
    # Keep style-specific palettes expressive while guaranteeing the semantic
    # tokens required by storyboard and renderer consumers. Hybrid previously
    # omitted these, causing an otherwise valid local render to fail Gate B.
    palette.setdefault("primary", palette.get("accent") or palette.get("surface") or "#2563EB")
    palette.setdefault("text_primary", palette.get("highlight") or "#F8FAFC")
    palette.setdefault("text_secondary", palette.get("text_primary") or palette["primary"])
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
        "cpp3d": "3d_cpp_procedural_rasterizer",
        "canvas": "2d_procedural_vector",
        "threejs": "3d_realtime_webgl",
        "blender": "3d_cinematic_path_traced",
        "remotion": "motion_graphics_react",
        "ai_video": "ai_generative_hybrid",
        "hybrid": "hybrid_3d_and_2d_canvas",
    }.get(engine, "3d_cpp_procedural_rasterizer")

    return VisualIdentity(
        art_direction=direction.replace("_", " ").title(),
        animation_category=anim_cat,
        color_tokens=palette,
        typography={"headline": head_f, "body": body_f, "technical": mono_f},
        lighting_model="dramatic_rim_volumetric" if direction in ("sci_fi_cosmos", "horror_anime", "luxury_product") else "clean_studio_key",
        camera_language="slow_push_and_orbit" if engine in ("threejs", "blender", "hybrid") else "kinetic_pan_and_zoom",
        motion_language="spring_eased_purposeful",
        environment_design=f"{direction}_coherent_world",
        character_design=("original flat illustrated 2D cast with stable silhouette, palette and rig identity" if direction == "hybrid_2d_3d_story" else "story_aligned_silhouette_consistent"),
        transition_language="match_cut_and_whip_dissolve",
        consistency_constraints=[
            "Maintain locked color tokens across every scene",
            "Keep typography hierarchy readable at target resolution",
            "Preserve camera axis and lighting direction within continuous locations",
        ],
    )


def classify_and_plan(
    request: StudioProjectRequest,
    prepared_plan: Dict[str, Any] | None = None,
) -> Tuple[CreativeBrief, VisualIdentity, UniversalStoryboard]:
    """Classify and art-direct a project, optionally reusing a validated prepared story."""
    plat = (request.platform or "youtube_shorts").lower().replace(" ", "_")
    aspect, w, h, default_fps = PLATFORM_SPECS.get(plat, ("9:16", 1080, 1920, 30))
    if request.aspect_ratio == "16:9":
        aspect, w, h = "16:9", 1920, 1080
    elif request.aspect_ratio == "1:1":
        aspect, w, h = "1:1", 1080, 1080

    fps = request.fps if request.fps > 0 else default_fps
    duration = request.duration_sec if request.duration_sec > 0 else (60 if aspect == "9:16" else 90)
    direction = _detect_direction(request.prompt)
    selected_style = str(request.visual_style_id or "auto").strip().lower()
    if selected_style == "hybrid_2d_3d_story":
        direction = "hybrid_2d_3d_story"
    genre, structure, emotion = _detect_storytelling(request.prompt, direction)
    engine, rationale = select_production_engine(request.prompt, direction, request.preferred_engine, request.visual_style_id)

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
    try:
        from src.cpp_3d_styles.catalog import resolve_cpp_style_id
        cpp_style = resolve_cpp_style_id(request.visual_style_id, prompt=request.prompt, genre=genre)
        if selected_style.startswith("cpp_") and cpp_style.get("palette"):
            pal = cpp_style["palette"]
            visual_identity.art_direction = f"C++3D #{cpp_style['number']} · {cpp_style['name']}"
            visual_identity.color_tokens = {
                **visual_identity.color_tokens,
                "background": pal[0],
                "surface": pal[1] if len(pal) > 1 else pal[0],
                "primary": pal[2] if len(pal) > 2 else pal[0],
                "accent": pal[3] if len(pal) > 3 else pal[-1],
                "text_primary": pal[4] if len(pal) > 4 else "#F8FAFC",
            }
            if cpp_style.get("light"):
                visual_identity.lighting_model = str(cpp_style["light"])
            if cpp_style.get("camera"):
                visual_identity.camera_language = str(cpp_style["camera"])
    except Exception:
        cpp_style = None
    storyboard = build_universal_storyboard(
        brief,
        visual_identity,
        request.prompt,
        request=request,
        prepared_plan=prepared_plan,
    )
    if cpp_style:
        storyboard.project["cpp_style_id"] = cpp_style["style_id"]
        storyboard.project["cpp_style_number"] = cpp_style["number"]
        storyboard.project["cpp_style_name"] = cpp_style["name"]
    return brief, visual_identity, storyboard


def build_universal_storyboard(
    brief: CreativeBrief,
    visual_identity: VisualIdentity,
    prompt: str,
    *,
    request: StudioProjectRequest | None = None,
    prepared_plan: Dict[str, Any] | None = None,
) -> UniversalStoryboard:
    """Build an original storyboard from live research and the shared production director."""
    request = request or StudioProjectRequest(prompt=prompt, project_id=brief.project_id)
    from src.video_engine.orchestrator import prepare_production_blueprint
    from src.video_studio.intent_and_config import recommend_styles_for_prompt
    from src.video_studio.registries import VOICE_REGISTRY

    style_id = str(request.visual_style_id or "auto").strip()
    if style_id in ("", "auto"):
        styles = recommend_styles_for_prompt(prompt)
        style_id = str(styles[0]) if styles else brief.selected_engine

    voice_id = str(request.voice_preference or "auto").strip()
    if voice_id in ("", "auto"):
        lang = str(request.language or "en").lower()
        voice_id = next(
            (str(v["voice_id"]) for v in VOICE_REGISTRY if lang in str(v.get("language", "")).lower()),
            str(VOICE_REGISTRY[0]["voice_id"]) if VOICE_REGISTRY else "en-US-AndrewMultilingualNeural",
        )

    requested_story_mode = str(request.story_mode or "auto").strip().lower()
    if requested_story_mode == "auto":
        prompt_lower = prompt.lower()
        if re.search(r"\b(?:fantasy|magical world)\b", prompt_lower):
            requested_story_mode = "fantasy"
        elif re.search(r"\b(?:fictional|fiction|imaginary)\b", prompt_lower):
            requested_story_mode = "original_fiction"

    production_plan = prepared_plan or prepare_production_blueprint(
        project_id=brief.project_id,
        prompt=prompt,
        aspect_ratio=brief.aspect_ratio,
        style_id=style_id,
        language=brief.language,
        duration_sec=float(brief.target_duration_sec),
        quality="high",
        voice_id=voice_id,
        caption_style_id=request.caption_style_id,
        video_model=request.video_model,
        character_preset=request.character_preset,
        character_guidance=request.character_guidance,
        negative_prompt=request.negative_prompt,
        animation_mode=request.animation_mode,
        story_mode=requested_story_mode,
        render_keyframes=False,
    )

    # The story model may return fewer beats than requested. Preserve every
    # approved beat while distributing the requested runtime across the full
    # timeline so the renderer cannot silently export a short video.
    source_scenes = [
        source for source in (production_plan.get("scenes") or [])
        if isinstance(source, dict) and str(source.get("narration") or "").strip()
    ]
    source_duration = sum(
        max(0.1, float(source.get("duration_sec") or source.get("duration") or 1.0))
        for source in source_scenes
    )
    if source_scenes and brief.target_duration_sec > 0 and source_duration > 0:
        scale = float(brief.target_duration_sec) / source_duration
        timeline_cursor = 0.0
        for index, source in enumerate(source_scenes):
            if index == len(source_scenes) - 1:
                duration = max(0.1, round(float(brief.target_duration_sec) - timeline_cursor, 3))
            else:
                original = max(0.1, float(source.get("duration_sec") or source.get("duration") or 1.0))
                duration = max(0.1, round(original * scale, 3))
            source["start_sec"] = round(timeline_cursor, 3)
            source["duration_sec"] = duration
            source["end_sec"] = round(timeline_cursor + duration, 3)
            timeline_cursor += duration
        production_plan["total_duration_sec"] = round(timeline_cursor, 3)

    scenes: List[StoryboardScene] = []
    cursor = 0.0
    for idx, source in enumerate(production_plan.get("scenes") or [], start=1):
        narration = str(source.get("narration") or "").strip()
        if not narration:
            continue
        duration = max(0.1, float(source.get("duration_sec") or source.get("duration") or 1.0))
        end = round(cursor + duration, 3)
        camera = source.get("camera") if isinstance(source.get("camera"), dict) else {}
        environment = source.get("environment") if isinstance(source.get("environment"), dict) else {}
        character = source.get("character") if isinstance(source.get("character"), dict) else {}
        animation = source.get("animation") if isinstance(source.get("animation"), dict) else {}
        routing = source.get("model_routing") if isinstance(source.get("model_routing"), dict) else {}
        caption = str(source.get("caption_text") or narration)
        keyframe = str(source.get("keyframe_path") or "")
        scenes.append(StoryboardScene(
            id=str(source.get("scene_id") or f"scene_{idx:03d}"),
            start=cursor,
            end=end,
            purpose=str(source.get("purpose") or f"beat_{idx}"),
            narration=narration,
            visual={
                "style": visual_identity.animation_category,
                "environment": str(environment.get("location") or source.get("location") or visual_identity.environment_design),
                "subject": str(character.get("action") or source.get("action") or source.get("visual_direction") or brief.project_id),
                "action": str(source.get("action") or source.get("visual_direction") or "").strip(),
                "props": [str(p) for p in (source.get("props") or []) if str(p).strip()] if isinstance(source.get("props"), list) else [],
                "emotion": str(source.get("emotion") or "curious"),
                "lighting": visual_identity.lighting_model,
                "palette": visual_identity.color_tokens,
                "prompt_context": str(source.get("visual_direction") or prompt)[:400],
            },
            camera=camera,
            animation=animation,
            text=[{"content": caption, "style": "caption", "time": cursor}],
            audio={"music": brief.genre, "sfx": [str(source.get("sfx_cue") or "whoosh")]},
            transition=str(source.get("transition") or "cinematic_cut"),
            assets=[keyframe] if keyframe else [],
            engine_hint=str(routing.get("selected_provider") or brief.selected_engine),
        ))
        cursor = end

    if len(scenes) < 3:
        raise RuntimeError("The researched story planner produced fewer than three usable scenes.")

    return UniversalStoryboard(
        project={
            "id": brief.project_id,
            "title": brief.title,
            "genre": brief.genre,
            "duration": brief.target_duration_sec,
            "fps": brief.fps,
            "resolution": {"width": brief.width, "height": brief.height},
            "engine": brief.selected_engine,
            "production_engine": "video_engine.model_router",
            "story_backend": production_plan.get("generation_backend"),
            "story_mode": production_plan.get("story_mode", requested_story_mode),
        },
        scenes=scenes,
        production_plan=production_plan,
    )
