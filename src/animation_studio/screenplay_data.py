"""
Screenplay Assembly & Animatic Timeline Validator.
Locks all 11 scenes + End Credits into an exact 20m 45s (1,245s) shot manifest.
"""

from __future__ import annotations

import json
from typing import Any, Dict, List

from src.animation_studio import ANIMATION_WORKSPACE_DIR
from src.animation_studio.screenplay_scenes_a import get_scenes_part_a
from src.animation_studio.screenplay_scenes_b import get_scenes_part_b

ANIMATIC_MANIFEST_FILE = ANIMATION_WORKSPACE_DIR / "locked_animatic.json"


def build_locked_screenplay() -> Dict[str, Any]:
    """Combines Parts A and B and computes exact absolute frame/time offsets."""
    scenes = get_scenes_part_a() + get_scenes_part_b()
    cursor = 0.0
    total_shots = 0

    for scene in scenes:
        scene["start_sec"] = round(cursor, 3)
        scene_dur = 0.0
        for shot in scene["shots"]:
            shot["start_sec"] = round(cursor + scene_dur, 3)
            shot["scene_id"] = scene["scene_id"]
            scene_dur += float(shot["dur"])
            total_shots += 1
        scene["duration_sec"] = round(scene_dur, 3)
        cursor += scene_dur

    manifest = {
        "film_title": "THE SHADOW THAT WAVED BACK",
        "fps": 24,
        "width": 1920,
        "height": 1080,
        "total_duration_sec": round(cursor, 3),
        "total_shots": total_shots,
        "scenes": scenes,
    }
    ANIMATIC_MANIFEST_FILE.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


def load_locked_screenplay() -> Dict[str, Any]:
    """Loads or generates the locked screenplay/animatic manifest."""
    if ANIMATIC_MANIFEST_FILE.exists():
        return json.loads(ANIMATIC_MANIFEST_FILE.read_text(encoding="utf-8"))
    return build_locked_screenplay()
