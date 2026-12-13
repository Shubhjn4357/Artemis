"""
High-Retention Storytelling & Multi-Hook Evaluation Engine.
Builds 0-2s / 2-6s / 6-15s / 15-30s / 30-45s / loop narrative structures validated with Pydantic.
"""

from __future__ import annotations

import json
import uuid
from typing import Any, Dict, List

from pydantic import BaseModel, Field

from src.autopilot.store import AutopilotStore, utc_now_iso
from src.reference_engine.analyzers import analyze_camera_direction
from src.reference_engine.dynamic_timeline import assemble_dynamic_scene_plan
from src.reference_engine.natural_narration import write_conversational_beats
from src.viral.virality_ranker import score_hook_text


class StoryScene(BaseModel):
    scene_index: int
    start_sec: float
    duration_sec: float
    purpose: str
    narration: str
    action: str = ""
    location: str = ""
    props: List[str] = Field(default_factory=list)
    emotion: str = "curious"
    visual_direction: str
    caption_text: str
    sfx_cue: str = "whoosh"
    sfx_volume: float = 0.5
    zoom_mode: str = "punch_in"
    render_engine: str = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
    camera: Dict[str, Any] = Field(default_factory=dict)
    delivery: Dict[str, Any] = Field(default_factory=dict)
    audio_direction: Dict[str, Any] = Field(default_factory=dict)
    style_reference: Dict[str, Any] = Field(default_factory=dict)
    motion_plan: Dict[str, Any] = Field(default_factory=dict)


class StoryPlanSchema(BaseModel):
    opportunity_id: str
    niche_name: str
    topic: str
    format_type: str
    winning_hook: str
    hook_score: float
    total_duration_sec: float
    scenes: List[StoryScene] = Field(min_length=4)


CLICKBAIT_BLOCKLIST = {"you won't believe", "100% guaranteed", "miracle cure", "free money"}


def _select_contextual_camera(purpose: str, text: str, idx: int, action: str = "") -> Dict[str, Any]:
    """Selects context-aware inline camera movement (orbit, zoom, pan, dolly) and inline animation."""
    low = f"{purpose} {text} {action}".lower()
    if any(k in low for k in ("reveal", "discovers", "uncovers", "opens", "appears", "turning point")):
        move, anim = ("push_in", "staged_reveal")
    elif any(k in low for k in ("compare", "compares", "ranking", "versus", "side by side", "scale")):
        move, anim = ("pan_right" if idx % 2 == 0 else "pan_left", "contrast_wipe")
    elif any(k in low for k in ("walks", "runs", "crosses", "follows", "travels", "moves through")):
        move, anim = ("tracking", "character_traverse")
    elif any(k in low for k in ("space", "planet", "black hole", "3d", "orbit", "sphere", "system", "model")):
        move, anim = ("orbit", "orbit_ring_spin")
    elif any(k in low for k in ("map", "timeline", "history", "route", "across", "city", "journey")):
        move, anim = ("pan_right" if idx % 2 == 0 else "pan_left", "parallax_slide")
    elif any(k in low for k in ("detail", "micro", "inside", "hidden", "secret", "hook")):
        move, anim = ("zoom_in", "spring_pop")
    elif any(k in low for k in ("payoff", "echo", "scale", "whole", "conclusion")):
        move, anim = ("zoom_out", "scale_reveal")
    else:
        cycle = [
            ("dolly_in", "line_draw_on"),
            ("orbit", "orbit_ring_spin"),
            ("pan_right", "kinetic_callout"),
            ("zoom_in", "subject_bob_parallax"),
            ("pan_left", "spring_pop"),
        ]
        move, anim = cycle[idx % len(cycle)]
    normalized_move = {"zoom_in": "push_in", "zoom_out": "pull_back", "pan_left": "pan", "pan_right": "pan"}.get(move, move)
    return {
        "movement": normalized_move,
        "inline_animation": anim,
        "easing": "ease_in_out",
        "shot_type": "close_up" if move in ("zoom_in", "dolly_in") else ("medium" if "pan" in move else "establishing_wide"),
        "beat_cue": str(purpose or "beat"),
    }


def _split_into_2_3s_beats(scenes: List[StoryScene], max_beat_sec: float = 2.8) -> List[StoryScene]:
    """Keep spoken thoughts intact; animate visual sub-beats inside the shot instead of chopping sentences."""
    out: List[StoryScene] = []
    cursor = 0.0
    for sc in scenes:
        sc.start_sec = round(cursor, 2)
        sc.scene_index = len(out) + 1
        ctx_cam = _select_contextual_camera(sc.purpose, sc.narration, len(out), sc.action)
        existing_camera = sc.camera if isinstance(sc.camera, dict) else {}
        sc.camera = {**existing_camera, **ctx_cam}
        sc.motion_plan = {
            "camera_move": ctx_cam["movement"],
            "character_action": sc.action or str(sc.motion_plan.get("character_action") or "").strip(),
            "visual_change": ctx_cam["inline_animation"],
            "beat_cue": sc.purpose,
        }
        sc.zoom_mode = "punch_out" if ctx_cam["movement"] == "pull_back" else "punch_in"
        sc.audio_direction = {**sc.audio_direction, "sfx_timing_sec": round(cursor, 2)}
        out.append(sc)
        cursor += sc.duration_sec
    return out


def build_story_plan(store: AutopilotStore, opportunity: Dict[str, Any], target_duration: int = 42) -> Dict[str, Any]:
    """Builds a Pydantic-validated dynamic storyboard using the unified LLM + Character/Context + Template pipeline."""
    cfg = store.get_config()
    topic = str(cfg.get("custom_niche_prompt") or "").strip() or opportunity["topic"]
    niche = opportunity["niche_name"]
    aspect_ratio = str(cfg.get("video_format") or "9:16")
    try:
        max_duration = max(15, int(cfg.get("maximum_duration_seconds") or 180))
        requested_duration = int(cfg.get("target_duration_seconds") or target_duration or 45)
    except (TypeError, ValueError):
        max_duration, requested_duration = 180, int(target_duration or 45)
    dur_sec = max(15, min(requested_duration, max_duration))

    with store._conn() as conn:
        prior_count = conn.execute("SELECT COUNT(*) FROM story_plans").fetchone()[0]

    from src.animation_studio.script_tracker import (
        filter_duplicate_script,
        seed_from_published_records,
    )
    from src.video_studio.intent_and_config import recommend_styles_for_prompt
    from src.video_studio.registries import VOICE_REGISTRY
    from src.web_studio.llm_script_writer import generate_real_video_script

    # Seed published titles for script-level comparison. Do not reject an entity
    # just because it appeared before: a new story angle can be original. The
    # completed narration is checked below for exact and near-duplicate scripts.
    if not str(cfg.get("custom_niche_prompt") or "").strip():
        seed_from_published_records()

    configured_style = str(cfg.get("visual_style_id") or "auto")
    if configured_style in ("", "auto"):
        recommended_styles = recommend_styles_for_prompt(topic)
        rotation_pool = list(dict.fromkeys([*recommended_styles, "paper_billions_comedy"]))
        if len(rotation_pool) < 2:
            rotation_pool.append("geoglobe_history_map")
        # Auto mode follows the best content/style match; style variation is an
        # explicit template choice, not a round-robin that can mismatch the story.
        template_id = rotation_pool[0]
    else:
        template_id = configured_style

    langs = cfg.get("languages") or ["English", "Hinglish"]
    if isinstance(langs, list) and langs:
        lang_choice = str(langs[prior_count % len(langs)])
    else:
        lang_choice = str(langs or "English")

    configured_voice = str(cfg.get("voice_id") or "auto")
    if configured_voice in ("", "auto"):
        matched_v = next((v["voice_id"] for v in VOICE_REGISTRY if lang_choice.lower() in v["language"].lower()), "en-US-AndrewMultilingualNeural")
        voice_id = matched_v
    else:
        voice_id = configured_voice

    from src.video_engine.orchestrator import prepare_production_blueprint
    from src.video_studio.wan_animator import resolve_character_anchor_prompt

    caption_style_id = str(cfg.get("caption_style_id") or "kinetic_yellow_pop")
    animation_mode = str(cfg.get("animation_mode") or "auto_character_first")
    video_model = str(cfg.get("video_model") or "auto")
    character_preset = str(cfg.get("character_preset") or "paper_billions_hero")
    negative_prompt = str(cfg.get("negative_prompt") or "").strip()
    research_category = str(cfg.get("research_category") or "").strip()
    selected_angle = opportunity.get("selected_angle") if isinstance(opportunity.get("selected_angle"), dict) else {}
    story_mode = str(
        opportunity.get("story_mode") or selected_angle.get("story_mode") or cfg.get("story_mode") or "auto"
    ).strip().lower()
    char_guidance = str(cfg.get("character_guidance") or "").strip() or resolve_character_anchor_prompt(character_preset)

    plan_id = f"story-{uuid.uuid4().hex[:8]}"
    research_evidence = opportunity.get("research_evidence")
    if not isinstance(research_evidence, list):
        research_evidence = selected_angle.get("research_evidence") if isinstance(selected_angle.get("research_evidence"), list) else []
    story_direction = "\n".join(
        f"{label}: {value}"
        for label, value in (
            ("Frame", selected_angle.get("title")),
            ("Opening idea", selected_angle.get("hook")),
            ("Causal progression", selected_angle.get("progression")),
        )
        if str(value or "").strip()
    )
    blueprint = prepare_production_blueprint(
        project_id=plan_id,
        prompt=topic,
        aspect_ratio=aspect_ratio,
        style_id=template_id,
        language=lang_choice,
        duration_sec=float(dur_sec),
        quality="high",
        voice_id=voice_id,
        caption_style_id=caption_style_id,
        video_model=video_model,
        character_preset=character_preset,
        character_guidance=char_guidance,
        negative_prompt=negative_prompt,
        animation_mode=animation_mode,
        variation_seed=uuid.uuid4().int % (2**31),
        interactive_chat=False,
        story_mode=story_mode,
        research_context={"evidence": research_evidence, "story_direction": story_direction},
    )

    raw_scenes = blueprint.get("scenes") or []
    generated_hook = str(blueprint.get("winning_hook") or "").strip()
    if not generated_hook and raw_scenes and isinstance(raw_scenes[0], dict):
        generated_hook = str(raw_scenes[0].get("narration") or raw_scenes[0].get("caption") or "").strip()
    if not generated_hook:
        raise RuntimeError("Story generation returned no opening hook; refusing a generic fallback.")
    if any(bad in generated_hook.lower() for bad in CLICKBAIT_BLOCKLIST):
        raise RuntimeError("Story generation returned a blocked misleading hook.")
    hook_metrics = score_hook_text(generated_hook, cut_count=6, has_captions=True)
    cameras = analyze_camera_direction({"aspect_preference": aspect_ratio})

    scenes: List[StoryScene] = []
    cursor = 0.0
    for idx, sc in enumerate(raw_scenes):
        if not isinstance(sc, dict):
            continue
        narration = str(sc.get("narration") or sc.get("caption") or "").strip()
        if not narration:
            continue
        import re as _re
        raw_d = sc.get("duration_sec") or sc.get("duration") or 6.0
        if isinstance(raw_d, (int, float)):
            d_val = float(raw_d)
        else:
            m_d = _re.search(r"\d+(?:\.\d+)?", str(raw_d))
            d_val = float(m_d.group(0)) if m_d else 6.0
        seg_dur = round(max(3.0, d_val), 2)
        cam_spec = cameras[idx % len(cameras)] if cameras else None
        action = str(sc.get("action") or sc.get("visual_direction") or sc.get("visual") or "").strip()
        location = str(sc.get("location") or (sc.get("environment") or {}).get("location") or "").strip()
        props = sc.get("props") if isinstance(sc.get("props"), list) else []
        emotion = str(sc.get("emotion") or (sc.get("delivery") or {}).get("emotion") or "curious")
        ctx_cam = _select_contextual_camera(str(sc.get("purpose") or "beat"), narration, idx, action)
        cam_move = (sc.get("camera", {}) or {}).get("movement") if isinstance(sc.get("camera"), dict) else ctx_cam["movement"]
        zoom = "ken_burns" if cam_move in ("orbit", "parallax") else ("punch_out" if "out" in cam_move or cam_move == "pull_back" else "punch_in")
        sfx = str(sc.get("sfx_cue") or "whoosh")
        visual_direction = str(sc.get("visual_direction") or "").strip()
        if not visual_direction:
            visual_direction = "; ".join(part for part in (action, f"at {location}" if location else "", f"interact with {', '.join(str(p) for p in props[:3])}" if props else "") if part)
        visual_direction = visual_direction or narration
        style_ref = opportunity.get("style_reference") or {
            "ref_video": "animref/oversimplified_ref.mp4",
            "dimension": "2d_3d_hybrid",
            "camera_motion": cam_move,
            "cut_sync": "beat_synced_hard_cut_2_3s",
        }
        is_2d_3d = any(k in str(sc.get("purpose") or "").lower() for k in ("diagram", "map", "chart", "explainer", "beat"))
        render_eng = "shinyobjectz/raea" if is_2d_3d else "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
        merged_cam = {
            **(cam_spec.model_dump() if cam_spec else {}),
            **ctx_cam,
            **(sc.get("camera") if isinstance(sc.get("camera"), dict) else {}),
            "inline_1to1_ref": style_ref.get("ref_video"),
        }
        scenes.append(
            StoryScene(
                scene_index=len(scenes) + 1,
                start_sec=round(cursor, 2),
                duration_sec=seg_dur,
                purpose=str(sc.get("purpose") or ("hook" if idx == 0 else "beat")),
                narration=narration,
                action=action,
                location=location,
                props=[str(p) for p in props if str(p).strip()],
                emotion=emotion,
                visual_direction=visual_direction,
                caption_text=narration,
                sfx_cue=sfx,
                sfx_volume=0.55 if sfx == "cinematic_hit" else 0.4,
                zoom_mode=zoom,
                render_engine=render_eng,
                camera=merged_cam,
                delivery=sc.get("delivery") if isinstance(sc.get("delivery"), dict) else {"emotion": emotion, "pace": "brisk", "energy": "high"},
                audio_direction={"sfx_cue": sfx, "sfx_timing_sec": round(cursor, 2), "bgm_mood": "energetic_synth", "native_audio": False},
                style_reference=style_ref,
                motion_plan={
                    "camera_move": ctx_cam["movement"],
                    "character_action": action,
                    "visual_change": ctx_cam["inline_animation"],
                    "beat_cue": str(sc.get("purpose") or "beat"),
                },
            )
        )
        cursor += seg_dur

    if len(scenes) < 4:
        raise RuntimeError(f"Story generation returned only {len(scenes)} usable scenes; refusing repeated filler narration.")

    # Duplicate Line & Duplicate Script Filter: ensure zero repeated wording or scripts
    dedup_res = filter_duplicate_script(topic, [s.narration for s in scenes], allow_topic_reuse=True)
    used_backend = str(blueprint.get("story_backend") or blueprint.get("generation_backend") or "")
    if not dedup_res["unique"] and used_backend != "premise_story_architect" and not str(cfg.get("custom_niche_prompt") or "").strip():
        raise RuntimeError(
            "Duplicate protection blocked this story before rendering: "
            + str(dedup_res.get("reason") or "the topic or script matches prior content")
        )
    for sc_obj, clean_line in zip(scenes, dedup_res["lines"]):
        sc_obj.narration = clean_line
        sc_obj.caption_text = clean_line

    # Split into rapid 2-3s engaging scene beats with contextual inline camera & animation
    scenes = _split_into_2_3s_beats(scenes, max_beat_sec=2.8)
    cursor = round(sum(s.duration_sec for s in scenes), 2)

    # Scale scene durations proportionally when target_duration is compact (e.g. 15s short)
    if scenes and cursor > 0 and dur_sec > 0 and abs(cursor - dur_sec) > 3.0:
        scale = dur_sec / cursor
        new_cursor = 0.0
        for sc_obj in scenes:
            sc_obj.start_sec = round(new_cursor, 2)
            sc_obj.duration_sec = round(max(2.0, sc_obj.duration_sec * scale), 2)
            new_cursor += sc_obj.duration_sec
        cursor = new_cursor

    plan = StoryPlanSchema(
        opportunity_id=opportunity["id"],
        niche_name=niche,
        topic=str(blueprint.get("topic") or topic),
        format_type=template_id,
        winning_hook=generated_hook,
        hook_score=hook_metrics["overall_score"],
        total_duration_sec=round(cursor, 2),
        scenes=scenes,
    )

    from src.opuscar_engine import build_agent_execution_packs, compile_treatment

    opuscar_style = str(cfg.get("opuscar_style") or "").strip() or str(opportunity.get("opuscar_style") or "swiss-motion")
    render_mode = str(cfg.get("render_mode") or "").strip()
    if not render_mode or render_mode == "auto":
        render_mode = str(opportunity.get("render_mode") or "auto")
    style_customizations = cfg.get("style_customizations") if isinstance(cfg.get("style_customizations"), dict) else {}
    opuscar_treatment = compile_treatment(
        plan.topic,
        style_query=opuscar_style,
        mode=render_mode,
        customizations=style_customizations,
        duration_sec=plan.total_duration_sec,
        aspect_ratio=aspect_ratio,
        language=lang_choice,
    )
    agent_packs = build_agent_execution_packs(opuscar_treatment)

    payload = {
        **blueprint,
        "id": plan_id,
        "visual_style": template_id,
        "format_type": template_id,
        "opuscar_style": opuscar_style,
        "render_mode": render_mode,
        "opuscar_treatment": opuscar_treatment,
        "agent_packs": agent_packs,
        "aspect_ratio": aspect_ratio,
        "language": lang_choice,
        "voice_id": voice_id,
        "caption_style_id": caption_style_id,
        "accent_color": str(cfg.get("accent_color") or ""),
        "pacing_mode": str(cfg.get("pacing_mode") or "snappy_1_5s"),
        "camera_override": str(cfg.get("camera_override") or ""),
        "animation_mode": animation_mode,
        "video_model": video_model,
        "character_preset": character_preset,
        "negative_prompt": negative_prompt,
        "research_category": research_category,
        "story_mode": story_mode,
        **plan.model_dump(),
        "scenes": [
            {**(blueprint["scenes"][i] if i < len(blueprint.get("scenes", [])) else {}), **scenes[i].model_dump()}
            for i in range(len(scenes))
        ],
    }
    with store._conn() as conn:
        conn.execute(
            "INSERT INTO story_plans (id, opportunity_id, hook, hook_score, duration_seconds, plan_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (plan_id, opportunity["id"], plan.winning_hook, plan.hook_score, plan.total_duration_sec, json.dumps(payload), utc_now_iso()),
        )

    return payload
