"""
UniversalVideoStudio Orchestrator (UAVS-001).
Coordinates project analysis, creative brief, visual identity, storyboard, engine selection,
script deduplication, engine preparation/rendering, and Quality Gates A-E.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict

from src.animation_studio.script_tracker import SCRIPT_DB_PATH, is_repetitive, record_script
from src.config import WORKSPACE_DIR
from src.universal_studio.engines import create_engine
from src.universal_studio.planner import classify_and_plan
from src.universal_studio.qa_gates import render_quality_markdown, run_quality_gates
from src.universal_studio.schemas import StudioProjectRequest


class UniversalVideoStudio:
    """Autonomous multi-engine video production orchestrator."""

    def __init__(self, workspace_root: Path | None = None, script_db_path: Path | None = None) -> None:
        self.projects_root = (workspace_root or WORKSPACE_DIR) / "studio_projects"
        self.projects_root.mkdir(parents=True, exist_ok=True)
        self.script_db_path = script_db_path or SCRIPT_DB_PATH

    def produce(self, request: StudioProjectRequest) -> Dict[str, Any]:
        """Execute UAVS-001 pipeline and return structured project + QA bundle."""
        brief, visual_identity, storyboard = classify_and_plan(request)
        proj_dir = self.projects_root / brief.project_id
        for sub in ("project", "story", "storyboard", "animation", "assets", "output", "reports"):
            (proj_dir / sub).mkdir(parents=True, exist_ok=True)

        lines = [s.narration for s in storyboard.scenes]
        repetitive, reason = is_repetitive(brief.title, lines, db_path=self.script_db_path)
        if not repetitive:
            record_script(brief.project_id, brief.selected_engine, brief.title, lines, db_path=self.script_db_path)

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

        engine = create_engine(brief.selected_engine)
        if request.allow_render:
            render_result = engine.render(proj_dir, brief, visual_identity, storyboard)
        else:
            prep = engine.prepare_project(proj_dir, brief, visual_identity, storyboard)
            from src.universal_studio.schemas import EngineRenderResult
            render_result = EngineRenderResult(
                engine_name=engine.name,
                status="prepared",
                width=brief.width,
                height=brief.height,
                fps=brief.fps,
                duration_sec=float(brief.target_duration_sec),
                metadata=prep,
            )

        qa_report = run_quality_gates(brief, visual_identity, storyboard, render_result)
        (proj_dir / "reports" / "quality_report.md").write_text(
            render_quality_markdown(qa_report), encoding="utf-8"
        )

        return {
            "project_id": brief.project_id,
            "project_dir": str(proj_dir),
            "script_dedup": {"repetitive": repetitive, "reason": reason},
            "creative_brief": brief.to_dict(),
            "visual_identity": visual_identity.to_dict(),
            "storyboard": storyboard.to_dict(),
            "render_result": render_result.to_dict(),
            "quality_report": qa_report.to_dict(),
        }
