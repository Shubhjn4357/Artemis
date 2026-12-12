"""
Persistent 16-State Automation Job Coordinator for NEXUS Viral Autopilot.
Enforces checkpoints, idempotency keys, kill switch checks, and automatic recovery.
"""

from __future__ import annotations

import json
import uuid
from typing import Any, Dict, Optional

from src.autopilot.discovery import discover_15_candidates
from src.autopilot.learning import get_niche_learning_weights, record_performance_snapshot
from src.autopilot.publisher import (
    has_deferred_publications,
    publish_artifact_idempotent,
    published_today_count,
    resume_deferred_publications,
)
from src.autopilot.qa_and_metadata import (
    generate_platform_metadata,
    inspect_video_frame_and_audio_95,
    run_automated_qa,
)
from src.autopilot.store import AutopilotStore, get_autopilot_store, utc_now_iso, verify_storage_capacity
from src.autopilot.story_engine import build_story_plan
from src.autopilot.tournament import run_three_stage_tournament
from src.autopilot.video_producer import produce_vertical_reel
from src.universal_studio import classify_and_plan
from src.universal_studio.schemas import EngineRenderResult, StudioProjectRequest
from src.universal_studio.qa_gates import run_quality_gates

STAGES = [
    "IDLE",
    "DISCOVER",
    "RESEARCH",
    "RANK",
    "SELECT",
    "PLAN",
    "SOURCE",
    "TRANSCRIBE",
    "GENERATE",
    "RENDER",
    "QUALITY_CHECK",
    "METADATA",
    "PUBLISH",
    "VERIFY",
    "LEARN",
    "NEXT_CYCLE",
]


def _save_job(
    store: AutopilotStore,
    job_id: str,
    idem_key: str,
    stage: str,
    status: str,
    checkpoint: Dict[str, Any],
    cycle_id: Optional[str] = None,
    opportunity_id: Optional[str] = None,
    output_ref: Optional[str] = None,
    error_detail: Optional[str] = None,
    completed: bool = False,
) -> None:
    now = utc_now_iso()
    with store._conn() as conn:
        existing = conn.execute("SELECT started_at, attempt_count FROM video_jobs WHERE id=?", (job_id,)).fetchone()
        started = existing["started_at"] if existing else now
        attempts = (int(existing["attempt_count"]) + 1) if existing else 1
        conn.execute(
            """INSERT OR REPLACE INTO video_jobs
            (id, idempotency_key, cycle_id, opportunity_id, stage, status, attempt_count, checkpoint_json, error_detail, retry_eligible, output_ref, started_at, updated_at, completed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                job_id,
                idem_key,
                cycle_id,
                opportunity_id,
                stage,
                status,
                attempts,
                json.dumps(checkpoint),
                error_detail,
                1,
                output_ref,
                started,
                now,
                now if completed else None,
            ),
        )


def _record_render_telemetry(creative_plan: Dict[str, Any], produced: Dict[str, Any]) -> None:
    """Persist the engines that actually rendered scenes, including provider fallbacks."""
    rows = produced.get("model_history") if isinstance(produced.get("model_history"), list) else []
    clean_rows = [
        {
            "scene_id": str(row.get("scene_id") or ""),
            "engine": str(row.get("actual_engine") or row.get("engine_used") or "unknown"),
            "model_id": str(row.get("model_id") or ""),
            "requested_provider": str(row.get("requested_provider") or ""),
            "status": str(row.get("status") or "rendered"),
            "fallback_history": row.get("fallback_history") if isinstance(row.get("fallback_history"), list) else [],
        }
        for row in rows
        if isinstance(row, dict)
    ]
    creative_plan["actual_scene_engines"] = clean_rows
    creative_plan["actual_engines"] = sorted({row["engine"] for row in clean_rows if row["status"] == "rendered"})
    render_meta = produced.get("render_metadata") if isinstance(produced.get("render_metadata"), dict) else {}
    audio_sync = render_meta.get("scene_audio_sync") if isinstance(render_meta.get("scene_audio_sync"), dict) else {}
    sync_scenes = audio_sync.get("scenes") if isinstance(audio_sync.get("scenes"), list) else []
    creative_plan["render_details"] = {
        "renderer": str(render_meta.get("renderer") or (clean_rows[0]["engine"] if clean_rows else "unknown")),
        "model_usage": str(render_meta.get("model_usage") or "provider_routed"),
        "preview_available": bool(render_meta.get("preview_path") or produced.get("preview_path")),
        "synced_scenes": len(sync_scenes),
        "visual_cue_count": sum(len(scene.get("visual_cues") or []) for scene in sync_scenes if isinstance(scene, dict)),
    }
    progress = creative_plan.get("render_progress") if isinstance(creative_plan.get("render_progress"), dict) else {}
    creative_plan["render_progress"] = {
        **progress,
        "completed_scenes": int(progress.get("total_scenes") or len(clean_rows)),
        "status": "assembled",
    }


def _persist_live_render_checkpoint(store: AutopilotStore, job_id: str, checkpoint: Dict[str, Any]) -> None:
    """Update live render telemetry without incrementing the job retry counter."""
    with store._conn() as conn:
        conn.execute(
            "UPDATE video_jobs SET checkpoint_json=?, updated_at=? WHERE id=? AND status='running'",
            (json.dumps(checkpoint), utc_now_iso(), job_id),
        )


def enable_autopilot(store: Optional[AutopilotStore] = None) -> Dict[str, Any]:
    st = store or get_autopilot_store()
    cfg = st.update_config({"enabled": True})
    st.log_event("CONTROL", "Master Switch turned ON; Autopilot enabled.")
    return cfg


def disable_autopilot(store: Optional[AutopilotStore] = None) -> Dict[str, Any]:
    st = store or get_autopilot_store()
    cfg = st.update_config({"enabled": False})
    with st._conn() as conn:
        conn.execute("UPDATE video_jobs SET status='paused' WHERE status IN ('queued', 'running')")
        conn.execute(
            "UPDATE research_cycles SET status='paused', completed_at=? WHERE status='running'",
            (utc_now_iso(),),
        )
    st.log_event("CONTROL", "Master Switch turned OFF; active work checkpointed and queued publishing halted.")
    return cfg


def run_autopilot_cycle(
    store: Optional[AutopilotStore] = None,
    offline_research: bool = False,
    skip_publish: bool = False,
    force_run: bool = False,
) -> Dict[str, Any]:
    """Executes one full checkpointed Research -> Rank -> Story -> Render -> QA -> Metadata -> Publish cycle."""
    st = store or get_autopilot_store()
    cfg = st.get_config()
    if not force_run and not cfg.get("enabled", False):
        return {"status": "paused", "message": "Autopilot Master Switch is OFF."}

    if not skip_publish and cfg.get("auto_publish", True):
        try:
            daily_limit = max(1, int(cfg.get("daily_publish_limit", 1)))
        except (TypeError, ValueError):
            daily_limit = 1
        if published_today_count(st) >= daily_limit:
            st.log_event("QUOTA_WAIT", f"Daily publishing limit reached ({daily_limit}); waiting until the UTC quota reset.")
            return {"status": "quota_wait", "daily_limit": daily_limit, "published_today": published_today_count(st)}
        deferred_results = resume_deferred_publications(st, cfg.get("platforms", {}))
        if any(result.get("status") == "deferred_quota" for result in deferred_results):
            st.log_event("QUOTA_WAIT", "A previously rendered post is still deferred by platform quota; pausing new renders until the next reset.")
            return {"status": "quota_wait", "daily_limit": daily_limit, "published_today": published_today_count(st)}
        if has_deferred_publications(st, cfg.get("platforms", {})):
            st.log_event("QUOTA_WAIT", "Existing QA-passed posts are still waiting for a destination quota; pausing new renders.")
            return {"status": "quota_wait", "daily_limit": daily_limit, "published_today": published_today_count(st)}
        if published_today_count(st) >= daily_limit:
            st.log_event("QUOTA_WAIT", f"Deferred publishing used today's quota ({daily_limit}); waiting until the UTC quota reset.")
            return {"status": "quota_wait", "daily_limit": daily_limit, "published_today": published_today_count(st)}

    storage_check = verify_storage_capacity(min_free_mb=50)
    if not storage_check["sufficient"]:
        st.log_event("STORAGE", "Insufficient writable storage", level="error", payload=storage_check)
        return {"status": "blocked_storage", "storage": storage_check}

    cycle_id = f"cyc-{uuid.uuid4().hex[:8]}"
    job_id = f"job-{uuid.uuid4().hex[:8]}"
    idem_key = f"cycle:{cycle_id}"
    now = utc_now_iso()

    with store._conn() if False else st._conn() as conn:
        conn.execute(
            "INSERT INTO research_cycles (id, status, started_at) VALUES (?, ?, ?)",
            (cycle_id, "running", now),
        )

    checkpoint: Dict[str, Any] = {"cycle_id": cycle_id}

    try:
        # 1. Check if a queued multi-branch opportunity matches current category focus
        research_category = str(cfg.get("research_category") or "").strip().lower()
        custom_topic = str(cfg.get("custom_niche_prompt") or "").strip()
        queued_opp_row = None
        if not custom_topic:
            with st._conn() as conn:
                candidate_row = conn.execute(
                    "SELECT * FROM content_opportunities WHERE status='queued' ORDER BY created_at ASC, rowid ASC LIMIT 1"
                ).fetchone()
                if candidate_row:
                    haystack = f"{candidate_row['niche_name']} {candidate_row['topic']}".lower()
                    if not research_category or research_category in haystack:
                        queued_opp_row = candidate_row
                        conn.execute("UPDATE content_opportunities SET status='selected' WHERE id=?", (queued_opp_row["id"],))
                    else:
                        conn.execute("UPDATE content_opportunities SET status='superseded' WHERE status='queued'")

        if queued_opp_row:
            opp = {
                "id": queued_opp_row["id"],
                "cycle_id": queued_opp_row["cycle_id"],
                "niche_name": queued_opp_row["niche_name"],
                "topic": queued_opp_row["topic"],
                "selected_format": queued_opp_row["selected_format"],
                "selected_angle": json.loads(queued_opp_row["selected_angle_json"]),
                "alternatives": json.loads(queued_opp_row["alternatives_json"]),
                "expected_duration_sec": int(cfg.get("target_duration_seconds", 42)),
            }
            winner_niche = opp["niche_name"]
            winner_obj: Dict[str, Any] = {"niche_name": winner_niche, "selected_format": opp["selected_format"]}
            checkpoint["winner_niche"] = winner_niche
            checkpoint["opportunity_id"] = opp["id"]
            st.log_event("SELECT", f"Picked queued branch topic: {opp['niche_name']} — {opp['topic'][:60]}", job_id=job_id)
        else:
            # DISCOVER + RESEARCH + RANK ALL BRANCHES
            _save_job(st, job_id, idem_key, "DISCOVER", "running", checkpoint, cycle_id=cycle_id)
            st.log_event("DISCOVER", "Discovering candidates across Batches A, B, and C", job_id=job_id)
            candidates = discover_15_candidates(st, cycle_id, offline_mode=offline_research)
            if len(candidates) < 3:
                summary = {"result": "no_fresh_topics", "candidate_count": len(candidates)}
                with st._conn() as conn:
                    conn.execute(
                        "UPDATE research_cycles SET status='completed', summary_json=?, completed_at=? WHERE id=?",
                        (json.dumps(summary), utc_now_iso(), cycle_id),
                    )
                _save_job(
                    st, job_id, idem_key, "DISCOVER", "completed", checkpoint,
                    cycle_id=cycle_id, error_detail="Not enough unseen web topics were found; retrying at the next research interval.", completed=True,
                )
                st.log_event("DISCOVER_EMPTY", "Too few fresh, unseen topics; no story was rendered. The next scheduled cycle will research again.", job_id=job_id)
                return {"status": "no_fresh_topics", "cycle_id": cycle_id, "candidate_count": len(candidates)}

            _save_job(st, job_id, idem_key, "RANK", "running", checkpoint, cycle_id=cycle_id)
            weights = get_niche_learning_weights(st)
            tournament = run_three_stage_tournament(st, cycle_id, candidates, niche_weights=weights)
            opp = tournament["opportunity"]
            winner_obj = tournament["winner"]
            winner_niche = winner_obj["niche_name"]
            checkpoint["winner_niche"] = winner_niche
            checkpoint["opportunity_id"] = opp["id"]
            checkpoint["ranking_summary"] = tournament["stage2_report"]

        # Check kill switch before heavy video generation
        if not force_run and not st.get_config().get("enabled", False):
            _save_job(st, job_id, idem_key, "SELECT", "paused", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])
            with st._conn() as conn:
                conn.execute(
                    "UPDATE research_cycles SET status='paused', completed_at=? WHERE id=? AND status='running'",
                    (utc_now_iso(), cycle_id),
                )
            return {"status": "paused_at_checkpoint", "stage": "SELECT", "cycle_id": cycle_id}

        # 3. PLAN + SOURCE + RENDER
        checkpoint["creative_plan"] = {
            "topic": opp.get("topic"),
            "style": opp.get("selected_format"),
            "production_mode": "story_generation",
            "story_backend": "Selecting an available language model",
            "generation_status": "generating",
        }
        _save_job(st, job_id, idem_key, "GENERATE", "running", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])
        st.log_event("GENERATE", "Writing an original story from the selected research topic.", job_id=job_id)
        try:
            story_plan = build_story_plan(st, opp, target_duration=int(cfg.get("target_duration_seconds", 42)))
        except RuntimeError as exc:
            if "No configured language model produced a validated topic-specific story" in str(exc):
                reason = str(exc)
                with st._conn() as conn:
                    conn.execute(
                        "UPDATE research_cycles SET status='completed', winning_niche=?, summary_json=?, completed_at=? WHERE id=?",
                        (winner_niche, json.dumps({"result": "story_generation_unavailable", "reason": reason}), utc_now_iso(), cycle_id),
                    )
                _save_job(
                    st, job_id, idem_key, "GENERATE", "skipped", checkpoint,
                    cycle_id=cycle_id, opportunity_id=opp["id"], error_detail=reason, completed=True,
                )
                st.log_event("STORY_MODEL_UNAVAILABLE", reason, level="error", job_id=job_id)
                return {"status": "story_generation_unavailable", "cycle_id": cycle_id, "job_id": job_id, "reason": reason}
            if "Duplicate protection blocked this story" not in str(exc):
                raise
            reason = str(exc)
            with st._conn() as conn:
                conn.execute(
                    "UPDATE content_opportunities SET status='superseded' WHERE id=?",
                    (opp["id"],),
                )
                conn.execute(
                    "UPDATE research_cycles SET status='completed', winning_niche=?, summary_json=?, completed_at=? WHERE id=?",
                    (winner_niche, json.dumps({"result": "duplicate_skipped", "reason": reason}), utc_now_iso(), cycle_id),
                )
            _save_job(
                st, job_id, idem_key, "GENERATE", "skipped", checkpoint,
                cycle_id=cycle_id, opportunity_id=opp["id"], error_detail=reason, completed=True,
            )
            st.log_event("DUPLICATE_SKIPPED", f"Skipped repeated topic; it will not render: {reason}", job_id=job_id)
            return {"status": "duplicate_skipped", "cycle_id": cycle_id, "job_id": job_id, "reason": reason}
        checkpoint["story_plan_id"] = story_plan["id"]
        model_plan = story_plan.get("model_plan") if isinstance(story_plan.get("model_plan"), list) else []
        scene_models = sorted({
            str(route.get("selected_provider"))
            for route in model_plan
            if isinstance(route, dict) and route.get("selected_provider")
        })
        checkpoint["creative_plan"] = {
            "topic": story_plan.get("topic"),
            "style": story_plan.get("visual_style") or story_plan.get("format_type"),
            "production_mode": story_plan.get("production_mode"),
            "story_backend": story_plan.get("generation_backend"),
            "requested_video_model": story_plan.get("video_model"),
            "scene_models": scene_models,
            "voice_id": story_plan.get("voice_id"),
            "scene_count": len(story_plan.get("scenes") or []),
            "research_source_count": len(story_plan.get("research_sources") or []),
        }

        # Reuse the already validated story plan: this adds the shared creative brief,
        # visual identity and engine-agnostic storyboard without generating a second script.
        try:
            configured_languages = cfg.get("languages") if isinstance(cfg.get("languages"), list) else ["English"]
            language = str(configured_languages[0] if configured_languages else "English")
            language_code = {"english": "en", "hinglish": "hinglish", "hindi": "hi", "spanish": "es", "french": "fr", "german": "de", "japanese": "ja"}.get(language.lower(), "en")
            aspect_ratio = str(story_plan.get("aspect_ratio") or cfg.get("video_format") or "9:16")
            studio_request = StudioProjectRequest(
                prompt=f"{story_plan.get('topic') or opp.get('topic')}. Story mode: {story_plan.get('story_mode') or cfg.get('story_mode', 'auto')}.",
                title=str(story_plan.get("topic") or opp.get("topic") or "Autopilot story"),
                platform="youtube_shorts" if aspect_ratio == "9:16" else "youtube",
                aspect_ratio=aspect_ratio,
                duration_sec=int(story_plan.get("total_duration_sec") or cfg.get("target_duration_seconds", 42)),
                language=language_code,
                visual_style_id=str(story_plan.get("visual_style") or cfg.get("visual_style_id") or "auto"),
                video_model=str(cfg.get("video_model") or "auto"),
                voice_preference=str(cfg.get("voice_id") or "auto"),
                caption_style_id=str(cfg.get("caption_style_id") or "kinetic_yellow_pop"),
                character_guidance=str(cfg.get("character_guidance") or ""),
                character_preset=str(cfg.get("character_preset") or "paper_billions_hero"),
                negative_prompt=str(cfg.get("negative_prompt") or ""),
                animation_mode=str(cfg.get("animation_mode") or "auto_character_first"),
                project_id=str(story_plan.get("id") or job_id),
            )
            creative_brief, visual_identity, universal_storyboard = classify_and_plan(studio_request, prepared_plan=story_plan)
            checkpoint["creative_plan"]["creative_brief"] = creative_brief.to_dict()
            checkpoint["creative_plan"]["visual_identity"] = visual_identity.to_dict()
            checkpoint["creative_plan"]["storyboard_scene_count"] = len(universal_storyboard.scenes)
            checkpoint["creative_plan"]["planned_engine"] = creative_brief.selected_engine
            checkpoint["creative_plan"]["engine_rationale"] = creative_brief.engine_rationale
        except Exception as exc:
            # A planning failure is visible in telemetry; legacy production can still finish.
            universal_storyboard = None
            creative_brief = None
            visual_identity = None
            checkpoint["creative_plan"]["planning_error"] = str(exc)[:500]

        scene_count = len(story_plan.get("scenes") or [])
        checkpoint["creative_plan"]["render_progress"] = {
            "completed_scenes": 0,
            "total_scenes": scene_count,
            "current_scene_id": None,
            "status": "rendering",
        }
        _save_job(st, job_id, idem_key, "RENDER", "running", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])

        def on_render_progress(progress: Dict[str, Any]) -> None:
            creative_plan = checkpoint["creative_plan"]
            scene_engine = progress.get("scene_engine") if isinstance(progress.get("scene_engine"), dict) else None
            if scene_engine:
                scene_id = str(scene_engine.get("scene_id") or "")
                rows = creative_plan.get("actual_scene_engines") if isinstance(creative_plan.get("actual_scene_engines"), list) else []
                rows = [row for row in rows if not (isinstance(row, dict) and str(row.get("scene_id") or "") == scene_id)]
                rows.append({
                    "scene_id": scene_id,
                    "engine": str(scene_engine.get("actual_engine") or scene_engine.get("engine_used") or "unknown"),
                    "model_id": str(scene_engine.get("model_id") or ""),
                    "requested_provider": str(scene_engine.get("requested_provider") or ""),
                    "status": str(scene_engine.get("status") or "rendered"),
                    "fallback_history": scene_engine.get("fallback_history") if isinstance(scene_engine.get("fallback_history"), list) else [],
                })
                creative_plan["actual_scene_engines"] = rows
                creative_plan["actual_engines"] = sorted({row["engine"] for row in rows if row.get("status") == "rendered"})
            creative_plan["render_progress"] = {
                "completed_scenes": int(progress.get("completed_scenes") or 0),
                "total_scenes": int(progress.get("total_scenes") or scene_count),
                "current_scene_id": progress.get("current_scene_id"),
                "status": str(progress.get("status") or "rendering"),
            }
            _persist_live_render_checkpoint(st, job_id, checkpoint)

        produced = produce_vertical_reel(st, story_plan, job_id=job_id, progress_callback=on_render_progress)
        checkpoint["artifact_id"] = produced["artifact_id"]
        _record_render_telemetry(checkpoint["creative_plan"], produced)

        # 4. QUALITY_CHECK + 9.5/10 Iterative Self-Healing Loop
        _save_job(st, job_id, idem_key, "QUALITY_CHECK", "running", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])
        qa = run_automated_qa(st, produced["file_path"], story_plan, produced["asset_ids"])
        rubric_95 = inspect_video_frame_and_audio_95(produced["file_path"], story_plan, qa)
        if not rubric_95["passed_95"]:
            st.log_event("QA_REFINE", f"Score {rubric_95['overall_10']}/10 < 9.5; applying fixes {rubric_95['fixes_needed']}", job_id=job_id)
            story_plan["max_words_per_beat"] = 2
            checkpoint["creative_plan"]["actual_scene_engines"] = []
            checkpoint["creative_plan"]["actual_engines"] = []
            checkpoint["creative_plan"]["render_progress"] = {
                "completed_scenes": 0,
                "total_scenes": scene_count,
                "current_scene_id": None,
                "status": "refining_render",
            }
            _save_job(st, job_id, idem_key, "RENDER", "running", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])
            produced = produce_vertical_reel(st, story_plan, job_id=job_id, progress_callback=on_render_progress)
            checkpoint["artifact_id"] = produced["artifact_id"]
            _record_render_telemetry(checkpoint["creative_plan"], produced)
            _save_job(st, job_id, idem_key, "QUALITY_CHECK", "running", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])
            qa = run_automated_qa(st, produced["file_path"], story_plan, produced["asset_ids"])
            rubric_95 = inspect_video_frame_and_audio_95(produced["file_path"], story_plan, qa)
        if universal_storyboard and creative_brief and visual_identity:
            gate_report = run_quality_gates(
                creative_brief,
                visual_identity,
                universal_storyboard,
                EngineRenderResult(
                    engine_name=", ".join(checkpoint["creative_plan"].get("actual_engines") or [creative_brief.selected_engine]),
                    status="rendered",
                    output_path=str(produced["file_path"]),
                    duration_sec=float(produced.get("duration_seconds") or 0),
                    width=int(produced.get("width") or 0),
                    height=int(produced.get("height") or 0),
                    fps=creative_brief.fps,
                ),
            )
            serialized_gates = gate_report.to_dict()
            checkpoint["creative_plan"]["quality_status"] = gate_report.overall_status
            checkpoint["creative_plan"]["quality_score"] = gate_report.score
            checkpoint["creative_plan"]["quality_gates"] = serialized_gates["gates"]
            qa["universal_quality"] = serialized_gates
            if gate_report.overall_status != "PASS":
                qa["passed"] = False
                qa.setdefault("failures", []).append(
                    f"Universal quality gates: {gate_report.overall_status} ({gate_report.score}/10)"
                )
            _persist_live_render_checkpoint(st, job_id, checkpoint)
        qa["rubric_95"] = rubric_95
        metadata = generate_platform_metadata(story_plan)

        with st._conn() as conn:
            conn.execute(
                """INSERT INTO video_artifacts
                (id, job_id, file_path, width, height, duration_seconds, qa_passed, qa_report_json, metadata_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    produced["artifact_id"],
                    job_id,
                    produced["file_path"],
                    produced["width"],
                    produced["height"],
                    produced["duration_seconds"],
                    1 if qa["passed"] else 0,
                    json.dumps(qa),
                    json.dumps(metadata),
                    utc_now_iso(),
                ),
            )

        if not qa["passed"]:
            _save_job(st, job_id, idem_key, "QUALITY_CHECK", "failed", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"], error_detail="; ".join(qa["failures"]))
            with st._conn() as conn:
                conn.execute(
                    "UPDATE research_cycles SET status='failed', summary_json=?, completed_at=? WHERE id=? AND status='running'",
                    (json.dumps({"result": "qa_failed", "failures": qa["failures"]}), utc_now_iso(), cycle_id),
                )
            return {"status": "qa_failed", "qa": qa, "job_id": job_id}

        # The master switch may be turned off while a long render is in progress.
        # Keep its finished artifact, but never publish it after the operator pauses Autopilot.
        if not force_run and not st.get_config().get("enabled", False):
            _save_job(st, job_id, idem_key, "PUBLISH", "paused", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])
            with st._conn() as conn:
                conn.execute(
                    "UPDATE research_cycles SET status='paused', completed_at=? WHERE id=? AND status='running'",
                    (utc_now_iso(), cycle_id),
                )
            return {"status": "paused_at_checkpoint", "stage": "PUBLISH", "cycle_id": cycle_id, "job_id": job_id}

        # 5. PUBLISH (only if enabled & auto_publish & not skipped)
        pub_results = []
        if not skip_publish and cfg.get("auto_publish", True):
            _save_job(st, job_id, idem_key, "PUBLISH", "running", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])
            pub_results = publish_artifact_idempotent(
                st,
                artifact_id=produced["artifact_id"],
                file_path=produced["file_path"],
                metadata=metadata,
                platforms=cfg.get("platforms", {}),
                force_publish=force_run,
            )

        # 6. LEARN + COMPLETE
        record_performance_snapshot(
            st,
            niche_name=winner_niche,
            hook_type="curiosity_gap",
            video_format=opp["selected_format"],
            platform="internal_baseline",
            retention_pct=65.0,
        )
        _save_job(
            st,
            job_id,
            idem_key,
            "NEXT_CYCLE",
            "completed",
            checkpoint,
            cycle_id=cycle_id,
            opportunity_id=opp["id"],
            output_ref=produced["file_path"],
            completed=True,
        )
        with st._conn() as conn:
            conn.execute(
                "UPDATE research_cycles SET status='completed', winning_niche=?, summary_json=?, completed_at=? WHERE id=? AND status='running'",
                (winner_niche, json.dumps({"result": "completed", "job_id": job_id}), utc_now_iso(), cycle_id),
            )
        st.log_event("NEXT_CYCLE", f"Cycle completed for {winner_niche}", job_id=job_id)
        return {
            "status": "completed",
            "cycle_id": cycle_id,
            "job_id": job_id,
            "winner": winner_obj,
            "opportunity": opp,
            "artifact": produced,
            "qa": qa,
            "metadata": metadata,
            "publishing": pub_results,
        }
    except Exception as exc:
        creative_plan = checkpoint.get("creative_plan")
        if isinstance(creative_plan, dict) and isinstance(creative_plan.get("render_progress"), dict):
            creative_plan["render_progress"]["status"] = "failed"
        _save_job(st, job_id, idem_key, "FAILED", "failed", checkpoint, cycle_id=cycle_id, error_detail=str(exc))
        with st._conn() as conn:
            conn.execute(
                "UPDATE research_cycles SET status='failed', summary_json=?, completed_at=? WHERE id=? AND status='running'",
                (json.dumps({"result": "failed", "error": str(exc)}), utc_now_iso(), cycle_id),
            )
        st.log_event("ERROR", str(exc), level="error", job_id=job_id)
        raise
