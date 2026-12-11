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
        """Render a fully narrated procedural Canvas film through the shared timeline.

        The explicit canvas model/mode keeps this path offline: it does not invoke
        Wan, hosted video APIs, or hosted story providers. Playwright renders the
        scene track and FFmpeg performs final audio/caption assembly.
        """
        prep = self.prepare_project(project_dir, brief, visual_identity, storyboard)
        if not self.is_available():
            return EngineRenderResult(
                engine_name=self.name,
                status="blocked",
                missing_dependency=", ".join(self.missing_dependencies()),
                metadata=prep,
            )
        plan = dict(storyboard.production_plan or {})
        plan.update({
            "animation_mode": "canvas_2d_character",
            "video_model": "canvas_2d",
            "quality": plan.get("quality") or "standard",
            "subtitles_enabled": True,
        })
        try:
            from src.video_engine.orchestrator import execute_production_timeline

            produced = execute_production_timeline(
                project_id=brief.project_id,
                plan=plan,
                job_id=f"uavs-{brief.project_id}",
                script_db_path=None,
            )
        except Exception as exc:
            diagnostic: Dict[str, Any] = {
                "stage": "shared_timeline",
                "exception": type(exc).__name__,
                "attempted": True,
                "source": "deterministic_exception_capture",
            }
            try:
                from src.web_studio.hf_gpu_service import diagnose_render_failure

                local_result = diagnose_render_failure(
                    str(exc),
                    {"engine": self.name, "project_id": brief.project_id, "scene_count": len(storyboard.scenes)},
                )
                diagnostic["local_model"] = local_result
            except Exception as debug_exc:
                diagnostic["local_model"] = {
                    "ok": False,
                    "error": f"Local debugger unavailable: {type(debug_exc).__name__}: {debug_exc}",
                }
            return EngineRenderResult(
                engine_name=self.name,
                status="error",
                width=brief.width,
                height=brief.height,
                fps=brief.fps,
                metadata={**prep, "auto_debug": diagnostic},
                error=f"Canvas production failed: {exc}",
            )

        output_path = str(produced.get("file_path") or "")
        rendered = bool(produced.get("ok")) and bool(output_path) and Path(output_path).is_file()
        internal_qc = produced.get("quality_control") if isinstance(produced.get("quality_control"), dict) else {}
        error = "; ".join(internal_qc.get("failures") or []) or str(produced.get("error") or "Renderer did not produce a verified MP4.")
        auto_debug: Dict[str, Any] = {
            "attempted": not rendered,
            "stage": "render_and_export",
            "repaired": False,
            "source": "deterministic_pipeline_diagnostics",
        }
        if not rendered:
            try:
                from src.web_studio.hf_gpu_service import diagnose_render_failure

                auto_debug["local_model"] = diagnose_render_failure(
                    error,
                    {"engine": self.name, "project_id": brief.project_id, "scene_count": len(storyboard.scenes), "quality_control": internal_qc},
                )
            except Exception as debug_exc:
                auto_debug["local_model"] = {"ok": False, "error": f"Local debugger unavailable: {type(debug_exc).__name__}: {debug_exc}"}
        return EngineRenderResult(
            engine_name=self.name,
            status="rendered" if rendered else "error",
            output_path=output_path if rendered else "",
            width=int(produced.get("width") or brief.width),
            height=int(produced.get("height") or brief.height),
            fps=brief.fps,
            duration_sec=float(produced.get("duration_seconds") or brief.target_duration_sec),
            metadata={
                **prep,
                "renderer_html": str(CANVAS_ENGINE_HTML),
                "render_backend": "local_playwright_ffmpeg",
                "model_usage": "none",
                "internal_quality_control": internal_qc,
                "agent_events": produced.get("agent_events", []),
                "auto_debug": auto_debug,
            },
            error=error if not rendered else "",
        )
