"""Cinematic Shot Direction Planner, Continuity Graph & Keyframe Preview Materializer."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List

from src.config import WORKSPACE_DIR
from src.video_engine.characters import generate_character_reference_pack, paint_scene_keyframe
from src.video_engine.schemas import (
    CharacterBible,
    ShotAnimationSpec,
    ShotCameraSpec,
    ShotCharacterSpec,
    ShotContinuitySpec,
    ShotEnvironmentSpec,
    ShotTransitionSpec,
    StoryIntent,
    StructuredShotPlan,
    VoiceDeliveryCue,
)

_CAMERA_VOCAB: List[Dict[str, Any]] = [
    {"shot_type": "medium_wide", "lens_look": "35mm cinematic", "movement": "dolly_in", "start_position": "three-quarters behind protagonist shoulder", "end_position": "eye-level close beside focal mirror/prop", "direction": "slow push inward", "speed": "measured", "easing": "ease_in_out"},
    {"shot_type": "medium", "lens_look": "35mm anamorphic", "movement": "tracking", "start_position": "parallel sidewalk left", "end_position": "leading three-quarter stride right", "direction": "lateral smooth glide", "speed": "measured", "easing": "linear"},
    {"shot_type": "close_up", "lens_look": "50mm prime", "movement": "push_in", "start_position": "across table/counter edge", "end_position": "tight on moving prop and bystander reaction", "direction": "tightening focus", "speed": "slow", "easing": "ease_in_out"},
    {"shot_type": "low_angle", "lens_look": "24mm wide", "movement": "tilt", "start_position": "knee height facing wet street", "end_position": "upward toward backlit outline and streetlamp", "direction": "rising upward tilt", "speed": "measured", "easing": "ease_out"},
    {"shot_type": "medium_wide", "lens_look": "50mm warm prime", "movement": "pull_back", "start_position": "warm waist-up framing on bench/window", "end_position": "wider twilight street solitude frame", "direction": "gentle retreat backward", "speed": "slow", "easing": "ease_out"},
]


def _resolve_visibility_state(intent: StoryIntent, purpose: str, idx: int) -> str:
    if intent.core_concept != "invisibility":
        return "solid"
    p = purpose.lower()
    if idx == 0 or "discovery" in p:
        return "flickering"
    return "invisible_outline"


def plan_cinematic_shots(
    *,
    project_id: str,
    intent: StoryIntent,
    bible: CharacterBible,
    raw_scenes: List[Dict[str, Any]],
    width: int = 1280,
    height: int = 720,
    render_keyframes: bool = True,
    reference_style_direction: str = "",
    reference_camera_cycle: List[Dict[str, Any]] | None = None,
) -> List[StructuredShotPlan]:
    """Converts validated story scenes into typed StructuredShotPlan objects with continuity & bespoke keyframes."""
    kf_dir = WORKSPACE_DIR / "studio_keyframes" / project_id
    if render_keyframes:
        generate_character_reference_pack(bible, kf_dir / "char_refs", size=384)

    n = max(1, len(raw_scenes))
    base_dur = round(max(2.5, intent.target_duration_sec / n), 2)
    shots: List[StructuredShotPlan] = []
    prev_loc = "modern apartment bathroom"

    for idx, sc in enumerate(raw_scenes):
        sid = f"scene_{idx + 1:02d}"
        purpose = str(sc.get("purpose") or f"beat_{idx + 1}").strip()
        narration = str(sc.get("narration") or "").strip()
        action = str(sc.get("action") or sc.get("visual_direction") or f"interacts with physical surroundings for {purpose}").strip()
        location = str(sc.get("location") or sc.get("environment") or prev_loc).strip()
        props_raw = sc.get("props")
        props = [str(p).strip() for p in props_raw] if isinstance(props_raw, list) else []
        emotion = str(sc.get("emotion") or ("curious" if idx == 0 else ("surprised" if idx == 2 else "thoughtful"))).strip()
        vis_state = _resolve_visibility_state(intent, purpose, idx)

        cam_tpl = _CAMERA_VOCAB[idx % len(_CAMERA_VOCAB)]
        observed_camera = (reference_camera_cycle or [])[idx % len(reference_camera_cycle or [])] if reference_camera_cycle else {}
        observed_movement = str(observed_camera.get("movement") or "").strip()
        allowed_movements = {"dolly_in", "dolly_out", "tracking", "pan", "tilt", "orbit", "push_in", "pull_back", "parallax", "crane", "handheld", "static"}
        if observed_movement in allowed_movements:
            cam_tpl = {
                **cam_tpl,
                "movement": observed_movement,
                "direction": f"reference-observed {observed_movement.replace('_', ' ')}",
                "easing": str(observed_camera.get("easing") or cam_tpl["easing"]),
            }
        camera = ShotCameraSpec(
            shot_type=cam_tpl["shot_type"],
            lens_look=cam_tpl["lens_look"],
            movement=cam_tpl["movement"],
            start_position=cam_tpl["start_position"],
            end_position=cam_tpl["end_position"],
            direction=cam_tpl["direction"],
            speed=cam_tpl["speed"],
            focus_target=f"{bible.name} and {', '.join(props[:2]) if props else location}",
            easing=cam_tpl["easing"],
        )
        est_dur = round(max(2.5, len(narration.split()) / 2.45 + 0.55), 2) if narration else base_dur

        deliv_emo = "curious" if idx == 0 else ("serious" if "consequence" in purpose else ("calm" if "payoff" in purpose else "conversational"))
        shot = StructuredShotPlan(
            scene_id=sid,
            scene_index=idx + 1,
            story_purpose=purpose,
            narration=narration,
            duration_target=est_dur,
            character=ShotCharacterSpec(
                character_id=bible.character_id,
                action=action,
                emotion=emotion,
                position="center-left foreground" if idx % 2 == 0 else "center foreground",
                visibility_state=vis_state,  # type: ignore[arg-type]
            ),
            environment=ShotEnvironmentSpec(
                location=location,
                time_of_day="twilight" if idx >= n - 1 else ("evening" if idx >= n - 2 else "morning"),
                lighting=bible.visual_style.get("lighting", "cinematic directional key light"),
                props=props,
            ),
            camera=camera,
            animation=ShotAnimationSpec(
                primary_action=action,
                secondary_action=f"{bible.name} eye blink, clothing drape, ambient light shift inside {location}",
            ),
            continuity=ShotContinuitySpec(
                inherits_from_scene_id=shots[-1].scene_id if shots else None,
                pose_in=shots[-1].continuity.pose_out if shots else "standing upright facing forward",
                pose_out="stepping forward into next space" if idx < n - 1 else "holding quiet silhouette",
                location_carryover="same room" if location == prev_loc else f"natural spatial progression from {prev_loc} to {location}",
            ),
            transition=ShotTransitionSpec(
                type="match_cut" if idx == 0 else ("dissolve" if idx == n - 1 else "cut"),
                duration_sec=0.0,
                continuity_target=f"preserve {bible.name} wardrobe and movement vector",
            ),
            delivery=VoiceDeliveryCue(
                emotion=deliv_emo,  # type: ignore[arg-type]
                pace=1.02 if idx == 0 else 0.98,
                energy=0.72 if idx in (0, 2) else 0.58,
                emphasis=narration.split()[:3],
                pause_before_ms=100,
                pause_after_ms=340 if idx < n - 1 else 450,
            ),
            visual_direction=(
                f"{camera.shot_type.replace('_', ' ')} ({camera.lens_look}), {bible.name} ({vis_state}) {action} "
                f"in {location}; props: {', '.join(props) or 'room fixtures'}; camera: {camera.movement.replace('_', ' ')} ({camera.direction})."
                + (f" Reference style rules: {reference_style_direction[:1000]}" if reference_style_direction.strip() else "")
            ),
        )
        if render_keyframes:
            kf_path = paint_scene_keyframe(
                bible,
                shot,
                kf_dir / f"{sid}_keyframe.png",
                width=min(960, width),
                height=min(540, height) if width >= height else min(960, height),
            )
            shot.keyframe_path = str(kf_path)
        shots.append(shot)
        prev_loc = location

    return shots
