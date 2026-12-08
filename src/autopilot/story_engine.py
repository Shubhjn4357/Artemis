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
    """Builds a Pydantic-validated dynamic storyboard with natural spoken beats, rotating style/language, and camera paths."""
    topic = opportunity["topic"]
    niche = opportunity["niche_name"]
    fmt = opportunity["selected_format"]

    hooks = generate_and_score_hooks(topic, niche)
    best_hook = hooks[0]

    with store._conn() as conn:
        prior_count = conn.execute("SELECT COUNT(*) FROM story_plans").fetchone()[0]
    styles = ("3d_cartoon", "2d_motion", "cinematic_broll")
    visual_style = styles[prior_count % len(styles)]
    lang_choice = "hinglish" if (prior_count % 2 == 1) else "english"

    beats = write_conversational_beats(topic, niche, best_hook["text"], depth="detailed", language=lang_choice)
    cameras = analyze_camera_direction({"aspect_preference": "9:16"})
    plan_id = f"story-{uuid.uuid4().hex[:8]}"
    dyn = assemble_dynamic_scene_plan(
        story_id=plan_id,
        topic=topic,
        niche_name=niche,
        beats=beats,
        camera_cycle=cameras,
        aspect_ratio="9:16",
        profile_type="shorts",
    )

    # Ensure shorts duration comfortably lands above 25s minimum without artificial stretching of short dialogues
    raw_total = dyn.total_duration_seconds
    scale = max(1.0, min(1.4, 27.0 / max(1.0, raw_total))) if raw_total < 26.0 else 1.0

    scenes: List[StoryScene] = []
    cursor = 0.0
    for idx, sc in enumerate(dyn.scenes):
        seg_dur = round(sc.duration * scale, 2)
        sfx = sc.sound[0] if sc.sound else "whoosh"
        cam_move = sc.camera.movement
        zoom = "ken_burns" if cam_move in ("orbit", "parallax") else ("punch_out" if cam_move == "pull_back" else "punch_in")
        scenes.append(
            StoryScene(
                scene_index=idx + 1,
                start_sec=round(cursor, 2),
                duration_sec=seg_dur,
                purpose=sc.purpose,
                narration=sc.narration,
                visual_direction=sc.visual,
                caption_text=sc.caption_text or sc.narration,
                sfx_cue=sfx,
                sfx_volume=0.55 if sfx == "cinematic_hit" else 0.4,
                zoom_mode=zoom,
                camera=sc.camera.model_dump(),
                delivery=sc.delivery.model_dump(),
            )
        )
        cursor += seg_dur

    plan = StoryPlanSchema(
        opportunity_id=opportunity["id"],
        niche_name=niche,
        topic=topic,
        format_type=fmt,
        winning_hook=best_hook["text"],
        hook_score=best_hook["score"],
        total_duration_sec=round(cursor, 2),
        scenes=scenes,
    )

    payload = {
        "id": plan_id,
        "visual_style": visual_style,
        "language": lang_choice,
        **plan.model_dump(),
    }
    with store._conn() as conn:
        conn.execute(
            "INSERT INTO story_plans (id, opportunity_id, hook, hook_score, duration_seconds, plan_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (plan_id, opportunity["id"], plan.winning_hook, plan.hook_score, plan.total_duration_sec, json.dumps(payload), utc_now_iso()),
        )

    return payload
