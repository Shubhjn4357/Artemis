"""Dynamic Story Duration Engine, Overlapping Interval Scheduler, and Character Continuity Manager."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import WORKSPACE_DIR
from src.reference_engine.schemas import CameraSpec, CharacterBible, DeliveryDirection, ScenePlan, ScenePlanItem


def calculate_dynamic_scene_duration(
    narration: str,
    delivery: DeliveryDirection,
    words_per_minute: float = 152.0,
    visual_action_duration: float = 0.0,
    transition_duration: float = 0.2,
    overlap_with_speech: bool = True,
) -> float:
    """Computes story-driven beat duration without fixed clamps; overlaps speech & visual actions cleanly."""
    word_count = max(1, len(narration.split()))
    rate_scale = 1.12 if delivery.pace == "slow" else (0.9 if delivery.pace == "brisk" else 1.0)
    speech_dur = (word_count / max(80.0, words_per_minute)) * 60.0 * rate_scale
    pauses = (delivery.pause_before_ms + delivery.pause_after_ms) / 1000.0
    if overlap_with_speech:
        core = max(speech_dur + pauses, visual_action_duration)
    else:
        core = speech_dur + pauses + visual_action_duration
    return round(max(1.8, core + transition_duration), 2)


def assemble_dynamic_scene_plan(
    story_id: str,
    topic: str,
    niche_name: str,
    beats: List[Dict[str, Any]],
    camera_cycle: List[CameraSpec],
    aspect_ratio: str = "9:16",
    profile_type: str = "shorts",
    reference_profile_id: Optional[str] = None,
    character_id: Optional[str] = None,
    wpm: float = 152.0,
) -> ScenePlan:
    """Assembles a story-length ScenePlan with overlapping timeline scheduling and explicit camera paths."""
    scenes: List[ScenePlanItem] = []
    cursor = 0.0
    for idx, beat in enumerate(beats):
        delivery: DeliveryDirection = beat["delivery"]
        dur = calculate_dynamic_scene_duration(
            narration=beat["line"],
            delivery=delivery,
            words_per_minute=wpm,
            visual_action_duration=float(beat.get("visual_action_sec", 0.0)),
            overlap_with_speech=bool(beat.get("overlap_with_speech", True)),
        )
        cam_src = camera_cycle[idx % len(camera_cycle)] if camera_cycle else CameraSpec()
        cam = cam_src.model_copy(update={"duration_seconds": dur})
        scenes.append(
            ScenePlanItem(
                scene_id=f"s{idx + 1:02d}",
                purpose=beat.get("purpose", "explanation"),
                start_sec=round(cursor, 2),
                duration=dur,
                narration=beat["line"],
                delivery=delivery,
                visual=f"{niche_name}: {beat['purpose']} visual illustrating {topic[:60]}",
                animation="character_action_and_callout" if character_id else "dynamic_motion_graphic",
                camera=cam,
                sound=["cinematic_hit"] if idx == 0 else ["whoosh"],
                character_id=character_id,
                caption_text=beat["line"],
            )
        )
        cursor += dur

    return ScenePlan(
        story_id=story_id,
        topic=topic,
        niche_name=niche_name,
        aspect_ratio=aspect_ratio,  # type: ignore[arg-type]
        profile_type=profile_type,  # type: ignore[arg-type]
        reference_profile_id=reference_profile_id,
        total_duration_seconds=round(cursor, 2),
        scenes=scenes,
    )


class CharacterContinuityManager:
    """Persists character visual identity, lighting, palette, and reference frames across scenes."""

    def __init__(self, base_dir: Optional[Path] = None):
        root = Path("/data") if Path("/data").exists() else WORKSPACE_DIR
        self.dir = base_dir or Path(os.getenv("CHARACTER_BIBLE_DIR", str(root / "character_bibles")))
        self.dir.mkdir(parents=True, exist_ok=True)

    def save_character(self, bible: CharacterBible) -> Path:
        p = self.dir / f"{bible.character_id}.json"
        p.write_text(bible.model_dump_json(indent=2), encoding="utf-8")
        return p

    def load_character(self, character_id: str) -> Optional[CharacterBible]:
        p = self.dir / f"{character_id}.json"
        if not p.exists():
            return None
        return CharacterBible.model_validate_json(p.read_text(encoding="utf-8"))

    def build_consistent_scene_prompt(self, character_id: str, action: str, camera: CameraSpec) -> str:
        bible = self.load_character(character_id)
        if not bible:
            return f"{action}, camera {camera.movement} ({camera.shot})"
        return (
            f"{bible.appearance}, wearing {bible.clothing}, {bible.facial_features}; "
            f"in {bible.environment}, lighting {bible.lighting_profile}; "
            f"action: {action}; camera {camera.movement} ({camera.shot}, easing {camera.easing})"
        )

    def verify_reappearance_consistency(self, character_id: str, seed_used: int, ref_frame_used: Optional[str]) -> Dict[str, Any]:
        bible = self.load_character(character_id)
        if not bible:
            return {"consistent": False, "reason": "missing_character_bible"}
        seed_match = seed_used == bible.seed
        ref_match = (not bible.reference_frame_path) or (ref_frame_used == bible.reference_frame_path)
        return {
            "consistent": seed_match and ref_match,
            "character_id": character_id,
            "seed_match": seed_match,
            "ref_frame_match": ref_match,
        }
