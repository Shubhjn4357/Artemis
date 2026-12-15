"""Director Timeline Bridge to Cpp3DEngine for Create Film (/api/video-projects)."""

from __future__ import annotations

import shutil
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from src.config import OUTPUT_DIR, WORKSPACE_DIR
from src.cpp_3d_styles.catalog import resolve_cpp_style_id
from src.universal_studio.engines.cpp3d_engine import Cpp3DEngine
from src.universal_studio.planner import classify_and_plan
from src.universal_studio.schemas import StudioProjectRequest


def render_timeline_with_cpp3d(
    *,
    project_id: str,
    job_id: str,
    plan: Dict[str, Any],
    shots: List[Any],
    timeline: Any,
    audio_spec: Any,
    ass_path: Path,
    intent: Any,
    bible: Any,
    width: int,
    height: int,
    aspect_ratio: str,
    language: str,
    subs_enabled: bool,
    draft_mode: bool,
    scope: str,
    d_store: Any,
    script_db_path: Optional[Path],
    progress_callback: Optional[Callable[[Dict[str, Any]], None]],
) -> Optional[Dict[str, Any]]:
    """Execute a Create Film timeline via Cpp3DEngine; returns None if C++20 compiler is unavailable."""
    engine = Cpp3DEngine()
    if not engine.is_available():
        return None

    style_raw = str(plan.get("format_type") or plan.get("visual_style") or "cpp_auto").strip()
    cpp_style = resolve_cpp_style_id(style_raw, prompt=str(plan.get("raw_prompt") or plan.get("topic") or ""), genre=intent.story_format)
    req = StudioProjectRequest(
        prompt=str(plan.get("raw_prompt") or plan.get("topic") or "C++ 3D Film"),
        title=str(plan.get("title") or plan.get("topic") or "Artemis C++ 3D Film"),
        platform="youtube_shorts" if aspect_ratio == "9:16" else "youtube",
        aspect_ratio=aspect_ratio,
        duration_sec=int(round(float(timeline.total_duration_sec or plan.get("total_duration_sec") or 30))),
        language=language,
        preferred_engine="cpp3d",
        visual_style_id=style_raw or "cpp_auto",
        project_id=f"film_{project_id}_{job_id}",
    )
    brief, visual_identity, storyboard = classify_and_plan(req, prepared_plan=plan)
    storyboard.project["cpp_style_id"] = cpp_style["style_id"]
    storyboard.project["cpp_auto_vary"] = style_raw.lower() in {"", "auto", "cpp_auto"} or style_raw.lower().startswith("lumreels_")
    storyboard.project["cpp3d_audio_path"] = str(audio_spec.narration_wav_path)
    if subs_enabled and ass_path.is_file():
        storyboard.project["cpp3d_ass_path"] = str(ass_path)

    if progress_callback is not None:
        try:
            progress_callback({"completed_scenes": 0, "total_scenes": len(shots), "current_scene_id": "cpp3d_build", "status": "rendering_cpp3d"})
        except Exception:
            pass

    project_dir = WORKSPACE_DIR / "studio_projects" / brief.project_id
    rendered = engine.render(project_dir, brief, visual_identity, storyboard)
    if rendered.status != "rendered" or not rendered.output_path or not Path(rendered.output_path).is_file():
        return None

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    suffix = "_draft.mp4" if draft_mode else ".mp4"
    out_mp4 = OUTPUT_DIR / f"nexus_{job_id}{suffix}"
    if Path(rendered.output_path).resolve() != out_mp4.resolve():
        shutil.copy2(rendered.output_path, out_mp4)

    model_history = [
        {
            "scene_id": s.scene_id,
            "requested_provider": "cpp3d",
            "actual_engine": "cpp3d_software_rasterizer",
            "model_id": cpp_style["style_id"],
            "fallback_history": [],
        }
        for s in shots
    ]
    clip_records = [
        {
            "ok": True,
            "scene_id": s.scene_id,
            "clip_path": str(out_mp4),
            "engine_used": "cpp3d_software_rasterizer",
            "model_id": cpp_style["style_id"],
            "visibility_state": s.character.visibility_state,
        }
        for s in shots
    ]

    from src.video_engine.audience_analyst import analyze_audience_appeal
    from src.video_engine.quality import run_full_quality_control

    d_store.upsert_run(job_id=job_id, project_id=project_id, state="EXPORT_QA", active_agent="Quality Director")
    qc = run_full_quality_control(
        mp4_path=out_mp4,
        timeline=timeline,
        intent=intent,
        shots=shots,
        bible=bible,
        clip_records=clip_records,
        audio_spec=audio_spec,
    )
    if qc.passed and scope == "full_video" and not draft_mode:
        from src.animation_studio.script_tracker import SCRIPT_DB_PATH, record_script

        record_script(
            project_id,
            "cpp3d_software_rasterizer",
            str(plan.get("topic") or intent.clean_topic),
            [s.narration for s in shots],
            db_path=script_db_path or SCRIPT_DB_PATH,
        )
    d_store.upsert_run(
        job_id=job_id,
        project_id=project_id,
        state="COMPLETED" if qc.passed else "REVISION_REQUIRED",
        active_agent="Executive Producer" if qc.passed else "Quality Director",
    )

    platform = "youtube_shorts" if aspect_ratio == "9:16" else "youtube"
    audience = analyze_audience_appeal(
        intent=intent,
        shots=shots,
        platform=platform,
        character_continuity_score=qc.character_continuity_score,
        audio_sync_passed=qc.audio_sync_passed,
        duration_delta_sec=qc.duration_delta_sec,
    )

    updated_scenes: List[Dict[str, Any]] = []
    for idx, s in enumerate(shots):
        orig = dict(plan.get("scenes", [])[idx]) if idx < len(plan.get("scenes", [])) else {}
        vt = timeline.video_track[idx]
        seg = audio_spec.segments[idx] if idx < len(audio_spec.segments) else None
        updated_scenes.append({
            **orig,
            "scene_index": s.scene_index,
            "scene_id": s.scene_id,
            "start_sec": vt.start_sec,
            "duration_sec": vt.duration_sec,
            "narration": s.narration,
            "caption_text": s.narration,
            "audio_start": seg.audio_start if seg else vt.start_sec,
            "audio_end": seg.audio_end if seg else vt.end_sec,
            "aligned_words": [w.model_dump() for w in seg.words] if seg else [],
            "engine_used": "cpp3d_software_rasterizer",
            "clip_path": str(out_mp4),
        })

    return {
        "ok": qc.passed,
        "draft": draft_mode,
        "file_path": str(out_mp4),
        "duration_seconds": rendered.duration_sec or timeline.total_duration_sec,
        "width": width,
        "height": height,
        "asset_ids": [],
        "master_timeline": timeline.model_dump(),
        "audio_timeline": audio_spec.model_dump(),
        "quality_control": qc.model_dump(),
        "audience_analysis": audience.model_dump(),
        "model_history": model_history,
        "revision_route": None,
        "agent_events": d_store.list_agent_events(project_id),
        "scenes": updated_scenes,
        "render_metadata": rendered.metadata,
    }
