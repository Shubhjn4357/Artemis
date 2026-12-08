"""Reusable Template Generator synthesizing reference profiles into scene/camera/narration defaults."""

from __future__ import annotations

from typing import Any, Dict, List

from src.reference_engine.schemas import CameraSpec, ReferenceProfile


def generate_reusable_template(profile: ReferenceProfile) -> Dict[str, Any]:
    """Converts a ReferenceProfile into a reusable production template without copying any IP/voice."""
    cams: List[Dict[str, Any]] = [c.model_dump() for c in profile.camera_conventions]
    if not cams:
        cams = [CameraSpec().model_dump()]
    return {
        "template_id": f"tpl-{profile.profile_id}",
        "source_profile_id": profile.profile_id,
        "aspect_preference": profile.visual_blueprint.get("aspect_preference", "9:16"),
        "color_palette": profile.visual_blueprint.get("color_palette", ["#0F172A", "#38BDF8", "#F8FAFC"]),
        "typography": profile.visual_blueprint.get("typography", "kinetic_2_to_3_word_high_contrast"),
        "camera_cycle": cams,
        "narration_target_wpm": profile.narration_profile.get("target_wpm", 152.0),
        "pause_cadence_ms": profile.narration_profile.get("pause_cadence_ms", {"hook_after": 320, "beat_between": 240}),
        "sound_design": profile.audio_profile,
        "ip_safety_note": "Structural & pacing template only; generates original characters, visuals, and voice.",
    }
