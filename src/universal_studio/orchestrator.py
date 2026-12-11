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
    record_script,
    seed_from_published_records,
)
from src.config import WORKSPACE_DIR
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

        if request.allow_render:
            from src.video_engine.orchestrator import execute_production_timeline

            try:
                produced = execute_production_timeline(
                    project_id=brief.project_id,
                    plan=production_plan,
                    job_id=f"uavs-{brief.project_id}",
                )
            except Exception as exc:
                produced = {"ok": False, "error": str(exc)}
            internal_qc = produced.get("quality_control") if isinstance(produced.get("quality_control"), dict) else {}
            rendered_ok = bool(produced.get("ok")) and bool(produced.get("file_path"))
            render_result = EngineRenderResult(
                engine_name="video_engine.model_router + Playwright/FFmpeg",
                status="rendered" if rendered_ok else "error",
                output_path=str(produced.get("file_path") or "") if rendered_ok else "",
                width=int(produced.get("width") or brief.width),
                height=int(produced.get("height") or brief.height),
                fps=brief.fps,
                duration_sec=float(produced.get("duration_seconds") or 0),
                metadata={
                    "selected_creative_engine": brief.selected_engine,
                    "generation_backend": production_plan.get("generation_backend"),
                    "model_plan": production_plan.get("model_plan", []),
                    "internal_quality_control": internal_qc,
                    "agent_events": produced.get("agent_events", []),
                    "draft_output_path": str(produced.get("file_path") or "") if not rendered_ok else "",
                },
                error=(
                    "; ".join(internal_qc.get("failures") or [])
                    or str(produced.get("error") or "Production renderer did not pass its internal quality checks.")
                ) if not rendered_ok else "",
            )
        else:
            render_result = EngineRenderResult(
                engine_name="video_engine.model_router (prepared only)",
                status="prepared",
                width=brief.width,
                height=brief.height,
                fps=brief.fps,
                duration_sec=float(brief.target_duration_sec),
                metadata={"model_plan": production_plan.get("model_plan", [])},
            )

        qa_report = run_quality_gates(brief, visual_identity, storyboard, render_result)
        (proj_dir / "reports" / "quality_report.md").write_text(
            render_quality_markdown(qa_report), encoding="utf-8"
        )

        if request.allow_render and render_result.status == "rendered" and qa_report.overall_status == "PASS":
            record_script(brief.project_id, render_result.engine_name, brief.title, lines, db_path=self.script_db_path)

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
