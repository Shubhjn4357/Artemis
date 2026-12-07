"""
ThreeJsEngine Adapter: Real-time WebGL 3D procedural worlds, characters & camera choreography.
Reuses `src/animation_studio/hybrid_renderer/viewer.html` + Three.js pipeline.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import Any, Dict, List

from src.universal_studio.engines.base import BaseVideoEngine
from src.universal_studio.schemas import (
    CreativeBrief,
    EngineRenderResult,
    UniversalStoryboard,
    VisualIdentity,
)

THREEJS_VIEWER_HTML = (
    Path(__file__).resolve().parents[2]
    / "animation_studio"
    / "hybrid_renderer"
    / "viewer.html"
)


class ThreeJsEngine(BaseVideoEngine):
    """Adapter for WebGL Three.js 3D scenes, characters, and camera motion."""

    name = "threejs"
    display_name = "Three.js WebGL 3D Engine"

    def is_available(self) -> bool:
        """Check Three.js viewer template + FFmpeg availability."""
        return THREEJS_VIEWER_HTML.exists() and shutil.which("ffmpeg") is not None

    def capabilities(self) -> List[str]:
        """Supported Three.js 3D capabilities."""
        return [
            "stylized_3d_characters",
            "procedural_3d_environments",
            "camera_orbit_and_dolly",
            "particle_and_physics_fx",
            "webgl_headless_capture",
        ]

    def missing_dependencies(self) -> List[str]:
        """Report missing Three.js viewer or FFmpeg."""
        missing: List[str] = []
        if not THREEJS_VIEWER_HTML.exists():
            missing.append(str(THREEJS_VIEWER_HTML))
        if shutil.which("ffmpeg") is None:
            missing.append("ffmpeg")
        return missing

    def prepare_project(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> Dict[str, Any]:
        """Write Three.js scene & camera keyframes config into project_dir."""
        cfg_path = project_dir / "animation" / "threejs_scene_plan.json"
        cfg_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "engine": self.name,
            "viewer_html": str(THREEJS_VIEWER_HTML),
            "lighting_model": visual_identity.lighting_model,
            "camera_language": visual_identity.camera_language,
            "palette": visual_identity.color_tokens,
            "scenes": [
                {
                    "id": s.id,
                    "start_frame": s.start_frame(brief.fps),
                    "end_frame": s.end_frame(brief.fps),
                    "camera": s.camera,
                    "visual": s.visual,
                    "animation": s.animation,
                }
                for s in storyboard.scenes
            ],
        }
        cfg_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return {"threejs_scene_plan": str(cfg_path)}

    def render(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> EngineRenderResult:
        """Prepare Three.js WebGL scene plan and report readiness."""
        prep = self.prepare_project(project_dir, brief, visual_identity, storyboard)
        if not self.is_available():
            return EngineRenderResult(
                engine_name=self.name,
                status="blocked",
                missing_dependency=", ".join(self.missing_dependencies()),
                metadata=prep,
            )
        return EngineRenderResult(
            engine_name=self.name,
            status="prepared",
            width=brief.width,
            height=brief.height,
            fps=brief.fps,
            duration_sec=float(brief.target_duration_sec),
            metadata={**prep, "viewer_html": str(THREEJS_VIEWER_HTML)},
        )
