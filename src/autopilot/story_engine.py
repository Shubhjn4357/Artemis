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
    camera: Dict[str, Any] = Field(default_factory=dict)
    delivery: Dict[str, Any] = Field(default_factory=dict)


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

    from src.animation_studio.script_tracker import is_repetitive, record_script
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
        quality="high" if str(cfg.get("video_format")) == "16:9" else "standard",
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
        cam_move = (sc.get("camera", {}) or {}).get("movement") if isinstance(sc.get("camera"), dict) else (cam_spec.movement if cam_spec else "dolly_in")
        zoom = "ken_burns" if cam_move in ("orbit", "parallax") else ("punch_out" if cam_move == "pull_back" else "punch_in")
        sfx = str(sc.get("sfx_cue") or "whoosh")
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
                camera=sc.get("camera") if isinstance(sc.get("camera"), dict) else (cam_spec.model_dump() if cam_spec else {"movement": cam_move, "easing": "ease_in_out"}),
                delivery=sc.get("delivery") if isinstance(sc.get("delivery"), dict) else {"emotion": "curious" if idx == 0 else "conversational", "pace": "brisk", "energy": "high"},
            )
        )
        cursor += seg_dur

    # Guarantee at least 4 scenes for StoryPlanSchema compatibility
    while len(scenes) < 4:
        base = scenes[-1] if scenes else StoryScene(
            scene_index=1, start_sec=0.0, duration_sec=6.0, purpose="hook",
            narration=best_hook["text"], visual_direction=topic, caption_text=best_hook["text"],
        )
        scenes.append(
            StoryScene(
                scene_index=len(scenes) + 1,
                start_sec=round(cursor, 2),
                duration_sec=5.0,
                purpose="payoff",
                narration=base.narration,
                visual_direction=base.visual_direction,
                caption_text=base.caption_text,
            )
        )
        cursor += 5.0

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

    payload = {
        **blueprint,
        "id": plan_id,
        "visual_style": template_id,
        "format_type": template_id,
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
