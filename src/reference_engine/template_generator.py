"""Reusable Template Generator synthesizing reference profiles into scene/camera/narration defaults."""

from __future__ import annotations

from typing import Any, Dict, List

from src.reference_engine.schemas import ReferenceProfile


def generate_reusable_template(profile: ReferenceProfile) -> Dict[str, Any]:
    """Converts a ReferenceProfile into a reusable production template without copying any IP/voice."""
    cams: List[Dict[str, Any]] = [c.model_dump() for c in profile.camera_conventions]
    bible = profile.visual_blueprint.get("style_bible") or {}
    rules = bible.get("rules") if isinstance(bible, dict) else []
    vision = profile.visual_blueprint.get("qwen_vl_visual_analysis")
    measured = profile.visual_blueprint.get("observable_measurements")
    measured = measured if isinstance(measured, dict) else {}
    return {
        "template_id": f"tpl-{profile.profile_id}",
        "source_profile_id": profile.profile_id,
        "aspect_preference": profile.visual_blueprint.get("aspect_preference", "9:16"),
        "color_palette": profile.visual_blueprint.get("color_palette", ["#0F172A", "#38BDF8", "#F8FAFC"]),
        "typography": profile.visual_blueprint.get("typography", "kinetic_2_to_3_word_high_contrast"),
        "camera_cycle": cams,
        "narration_target_wpm": profile.narration_profile.get("target_wpm"),
        "measured_wpm": profile.narration_profile.get("measured_wpm"),
        "pause_cadence_ms": profile.narration_profile.get("pause_cadence_ms", {}),
        "sound_design": profile.audio_profile,
        "style_bible": bible,
        "style_direction": "\n".join(str(rule) for rule in rules if str(rule).strip()) or (
            f"Reference profile '{profile.source_label}' has limited visual evidence. Preserve the selected base template; do not invent its colors, camera moves, or sound style."
        ),
        "visual_observations": vision,
        "observed_measurements": measured,
        "available_sections": profile.available_sections,
        "unavailable_sections": profile.unavailable_sections,
        "camera_cycle_is_observed": bool(cams),
        "preview_label": "Measured reference profile" if measured.get("sampled_frame_count", 0) else "Limited reference profile",
        "ip_safety_note": "Structural & pacing template only; generates original characters, visuals, and voice.",
    }
