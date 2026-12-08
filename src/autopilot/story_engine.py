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
    """Builds a Pydantic-validated 6-beat high-retention storyboard and persists it."""
    topic = opportunity["topic"]
    niche = opportunity["niche_name"]
    fmt = opportunity["selected_format"]

    hooks = generate_and_score_hooks(topic, niche)
    best_hook = hooks[0]

    # Allocate 6 narrative beats summing cleanly to target_duration (clamped 25..60s)
    dur = max(25.0, min(60.0, float(target_duration)))
    ratios = [0.08, 0.12, 0.22, 0.28, 0.20, 0.10]
    beat_defs = [
        ("0-2s Hook", best_hook["text"], f"High-contrast title reveal for {niche}", "cinematic_hit", "punch_in"),
        ("2-6s Premise", f"To understand why {topic[:50]} matters, look at the core mechanism.", f"Clean diagram introducing {niche}", "whoosh", "ken_burns"),
        ("6-15s Context", "Most people only see the headline, not the shift happening underneath.", f"Contextual B-roll and kinetic data callout for {niche}", "riser", "smooth_pan"),
        ("15-30s Reveal", f"When you trace {topic[:42]}, three clear patterns emerge immediately.", f"Animated progression showing cause and effect", "cinematic_hit", "punch_in"),
        ("30-45s Payoff", "That explains why creators and teams watching this metric are adjusting early.", f"Payoff summary visual with clean stat highlight", "whoosh", "punch_out"),
        ("Loop Closing", "And that brings us right back to the question at the start.", f"Visual loop transition matching opening frame", "ambient_fade", "ken_burns"),
    ]

    scenes: List[StoryScene] = []
    cursor = 0.0
    for idx, (ratio, (purpose, narration, visual, sfx, zoom)) in enumerate(zip(ratios, beat_defs)):
        seg_dur = round(dur * ratio, 2)
        scenes.append(
            StoryScene(
                scene_index=idx + 1,
                start_sec=round(cursor, 2),
                duration_sec=seg_dur,
                purpose=purpose,
                narration=narration,
                visual_direction=visual,
                caption_text=narration,
                sfx_cue=sfx,
                sfx_volume=0.55 if sfx == "cinematic_hit" else 0.4,
                zoom_mode=zoom,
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

    plan_id = f"story-{uuid.uuid4().hex[:8]}"
    payload = {"id": plan_id, **plan.model_dump()}
    with store._conn() as conn:
        conn.execute(
            "INSERT INTO story_plans (id, opportunity_id, hook, hook_score, duration_seconds, plan_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (plan_id, opportunity["id"], plan.winning_hook, plan.hook_score, plan.total_duration_sec, json.dumps(payload), utc_now_iso()),
        )

    return payload
