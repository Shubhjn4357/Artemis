"""
CanvasEngine Adapter: Procedural 2D Canvas/SVG + Playwright + FFmpeg rendering.
Reuses `src/animation_studio/hybrid_renderer/canvas_scene_engine.html` and `handdrawn_renderer.py`.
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

CANVAS_ENGINE_HTML = (
    Path(__file__).resolve().parents[2]
    / "animation_studio"
    / "hybrid_renderer"
    / "canvas_scene_engine.html"
)


class CanvasEngine(BaseVideoEngine):
    """Adapter for procedural 2D Canvas animations, diagrams, and kinetic infographics."""

    name = "canvas"
    display_name = "Canvas 2D Engine"

    def is_available(self) -> bool:
        """Check Playwright HTML template + FFmpeg availability."""
        return CANVAS_ENGINE_HTML.exists() and shutil.which("ffmpeg") is not None

    def capabilities(self) -> List[str]:
        """Supported 2D animation capabilities."""
        return [
            "procedural_2d_canvas",
            "scientific_diagrams",
            "whiteboard_explainer",
            "vector_motion_graphics",
            "frame_accurate_timeline",
        ]

    def missing_dependencies(self) -> List[str]:
        """Report missing Canvas HTML template or FFmpeg."""
        missing: List[str] = []
        if not CANVAS_ENGINE_HTML.exists():
            missing.append(str(CANVAS_ENGINE_HTML))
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
        """Write Canvas scene timeline config derived from VisualIdentity and UniversalStoryboard."""
        cfg_path = project_dir / "animation" / "canvas_config.json"
        cfg_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "engine": self.name,
            "template": str(CANVAS_ENGINE_HTML),
            "palette": visual_identity.color_tokens,
            "typography": visual_identity.typography,
            "scenes": [
                {
                    "id": s.id,
                    "start_frame": s.start_frame(brief.fps),
                    "end_frame": s.end_frame(brief.fps),
                    "purpose": s.purpose,
                    "visual": s.visual,
                    "text": s.text,
                }
                for s in storyboard.scenes
            ],
        }
        cfg_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return {"canvas_config": str(cfg_path)}

    def render(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> EngineRenderResult:
        """Prepare Canvas timeline and delegate to `handdrawn_renderer` when scenes match or return prepared manifest."""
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
            metadata={**prep, "renderer_html": str(CANVAS_ENGINE_HTML)},
        )
