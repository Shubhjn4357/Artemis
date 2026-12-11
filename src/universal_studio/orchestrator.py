"""
UniversalVideoStudio Orchestrator (UAVS-001).
Coordinates project analysis, creative brief, visual identity, storyboard, engine selection,
script deduplication, engine preparation/rendering, and Quality Gates A-E.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict

from src.animation_studio.script_tracker import (
    SCRIPT_DB_PATH,
    is_repetitive,
    seed_from_published_records,
)
from src.config import WORKSPACE_DIR
from src.universal_studio.engines import create_engine
from src.universal_studio.planner import classify_and_plan
from src.universal_studio.qa_gates import render_quality_markdown, run_quality_gates
from src.universal_studio.schemas import (
    EngineRenderResult,
    QualityGateItem,
    QualityGateReport,
    StudioProjectRequest,
)


class UniversalVideoStudio:
    """Autonomous multi-engine video production orchestrator."""

    def __init__(self, workspace_root: Path | None = None, script_db_path: Path | None = None) -> None:
        self.projects_root = (workspace_root or WORKSPACE_DIR) / "studio_projects"
        self.projects_root.mkdir(parents=True, exist_ok=True)
        self.script_db_path = script_db_path or SCRIPT_DB_PATH

    def produce(self, request: StudioProjectRequest) -> Dict[str, Any]:
        """Produce a researched original reel through the shared model-routed video pipeline."""
        brief, visual_identity, storyboard = classify_and_plan(request)
        proj_dir = self.projects_root / brief.project_id

        lines = [s.narration for s in storyboard.scenes]
        seed_from_published_records(self.script_db_path)
        repetitive, reason = is_repetitive(brief.title, lines, db_path=self.script_db_path)
        if repetitive:
            return {
                "status": "blocked_duplicate",
                "project_id": brief.project_id,
                "project_dir": str(proj_dir),
                "script_dedup": {"repetitive": True, "reason": reason},
                "creative_brief": brief.to_dict(),
                "visual_identity": visual_identity.to_dict(),
                "storyboard": storyboard.to_dict(),
                "render_result": EngineRenderResult(
                    engine_name="duplicate_guard",
                    status="blocked",
                    error=f"Duplicate protection blocked this script before rendering: {reason}",
                ).to_dict(),
                "quality_report": QualityGateReport(
                    overall_status="FAIL",
                    score=0.0,
                    gates=[QualityGateItem(
                        gate="A",
                        name="Story Uniqueness",
                        status="FAIL",
                        details=[reason],
                    )],
                ).to_dict(),
            }

        for sub in ("project", "story", "storyboard", "animation", "assets", "output", "reports"):
            (proj_dir / sub).mkdir(parents=True, exist_ok=True)

        # Write project artifacts
        (proj_dir / "project" / "config.json").write_text(
            json.dumps(brief.to_dict(), indent=2), encoding="utf-8"
        )
        (proj_dir / "project" / "visual_identity.json").write_text(
            json.dumps(visual_identity.to_dict(), indent=2), encoding="utf-8"
        )
        (proj_dir / "project" / "creative_brief.md").write_text(
            f"# {brief.title}\n\n- **Genre**: {brief.genre}\n"
            f"- **Structure**: {brief.narrative_structure}\n"
            f"- **Engine**: `{brief.selected_engine}` ({brief.engine_rationale})\n"
            f"- **Format**: {brief.width}x{brief.height} @ {brief.fps}fps ({brief.target_duration_sec}s)\n",
            encoding="utf-8",
        )
        (proj_dir / "story" / "script.md").write_text(
            "\n\n".join(f"### {s.id} ({s.start}s - {s.end}s) [{s.purpose}]\n{s.narration}" for s in storyboard.scenes),
            encoding="utf-8",
        )
        (proj_dir / "storyboard" / "storyboard.json").write_text(
            json.dumps(storyboard.to_dict(), indent=2), encoding="utf-8"
        )

        production_plan = storyboard.production_plan
        if not isinstance(production_plan, dict):
            raise RuntimeError("Creative planning did not provide a production plan for the shared renderer.")

        engine = create_engine(brief.selected_engine)
        if request.allow_render:
            try:
                render_result = engine.render(proj_dir, brief, visual_identity, storyboard)
            except Exception as exc:
                render_result = EngineRenderResult(
                    engine_name=engine.name,
                    status="error",
                    width=brief.width,
                    height=brief.height,
                    fps=brief.fps,
                    metadata={"auto_debug": {"stage": "engine_render", "exception": type(exc).__name__}},
                    error=f"{engine.display_name} failed: {exc}",
                )
        else:
            prep = engine.prepare_project(proj_dir, brief, visual_identity, storyboard)
            render_result = EngineRenderResult(
                engine_name=engine.name,
                status="prepared",
                width=brief.width,
                height=brief.height,
                fps=brief.fps,
                duration_sec=float(brief.target_duration_sec),
                metadata={"model_plan": production_plan.get("model_plan", []), "engine_artifacts": prep},
            )

        qa_report = run_quality_gates(brief, visual_identity, storyboard, render_result)
        if request.allow_render and render_result.status == "rendered" and qa_report.overall_status == "PASS":
            # Canvas's legacy timeline records its own successful render. Record
            # direct Three.js/Hybrid renders here, while making the operation
            # idempotent for engines that already wrote the same script.
            already_recorded, _ = is_repetitive(brief.title, lines, db_path=self.script_db_path)
            if not already_recorded:
                from src.animation_studio.script_tracker import record_script

                record_script(
                    brief.project_id,
                    render_result.engine_name,
                    brief.title,
                    lines,
                    db_path=self.script_db_path,
                )
        (proj_dir / "reports" / "quality_report.md").write_text(
            render_quality_markdown(qa_report), encoding="utf-8"
        )

        return {
            "status": "completed" if qa_report.overall_status == "PASS" else "quality_failed" if request.allow_render else "prepared",
            "project_id": brief.project_id,
            "project_dir": str(proj_dir),
            "script_dedup": {"repetitive": repetitive, "reason": reason},
            "research_sources": production_plan.get("research_sources", []),
            "story_backend": production_plan.get("generation_backend"),
            "model_plan": production_plan.get("model_plan", []),
            "creative_brief": brief.to_dict(),
            "visual_identity": visual_identity.to_dict(),
            "storyboard": storyboard.to_dict(),
            "render_result": render_result.to_dict(),
            "quality_report": qa_report.to_dict(),
        }
