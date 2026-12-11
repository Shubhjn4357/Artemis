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
        """Render the dynamic storyboard via the offline Canvas/FFmpeg production path.

        The prior renderer substituted a fixed set of scenes and character settings,
        so it discarded the requested storyboard. Keep the 3D/2D routing manifest,
        while using the scene-driven local renderer until an actual WebGL frame
        compositor is available for this engine.
        """
        prep = self.prepare_project(project_dir, brief, visual_identity, storyboard)
        if not self.is_available():
            return EngineRenderResult(
                engine_name=self.name,
                status="blocked",
                missing_dependency=", ".join(self.missing_dependencies()),
                metadata=prep,
            )

        result = self._canvas.render(project_dir, brief, visual_identity, storyboard)
        result.engine_name = self.name
        result.metadata = {
            **prep,
            **result.metadata,
            "engine_route": "hybrid_storyboard_to_local_canvas",
            "threejs_status": "scene plan emitted; 3D frame compositor not yet wired",
        }
        return result
