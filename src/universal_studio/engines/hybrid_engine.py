"""
HybridEngine Adapter: Combines ThreeJsEngine (3D) + CanvasEngine (2D) + Audio/SFX in one pipeline.
Reuses `handdrawn_renderer.py` and coordinates per-scene engine routing.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

from src.universal_studio.engines.base import BaseVideoEngine
from src.universal_studio.engines.canvas_engine import CanvasEngine
from src.universal_studio.engines.threejs_engine import ThreeJsEngine
from src.universal_studio.schemas import (
    CreativeBrief,
    EngineRenderResult,
    UniversalStoryboard,
    VisualIdentity,
)


class HybridEngine(BaseVideoEngine):
    """Adapter that fuses 3D Three.js worlds with 2D Canvas diagrams/HUD overlays."""

    name = "hybrid"
    display_name = "Hybrid 3D + Canvas 2D Engine"

    def __init__(self) -> None:
        self._threejs = ThreeJsEngine()
        self._canvas = CanvasEngine()

    def is_available(self) -> bool:
        """Available when both ThreeJsEngine and CanvasEngine templates + FFmpeg exist."""
        return self._threejs.is_available() and self._canvas.is_available()

    def capabilities(self) -> List[str]:
        """Combined 3D + 2D hybrid capabilities."""
        return [
            "mixed_3d_and_2d_scenes",
            "3d_camera_plus_2d_xray_diagrams",
            "unified_ffmpeg_pipe",
            "tts_and_sfx_sync",
        ]

    def missing_dependencies(self) -> List[str]:
        """Collect missing dependencies from both sub-engines."""
        return sorted(set(self._threejs.missing_dependencies() + self._canvas.missing_dependencies()))

    def prepare_project(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> Dict[str, Any]:
        """Prepare both Three.js and Canvas sub-plans plus unified hybrid routing."""
        three_meta = self._threejs.prepare_project(project_dir, brief, visual_identity, storyboard)
        canvas_meta = self._canvas.prepare_project(project_dir, brief, visual_identity, storyboard)
        route_path = project_dir / "animation" / "hybrid_routing.json"
        routing = [
            {
                "scene_id": s.id,
                "engine": s.engine_hint or ("threejs" if idx % 2 == 0 else "canvas"),
                "start_frame": s.start_frame(brief.fps),
                "end_frame": s.end_frame(brief.fps),
            }
            for idx, s in enumerate(storyboard.scenes)
        ]
        route_path.write_text(json.dumps(routing, indent=2), encoding="utf-8")
        return {**three_meta, **canvas_meta, "hybrid_routing": str(route_path)}

    def render(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> EngineRenderResult:
        """Render real Mixed 3D + Canvas 2D MP4 via `render_handdrawn_hinglish_episode`."""
        prep = self.prepare_project(project_dir, brief, visual_identity, storyboard)
        if not self.is_available():
            return EngineRenderResult(
                engine_name=self.name,
                status="blocked",
                missing_dependency=", ".join(self.missing_dependencies()),
                metadata=prep,
            )

        import hashlib
        from src.animation_studio.handdrawn_renderer import render_handdrawn_hinglish_episode
        from src.animation_studio.what_if_pipeline import apply_lufs_mastering
        from src.universal_studio.emotion_voice_library import (
            compute_voice_prosody,
            parse_emotion_script,
            pick_random_voice,
        )

        voice = pick_random_voice(brief.language)
        canvas_scenes = ["deep_space_earth", "rfid_chip_xray", "npci_server_flow", "rooftop_solar_house", "dusk_study"]
        actors_pool = ["pip", "maya", "leena", "mira"]
        seed_idx = int(hashlib.sha1(brief.project_id.encode("utf-8")).hexdigest()[:6], 16)
        ep_scenes = []
        for idx, sc in enumerate(storyboard.scenes):
            dur = max(2.8, round(sc.end - sc.start, 2))
            clean_text, emo_key, emo_spec = parse_emotion_script(sc.narration)
            voice_prosody = compute_voice_prosody(voice, emo_spec)
            is_3d = (sc.engine_hint == "threejs") or (idx % 2 == 0)
            sc_type = "dusk_study" if is_3d else canvas_scenes[(seed_idx + idx) % len(canvas_scenes)]
            actor_id = actors_pool[(seed_idx + idx) % len(actors_pool)]
            ep_scenes.append({
                "id": sc.id,
                "dur": dur,
                "use_3d": is_3d,
                "scene_type": sc_type,
                "env": "dusk_study" if is_3d else "studio",
                "mood": "blocktoon_dusk" if is_3d else "tech_dark",
                "hide_env": not is_3d,
                "emotion_tag": emo_key,
                "camera_preset": emo_spec.get("camera_preset", sc.camera.get("shot", "medium")),
                "camera_motion": emo_spec.get("camera_motion", sc.camera.get("movement", "smooth_pan")),
                "punch_in": emo_spec.get("fx") in ("punch_in", "flash_shake", "shake_impact") or idx in (0, 2, 4, 6),
                "pose": emo_spec.get("pose", "explain"),
                "show_char": False,
                "sub_config": {"style": "tech_lime", "yRatio": 0.21, "maxWordsPerLine": 3, "sizeRatio": 0.027},
                "actors": [{
                    "char": actor_id,
                    "pos": [0.0, 0.0, 0.0],
                    "rot_y": 0.18 if idx % 2 == 0 else -0.18,
                    "clip": emo_spec.get("clip", "explain"),
                    "emotion": emo_spec.get("actor_emotion", "curious"),
                }] if is_3d else [],
                "vehicles": [],
                "glb_assets": [],
                "story_props": [],
                "voice": voice_prosody,
                "dialogue": [{"char": actor_id, "at": 0.08, "text": clean_text}],
                "sfx": sc.audio.get("sfx", []),
            })

        ep = {"episode_id": brief.project_id, "title": brief.title, "voice_used": voice, "scenes": ep_scenes}
        out_mp4 = render_handdrawn_hinglish_episode(ep, width=brief.width, height=brief.height, fps=brief.fps)
        apply_lufs_mastering(out_mp4)
        return EngineRenderResult(
            engine_name=self.name,
            status="rendered",
            output_path=str(out_mp4),
            width=brief.width,
            height=brief.height,
            fps=brief.fps,
            duration_sec=float(sum(s["dur"] for s in ep_scenes)),
            metadata={**prep, "voice_used": voice},
        )
