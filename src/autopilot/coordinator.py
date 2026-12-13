"""
Persistent 16-State Automation Job Coordinator for NEXUS Viral Autopilot.
Enforces checkpoints, idempotency keys, kill switch checks, and automatic recovery.
"""

from __future__ import annotations

import json
import uuid
from typing import Any, Dict, Optional

from src.autopilot.discovery import discover_15_candidates
from src.autopilot.learning import get_niche_learning_weights, sync_youtube_performance_snapshots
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
from src.animation_studio.script_tracker import record_script_if_unique
from src.universal_studio import classify_and_plan
from src.universal_studio.schemas import EngineRenderResult, StudioProjectRequest
from src.universal_studio.qa_gates import run_quality_gates
from src.universal_studio.quality_team import (
    apply_quality_repairs,
    run_five_agent_review,
    run_optional_local_coder_diagnosis,
)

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
    rendered_scene_plan = render_meta.get("rendered_scene_plan") if isinstance(render_meta.get("rendered_scene_plan"), list) else []
    creative_plan["render_details"] = {
        "renderer": str(render_meta.get("renderer") or (clean_rows[0]["engine"] if clean_rows else "unknown")),
        "model_usage": str(render_meta.get("model_usage") or "provider_routed"),
        "preview_available": bool(render_meta.get("preview_path") or produced.get("preview_path")),
        "synced_scenes": len(sync_scenes),
        "visual_cue_count": sum(len(scene.get("visual_cues") or []) for scene in sync_scenes if isinstance(scene, dict)),
        "rendered_scene_plan": rendered_scene_plan,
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
    studio_request = None
    if not force_run and not cfg.get("enabled", False):
        return {"status": "paused", "message": "Autopilot Master Switch is OFF."}

    performance_sync: Dict[str, Any] = {"status": "not_attempted", "checked": 0, "updated": 0, "errors": 0}
    try:
        performance_sync = sync_youtube_performance_snapshots(st)
        if performance_sync.get("status") not in {"no_published_youtube_posts", "up_to_date"}:
            st.log_event(
                "LEARN_METRICS_SYNC",
                f"YouTube performance sync: {performance_sync.get('status')} · {performance_sync.get('updated', 0)} updated · {performance_sync.get('errors', 0)} errors.",
                level="warning" if performance_sync.get("errors") or performance_sync.get("status") == "connection_required" else "info",
                payload=performance_sync,
            )
    except Exception as exc:
        # Analytics are optional input to the director; an API outage must not
        # block research, rendering, or publishing.
        performance_sync = {"status": "sync_error", "checked": 0, "updated": 0, "errors": 1}
        st.log_event("LEARN_METRICS_SYNC", f"YouTube analytics unavailable; continuing without new metrics: {exc}", level="warning")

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

    checkpoint: Dict[str, Any] = {"cycle_id": cycle_id, "performance_sync": performance_sync}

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
                "story_mode": (json.loads(queued_opp_row["selected_angle_json"]).get("story_mode") or cfg.get("story_mode") or "auto"),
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
            if len(candidates) < 3 and custom_topic:
                opp_id = f"opp-{uuid.uuid4().hex[:8]}"
                selected_format = str(cfg.get("visual_style_id") or "lumreels_049")
                story_mode = str(cfg.get("story_mode") or "auto")
                selected_angle = {
                    "hook": f"Explore the mystery of: {custom_topic}",
                    "progression": "Concrete first change -> escalating consequence -> reveal -> payoff",
                    "story_mode": story_mode,
                }
                with st._conn() as conn:
                    conn.execute(
                        """INSERT INTO content_opportunities
                        (id, cycle_id, niche_name, topic, selected_format, selected_angle_json, alternatives_json, status, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, 'selected', ?)""",
                        (opp_id, cycle_id, "Custom Direction", custom_topic, selected_format, json.dumps(selected_angle), "[]", utc_now_iso()),
                    )
                opp = {
                    "id": opp_id,
                    "cycle_id": cycle_id,
                    "niche_name": "Custom Direction",
                    "topic": custom_topic,
                    "selected_format": selected_format,
                    "selected_angle": selected_angle,
                    "story_mode": story_mode,
                    "alternatives": [],
                    "expected_duration_sec": int(cfg.get("target_duration_seconds", 42)),
                }
                winner_niche = "Custom Direction"
                winner_obj = {"niche_name": winner_niche, "selected_format": selected_format}
                checkpoint["winner_niche"] = winner_niche
                checkpoint["opportunity_id"] = opp_id
            elif len(candidates) < 3:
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
            else:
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
        story_plan = None
        skipped_topics = []
        recoverable_reason = ""
        for topic_attempt in range(3):
            # Give the same topic bounded, distinct attempts before advancing the queue.
            for repair_attempt in range(2):
                try:
                    story_plan = build_story_plan(st, opp, target_duration=int(cfg.get("target_duration_seconds", 42)))
                    break
                except RuntimeError as exc:
                    reason = str(exc)
                    recoverable = (
                        "Story quality gate rejected the script" in reason
                        or "Duplicate protection blocked this story" in reason
                        or "No configured language model produced a validated topic-specific story" in reason
                    )
                    if not recoverable:
                        raise
                    recoverable_reason = reason
                    if repair_attempt == 0 and "Story quality gate rejected" in reason:
                        angle = dict(opp.get("selected_angle") or {})
                        angle["hook"] = "Rewrite the opening as a concrete, topic-specific 5–24 word curiosity gap. Avoid repeating the headline. Use only supplied evidence; make every later beat answer or deepen the opening question."
                        angle["progression"] = "Repair the failed script while preserving its verified context; make the opening specific, concise, visual, and answerable by the ending."
                        opp["selected_angle"] = angle
                        st.log_event("STORY_REPAIR", f"Repair attempt for {opp['topic'][:90]}: {reason[:220]}", job_id=job_id)
                        continue
                    break
            if story_plan:
                break

            failed_opp = opp
            skipped_topics.append({"topic": failed_opp.get("topic"), "reason": recoverable_reason[:500]})
            with st._conn() as conn:
                conn.execute("UPDATE content_opportunities SET status='superseded' WHERE id=?", (failed_opp["id"],))
                row = conn.execute(
                    "SELECT * FROM content_opportunities WHERE status='queued' AND id<>? ORDER BY created_at ASC, rowid ASC LIMIT 1",
                    (failed_opp["id"],),
                ).fetchone()
                if row:
                    conn.execute("UPDATE content_opportunities SET status='selected' WHERE id=?", (row["id"],))
            if not row:
                break
            opp = {
                "id": row["id"], "cycle_id": row["cycle_id"], "niche_name": row["niche_name"],
                "topic": row["topic"], "selected_format": row["selected_format"],
                "selected_angle": json.loads(row["selected_angle_json"]),
                "story_mode": (json.loads(row["selected_angle_json"]).get("story_mode") or cfg.get("story_mode") or "auto"),
                "alternatives": json.loads(row["alternatives_json"]),
                "expected_duration_sec": int(cfg.get("target_duration_seconds", 42)),
            }
            winner_niche = opp["niche_name"]
            checkpoint.update({"winner_niche": winner_niche, "opportunity_id": opp["id"]})
            checkpoint["creative_plan"].update({"topic": opp["topic"], "generation_status": "retrying_next_topic"})
            _save_job(st, job_id, idem_key, "GENERATE", "running", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])
            st.log_event("STORY_TOPIC_ADVANCED", f"Skipped unusable topic and trying next queued story: {opp['topic'][:90]}", job_id=job_id)

        if not story_plan:
            reason = recoverable_reason or "No queued topic produced a valid story."
            outcome = {"result": "story_topics_skipped", "skipped_topics": skipped_topics, "reason": reason}
            with st._conn() as conn:
                conn.execute(
                    "UPDATE research_cycles SET status='completed', winning_niche=?, summary_json=?, completed_at=? WHERE id=?",
                    (winner_niche, json.dumps(outcome), utc_now_iso(), cycle_id),
                )
            _save_job(
                st, job_id, idem_key, "GENERATE", "skipped", checkpoint,
                cycle_id=cycle_id, opportunity_id=opp["id"], error_detail=reason, completed=True,
            )
            st.log_event("STORY_TOPICS_EXHAUSTED", f"Skipped {len(skipped_topics)} unusable story topic(s); Autopilot cycle completed and will continue next run.", job_id=job_id)
            return {"status": "story_topics_skipped", "cycle_id": cycle_id, "job_id": job_id, "skipped_topics": skipped_topics}
        checkpoint["story_plan_id"] = story_plan["id"]
        configured_skill = str(cfg.get("animation_skill") or "stickman-video-director").strip().lower()
        if configured_skill == "auto":
            topic_l = str(story_plan.get("topic") or "").lower()
            if any(k in topic_l for k in ("rank", "tier", "top ", "best ", "worst ")):
                configured_skill = "ranking-list"
            elif any(k in topic_l for k in ("map", "route", "journey", "travel", "city", "road", "km", "mile")):
                configured_skill = "map-route"
            elif any(k in topic_l for k in ("growth", "chart", "percent", "%", "billion", "million", "revenue", "rate")):
                configured_skill = "graph"
            elif any(k in topic_l for k in ("inside", "how it works", "engine", "chip", "device", "phone", "pump", "build")):
                configured_skill = "breakdown"
            else:
                configured_skill = "stickman-video-director"
        story_plan["animation_skill"] = configured_skill
        from src.universal_studio.engines.stickman_styles import get_stickman_style
        from src.universal_studio.engines.sculta_bridge import get_sculta_status
        stickman_style = get_stickman_style(cfg.get("visual_style_id"))
        story_plan["stickman_style"] = stickman_style
        story_plan["sculta_status"] = get_sculta_status()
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

        # Five specialist agents review every render. A failed attempt is routed
        # through safe targeted repairs and re-rendered; nothing advances to
        # metadata or publishing until all reviews and Gates A-E pass.
        produced: Dict[str, Any] = {}
        qa: Dict[str, Any] = {}
        rubric_95: Dict[str, Any] = {}
        quality_attempts: List[Dict[str, Any]] = []
        max_quality_attempts = 3
        for quality_attempt in range(1, max_quality_attempts + 1):
            if quality_attempt > 1:
                checkpoint["creative_plan"]["actual_scene_engines"] = []
                checkpoint["creative_plan"]["actual_engines"] = []
                checkpoint["creative_plan"]["render_progress"] = {
                    "completed_scenes": 0,
                    "total_scenes": scene_count,
                    "current_scene_id": None,
                    "status": f"repair_render_{quality_attempt}_of_{max_quality_attempts}",
                }
                _save_job(st, job_id, idem_key, "RENDER", "running", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])
            produced = produce_vertical_reel(st, story_plan, job_id=job_id, progress_callback=on_render_progress)
            _record_render_telemetry(checkpoint["creative_plan"], produced)
            _save_job(st, job_id, idem_key, "QUALITY_CHECK", "running", checkpoint, cycle_id=cycle_id, opportunity_id=opp["id"])
            qa = run_automated_qa(st, produced["file_path"], story_plan, produced["asset_ids"])
            rubric_95 = inspect_video_frame_and_audio_95(produced["file_path"], story_plan, qa)

            serialized_gates: Dict[str, Any] | None = None
            universal_pass = False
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
                        metadata=produced.get("render_metadata") if isinstance(produced.get("render_metadata"), dict) else {},
                    ),
                )
                serialized_gates = gate_report.to_dict()
                universal_pass = gate_report.overall_status == "PASS"
                checkpoint["creative_plan"]["quality_status"] = gate_report.overall_status
                checkpoint["creative_plan"]["quality_score"] = gate_report.score
                checkpoint["creative_plan"]["quality_gates"] = serialized_gates["gates"]
                qa["universal_quality"] = serialized_gates
            else:
                checkpoint["creative_plan"]["quality_status"] = "FAIL"
                checkpoint["creative_plan"]["planning_error"] = checkpoint["creative_plan"].get("planning_error") or "Universal creative plan is required for release."

            render_metadata = produced.get("render_metadata") if isinstance(produced.get("render_metadata"), dict) else {}
            review = run_five_agent_review(story_plan, produced["file_path"], qa, serialized_gates, render_metadata)
            review["attempt"] = quality_attempt
            if review["status"] != "PASS" and quality_attempt == 1:
                review = run_optional_local_coder_diagnosis(review, story_plan, produced["file_path"])
            quality_attempts.append(review)
            checkpoint["creative_plan"]["quality_team"] = review
            checkpoint["creative_plan"]["quality_attempt"] = quality_attempt
            qa["quality_team"] = review
            qa["rubric_95"] = rubric_95
            qa["passed"] = bool(qa.get("passed")) and universal_pass and review["status"] == "PASS"
            checkpoint["creative_plan"]["quality_attempts"] = quality_attempts
            _persist_live_render_checkpoint(st, job_id, checkpoint)
            if qa["passed"]:
                break

            if quality_attempt >= max_quality_attempts:
                qa.setdefault("failures", []).append(
                    f"Five-agent quality team did not pass after {max_quality_attempts} render attempts: {', '.join(review.get('failed_roles') or ['cross-review'])}."
                )
                break

            repair_actions = apply_quality_repairs(story_plan, review)
            review["applied_repairs"] = repair_actions
            asset_rights_failed = any(
                check.get("status") == "FAIL"
                for role in review.get("roles", []) if role.get("role") == "Producer"
                for key, check in (role.get("checks") or {}).items() if key == "licensed_assets"
            )
            if not repair_actions or asset_rights_failed:
                qa.setdefault("failures", []).append(
                    "Quality team found no safe automatic repair for the blocking findings; publishing is stopped for manual correction."
                    if not asset_rights_failed else "Asset licensing could not be verified; publishing is stopped and unlicensed assets will not be retried automatically."
                )
                break
            st.log_event(
                "QA_REFINE",
                f"Review attempt {quality_attempt}/{max_quality_attempts} failed; repairs: {', '.join(repair_actions) or 'no safe automatic repair available'}. Re-rendering for independent review.",
                level="warning",
                job_id=job_id,
                payload={"failed_roles": review.get("failed_roles"), "repair_queue": review.get("repair_queue"), "applied_repairs": repair_actions},
            )
            if universal_pass is False and studio_request is not None:
                try:
                    creative_brief, visual_identity, universal_storyboard = classify_and_plan(studio_request, prepared_plan=story_plan)
                except Exception as exc:
                    checkpoint["creative_plan"]["planning_error"] = f"Repair planning failed: {exc}"[:500]
            old_path = str(produced.get("file_path") or "")
            if old_path:
                from pathlib import Path
                try:
                    Path(old_path).unlink(missing_ok=True)
                except OSError:
                    pass

        if qa.get("passed"):
            unique, dedup_reason = record_script_if_unique(
                episode_id=str(story_plan.get("id") or job_id),
                mode="autopilot",
                topic=str(story_plan.get("topic") or opp.get("topic") or ""),
                lines=[
                    str(scene.get("narration") or "")
                    for scene in story_plan.get("scenes", [])
                    if isinstance(scene, dict)
                ],
                allow_topic_reuse=True,
            )
            checkpoint["creative_plan"]["script_history"] = {
                "recorded": unique,
                "status": "recorded" if unique else "duplicate_blocked",
                "reason": dedup_reason,
            }
            if not unique:
                qa["passed"] = False
                qa.setdefault("failures", []).append(
                    f"A concurrent or previously completed run recorded a matching script before delivery: {dedup_reason}"
                )
            _persist_live_render_checkpoint(st, job_id, checkpoint)

        checkpoint["artifact_id"] = produced.get("artifact_id")
        checkpoint["creative_plan"]["quality_attempts"] = quality_attempts
        checkpoint["creative_plan"]["quality_team"] = qa.get("quality_team")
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
                # The artifact remains available for review, but the rejected topic
                # must not be selected again as if it were still pending.
                conn.execute("UPDATE content_opportunities SET status='superseded' WHERE id=?", (opp["id"],))
                conn.execute(
                    "UPDATE research_cycles SET status='failed', summary_json=?, completed_at=? WHERE id=? AND status='running'",
                    (json.dumps({"result": "qa_failed", "failures": qa["failures"], "artifact_id": produced.get("artifact_id"), "topic": opp.get("topic")}), utc_now_iso(), cycle_id),
                )
            st.log_event("QA_TOPIC_ADVANCED", "Quality repair attempts were exhausted; the rejected artifact is retained for review and Autopilot will move on to another topic.", level="warning", job_id=job_id)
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

        if skip_publish:
            publish_status = "skipped_by_request"
        elif not cfg.get("auto_publish", True):
            publish_status = "disabled"
        elif not any(bool(value) for value in (cfg.get("platforms") or {}).values()):
            publish_status = "no_destinations_enabled"
        else:
            destination_statuses = [str(item.get("status") or "unknown") for item in pub_results]
            successful = sum(status == "published" for status in destination_statuses)
            if destination_statuses and successful == len(destination_statuses):
                publish_status = "published"
            elif successful:
                publish_status = "partial"
            elif "deferred_quota" in destination_statuses:
                publish_status = "deferred_quota"
            elif any(status in {"skipped_not_connected", "not_connected"} for status in destination_statuses):
                publish_status = "connection_required"
            elif "unsupported_publish" in destination_statuses:
                publish_status = "publisher_unavailable"
            elif "error" in destination_statuses or "failed" in destination_statuses:
                publish_status = "failed"
            else:
                publish_status = "no_publish_result"
        publish_outcome = {
            "status": publish_status,
            "destinations": [
                {
                    "platform": str(item.get("platform") or "unknown"),
                    "status": str(item.get("status") or "unknown"),
                    "error": str(item.get("error") or "")[:240] or None,
                    "published_url": item.get("published_url"),
                }
                for item in pub_results
            ],
        }
        checkpoint["creative_plan"]["publish_outcome"] = publish_outcome
        st.log_event(
            "PUBLISH_RESULT",
            f"Video production completed; publish outcome: {publish_status}.",
            level="warning" if publish_status in {"failed", "partial", "connection_required", "deferred_quota"} else "info",
            job_id=job_id,
        )

        # Learn only from observed audience data. A completed render is not
        # evidence of 65% retention, so leave the model weights unchanged until
        # platform analytics or a measured performance report arrives.
        st.log_event(
            "LEARN_WAITING_METRICS",
            "Learning uses observed platform metrics only; new YouTube snapshots are polled at the next Autopilot cycle.",
            job_id=job_id,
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
                (winner_niche, json.dumps({"result": "completed", "job_id": job_id, "publish_outcome": publish_outcome, "learning_status": "awaiting_observed_metrics"}), utc_now_iso(), cycle_id),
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
            "publish_outcome": publish_outcome,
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
