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
    visual_direction: str
    caption_text: str
    sfx_cue: str = "whoosh"
    sfx_volume: float = 0.5
    zoom_mode: str = "punch_in"
    render_engine: str = "sand-ai/MAGI-2-preview"
    camera: Dict[str, Any] = Field(default_factory=dict)
    delivery: Dict[str, Any] = Field(default_factory=dict)
    audio_direction: Dict[str, Any] = Field(default_factory=dict)
    style_reference: Dict[str, Any] = Field(default_factory=dict)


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


def generate_and_score_hooks(topic: str, niche_name: str) -> List[Dict[str, Any]]:
    """Generates and scores multiple candidate hooks while rejecting misleading clickbait."""
    clean_topic = topic.strip() or f"new shift in {niche_name}"
    candidates = [
        {"type": "curiosity_gap", "text": f"Why {clean_topic[:55]} works differently than most people think"},
        {"type": "direct_discovery", "text": f"Here is what actually happened inside {clean_topic[:50]}"},
        {"type": "what_if", "text": f"What happens next if {clean_topic[:52]} keeps accelerating?"},
        {"type": "counterintuitive", "text": f"The quiet detail in {niche_name} almost everyone overlooked"},
    ]

    scored: List[Dict[str, Any]] = []
    for c in candidates:
        lower = c["text"].lower()
        if any(bad in lower for bad in CLICKBAIT_BLOCKLIST):
            continue
        metrics = score_hook_text(c["text"], cut_count=6, has_captions=True)
        scored.append({**c, "score": metrics["overall_score"], "metrics": metrics})

    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored


def _select_contextual_camera(purpose: str, text: str, idx: int) -> Dict[str, Any]:
    """Selects context-aware inline camera movement (orbit, zoom, pan, dolly) and inline animation."""
    low = f"{purpose} {text}".lower()
    if any(k in low for k in ("space", "planet", "black hole", "3d", "orbit", "sphere", "system", "model")):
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
    return {
        "movement": move,
        "inline_animation": anim,
        "easing": "ease_in_out",
        "shot_type": "close_up" if move in ("zoom_in", "dolly_in") else ("medium" if "pan" in move else "wide"),
    }


def _split_into_2_3s_beats(scenes: List[StoryScene], max_beat_sec: float = 2.8) -> List[StoryScene]:
    """Splits long scenes so visual framing, inline animation, and camera move every 2-3 seconds."""
    out: List[StoryScene] = []
    cursor = 0.0
    for sc in scenes:
        if sc.duration_sec <= 3.2:
            sc.start_sec = round(cursor, 2)
            sc.scene_index = len(out) + 1
            out.append(sc)
            cursor += sc.duration_sec
            continue
        parts = max(2, int(round(sc.duration_sec / 2.5)))
        words = sc.narration.split()
        chunk_sz = max(1, (len(words) + parts - 1) // parts)
        sub_dur = round(max(2.0, min(max_beat_sec, sc.duration_sec / parts)), 2)
        for p in range(parts):
            sub_words = words[p * chunk_sz : (p + 1) * chunk_sz]
            sub_text = " ".join(sub_words).strip() or sc.narration
            ctx_cam = _select_contextual_camera(sc.purpose, sub_text, len(out))
            sub_cam = {**sc.camera, **ctx_cam, "inline_1to1_ref": (sc.style_reference or {}).get("ref_video", "animref/oversimplified_ref.mp4")}
            zoom = "ken_burns" if ctx_cam["movement"] in ("orbit", "parallax_tilt") else ("punch_out" if "out" in ctx_cam["movement"] else "punch_in")
            out.append(
                StoryScene(
                    scene_index=len(out) + 1,
                    start_sec=round(cursor, 2),
                    duration_sec=sub_dur,
                    purpose=f"{sc.purpose}_beat_{p + 1}",
                    narration=sub_text,
                    visual_direction=f"{sc.visual_direction} [{ctx_cam['movement']} + {ctx_cam['inline_animation']}]",
                    caption_text=sub_text,
                    sfx_cue="whoosh" if p % 2 == 0 else "cinematic_hit",
                    sfx_volume=0.45,
                    zoom_mode=zoom,
                    render_engine=sc.render_engine,
                    camera=sub_cam,
                    delivery=sc.delivery,
                    audio_direction={**sc.audio_direction, "sfx_timing_sec": round(cursor, 2)},
                    style_reference=sc.style_reference,
                )
            )
            cursor += sub_dur
    return out


def build_story_plan(store: AutopilotStore, opportunity: Dict[str, Any], target_duration: int = 42) -> Dict[str, Any]:
    """Builds a Pydantic-validated dynamic storyboard using the unified LLM + Character/Context + Template pipeline."""
    cfg = store.get_config()
    topic = str(cfg.get("custom_niche_prompt") or "").strip() or opportunity["topic"]
    niche = opportunity["niche_name"]
    aspect_ratio = str(cfg.get("video_format") or "9:16")
    dur_sec = int(cfg.get("target_duration_seconds") or target_duration or 45)

    hooks = generate_and_score_hooks(topic, niche)
    best_hook = hooks[0]

    with store._conn() as conn:
        prior_count = conn.execute("SELECT COUNT(*) FROM story_plans").fetchone()[0]

    from src.animation_studio.script_tracker import filter_duplicate_script, is_repetitive, record_script
    from src.video_studio.intent_and_config import recommend_styles_for_prompt
    from src.video_studio.registries import VOICE_REGISTRY
    from src.web_studio.llm_script_writer import generate_real_video_script

    # Guard against repeating an already-published Autopilot topic if custom override isn't forced
    if not str(cfg.get("custom_niche_prompt") or "").strip():
        rep_topic, _ = is_repetitive(topic, [])
        if rep_topic and isinstance(opportunity.get("alternatives"), list):
            for alt in opportunity["alternatives"]:
                alt_title = str(alt.get("topic") or alt.get("title") or "").strip()
                if alt_title and not is_repetitive(alt_title, [])[0]:
                    topic = alt_title
                    break

    configured_style = str(cfg.get("visual_style_id") or "auto")
    if configured_style in ("", "auto"):
        rotation_pool = ["paper_billions_comedy", *[s for s in recommend_styles_for_prompt(topic) if s != "paper_billions_comedy"]]
        if len(rotation_pool) < 2:
            rotation_pool.append("geoglobe_history_map")
        template_id = rotation_pool[prior_count % len(rotation_pool)]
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
    char_guidance = str(cfg.get("character_guidance") or "").strip() or resolve_character_anchor_prompt(character_preset)

    plan_id = f"story-{uuid.uuid4().hex[:8]}"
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
        variation_seed=prior_count,
        interactive_chat=False,
    )

    raw_scenes = blueprint.get("scenes") or []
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
        ctx_cam = _select_contextual_camera(str(sc.get("purpose") or "beat"), narration, idx)
        cam_move = (sc.get("camera", {}) or {}).get("movement") if isinstance(sc.get("camera"), dict) else ctx_cam["movement"]
        zoom = "ken_burns" if cam_move in ("orbit", "parallax") else ("punch_out" if "out" in cam_move or cam_move == "pull_back" else "punch_in")
        sfx = str(sc.get("sfx_cue") or "whoosh")
        style_ref = opportunity.get("style_reference") or {
            "ref_video": "animref/oversimplified_ref.mp4",
            "dimension": "2d_3d_hybrid",
            "camera_motion": cam_move,
            "cut_sync": "beat_synced_hard_cut_2_3s",
        }
        is_2d_3d = any(k in str(sc.get("purpose") or "").lower() for k in ("diagram", "map", "chart", "explainer", "beat"))
        render_eng = "shinyobjectz/raea" if is_2d_3d else "sand-ai/MAGI-2-preview"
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
                visual_direction=str(sc.get("visual_direction") or sc.get("visual") or narration),
                caption_text=narration,
                sfx_cue=sfx,
                sfx_volume=0.55 if sfx == "cinematic_hit" else 0.4,
                zoom_mode=zoom,
                render_engine=render_eng,
                camera=merged_cam,
                delivery=sc.get("delivery") if isinstance(sc.get("delivery"), dict) else {"emotion": "curious" if idx == 0 else "conversational", "pace": "brisk", "energy": "high"},
                audio_direction={"sfx_cue": sfx, "sfx_timing_sec": round(cursor, 2), "bgm_mood": "energetic_synth", "native_audio": render_eng == "sand-ai/MAGI-2-preview"},
                style_reference=style_ref,
            )
        )
        cursor += seg_dur

    # Guarantee at least 4 unique scenes for StoryPlanSchema compatibility
    fallback_lines = [
        f"Here is the turning point inside {topic}.",
        f"That hidden rule changes how {niche} works.",
        f"Watch how the scale flips when everything locks in.",
        f"Follow for the next breakdown on {niche}.",
    ]
    while len(scenes) < 4:
        fb_text = fallback_lines[len(scenes) % len(fallback_lines)]
        ctx_cam = _select_contextual_camera("payoff", fb_text, len(scenes))
        scenes.append(
            StoryScene(
                scene_index=len(scenes) + 1,
                start_sec=round(cursor, 2),
                duration_sec=2.5,
                purpose="payoff",
                narration=fb_text,
                visual_direction=f"{topic} [{ctx_cam['movement']}]",
                caption_text=fb_text,
                camera=ctx_cam,
            )
        )
        cursor += 2.5

    # Duplicate Line & Duplicate Script Filter: ensure zero repeated wording or scripts
    dedup_res = filter_duplicate_script(topic, [s.narration for s in scenes])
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

    record_script(plan_id, template_id, dedup_res["topic"], [s.narration for s in scenes])

    plan = StoryPlanSchema(
        opportunity_id=opportunity["id"],
        niche_name=niche,
        topic=str(blueprint.get("topic") or topic),
        format_type=template_id,
        winning_hook=str(blueprint.get("winning_hook") or best_hook["text"]),
        hook_score=best_hook["score"],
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
