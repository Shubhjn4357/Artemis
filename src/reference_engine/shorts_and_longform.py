"""Independent Shorts (9:16) and Long-form (16:9) production profiles with highlight extraction."""

from __future__ import annotations

import uuid
from typing import Any, Dict, List

from src.reference_engine.dynamic_timeline import assemble_dynamic_scene_plan
from src.reference_engine.natural_narration import write_conversational_beats
from src.reference_engine.schemas import CameraSpec, ScenePlan


def build_longform_and_shorts_plans(
    topic: str,
    niche_name: str,
    hook_text: str,
    camera_cycle: List[CameraSpec],
    reference_profile_id: str | None = None,
    target_minutes: float = 14.0,
) -> Dict[str, Any]:
    """Builds a full 10-20+ minute 16:9 documentary plan AND an independent 9:16 Short with unique hook."""
    long_beats = write_conversational_beats(topic, niche_name, hook_text, depth="documentary", target_minutes=target_minutes)
    long_plan: ScenePlan = assemble_dynamic_scene_plan(
        story_id=f"long-{uuid.uuid4().hex[:8]}",
        topic=topic,
        niche_name=niche_name,
        beats=long_beats,
        camera_cycle=camera_cycle,
        aspect_ratio="16:9",
        profile_type="long_form",
        reference_profile_id=reference_profile_id,
    )

    short_hook = f"Wait—why is {topic[:48]} shifting so fast?"
    short_beats = write_conversational_beats(topic, niche_name, short_hook, depth="standard")
    short_plan: ScenePlan = assemble_dynamic_scene_plan(
        story_id=f"short-{uuid.uuid4().hex[:8]}",
        topic=topic,
        niche_name=niche_name,
        beats=short_beats,
        camera_cycle=camera_cycle,
        aspect_ratio="9:16",
        profile_type="shorts",
        reference_profile_id=reference_profile_id,
    )

    return {
        "long_form": long_plan,
        "short_highlight": short_plan,
        "independent_editorial_cut": True,
    }
