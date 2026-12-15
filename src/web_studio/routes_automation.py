"""
FastAPI Router for NEXUS Viral Autopilot (/api/automation/*).
"""

from __future__ import annotations

import json
import os
import threading
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel

from src.autopilot.coordinator import disable_autopilot, enable_autopilot, run_autopilot_cycle
from src.autopilot.learning import get_performance_summary, record_performance_snapshot
from src.autopilot.models_orchestrator import benchmark_installed_models, get_models_health
from src.autopilot.store import get_autopilot_store, verify_storage_capacity
from src.social_hub.oauth_registry import CONNECTIONS_FILE, _read_json, _write_json
from src.web_studio.api_responses import api_success

automation_router = APIRouter(prefix="/api/automation", tags=["automation"])

_cycle_lock = threading.Lock()
_cycle_running = False
_cycle_wake = threading.Event()
_next_cycle_at: Optional[str] = None
_cycle_wait_reason = ""
_cycle_activity = ""
_MAX_DUPLICATE_TOPIC_RETRIES = 5
_MAX_QUALITY_TOPIC_RETRIES = 5
_runtime_instance_id = uuid.uuid4().hex[:12]
_runtime_started_at = datetime.now(timezone.utc)
_runtime_started_monotonic = time.monotonic()


def _run_cycle_bg(
    offline_research: bool = False,
    skip_publish: bool = False,
    continuous: bool = True,
    initial_delay_seconds: float = 0,
    preclaimed: bool = False,
) -> None:
    global _cycle_running, _next_cycle_at, _cycle_wait_reason, _cycle_activity
    duplicate_topic_retries = 0
    quality_topic_retries = 0
    consecutive_failure_retries = 0
    with _cycle_lock:
        if _cycle_running and not preclaimed:
            return
        _cycle_running = True
        _cycle_wake.clear()
        _cycle_activity = "Starting Autopilot"
    try:
        if continuous and initial_delay_seconds > 0:
            store = get_autopilot_store()
            if not store.get_config().get("enabled", False):
                return
            delay_minutes = max(1, round(initial_delay_seconds / 60))
            resume_at = datetime.now(timezone.utc) + timedelta(seconds=initial_delay_seconds)
            _cycle_wait_reason = "research_interval"
            _cycle_activity = f"Waiting for configured research interval ({delay_minutes} minute(s))"
            _next_cycle_at = resume_at.isoformat()
            store.log_event("SCHEDULE", f"Autopilot resume delayed {delay_minutes} minute(s) to honor its research interval.")
            if _cycle_wake.wait(timeout=initial_delay_seconds):
                return
            _cycle_wait_reason = ""
            _next_cycle_at = None
            _cycle_activity = "Resuming Autopilot after its configured interval"
        while True:
            store = get_autopilot_store()
            cfg = store.get_config()
            if continuous and not cfg.get("enabled", False):
                break
            try:
                _cycle_activity = "Running research and production cycle"
                res = run_autopilot_cycle(store, offline_research=offline_research, skip_publish=skip_publish, force_run=(not continuous))
                if res.get("status") == "duplicate_skipped" and continuous:
                    duplicate_topic_retries += 1
                    if duplicate_topic_retries <= _MAX_DUPLICATE_TOPIC_RETRIES:
                        _cycle_activity = "Skipping duplicate and advancing to another topic"
                        store.log_event(
                            "DUPLICATE_RETRY",
                            f"A repeated topic was skipped; trying another queued opportunity ({duplicate_topic_retries}/{_MAX_DUPLICATE_TOPIC_RETRIES}).",
                        )
                        continue
                    store.log_event(
                        "DUPLICATE_RETRY_LIMIT",
                        "Repeated topics exhausted the bounded retry batch; the next normal research interval will refresh candidates.",
                        level="warning",
                    )
                elif res.get("status") == "qa_failed" and continuous:
                    quality_topic_retries += 1
                    if quality_topic_retries <= _MAX_QUALITY_TOPIC_RETRIES:
                        _cycle_activity = "Quality repair attempts exhausted; advancing to another topic"
                        store.log_event(
                            "QA_TOPIC_RETRY",
                            f"Rendered artifact failed quality review; trying another queued topic ({quality_topic_retries}/{_MAX_QUALITY_TOPIC_RETRIES}).",
                            level="warning",
                        )
                        continue
                    store.log_event(
                        "QA_TOPIC_RETRY_LIMIT",
                        "The bounded batch of alternate topics also failed quality review; the next normal research interval will refresh candidates.",
                        level="warning",
                    )
                elif res.get("status") == "completed":
                    _cycle_activity = "Cycle complete"
                    duplicate_topic_retries = 0
                    quality_topic_retries = 0
                    consecutive_failure_retries = 0
                if res.get("status") == "quota_wait" and continuous:
                    now = datetime.now(timezone.utc)
                    next_reset = datetime.combine(now.date() + timedelta(days=1), datetime.min.time(), tzinfo=timezone.utc)
                    wait_seconds = max(1.0, (next_reset - now).total_seconds())
                    _cycle_wait_reason = "quota"
                    _cycle_activity = "Waiting for publishing quota reset"
                    _next_cycle_at = next_reset.isoformat()
                    store.log_event("SCHEDULE", f"Daily publishing cap reached; next Autopilot cycle at {next_reset.isoformat()}.")
                    if _cycle_wake.wait(timeout=wait_seconds):
                        break
                    _cycle_wait_reason = ""
                    _next_cycle_at = None
                    continue
                if res.get("status") not in ("completed", "duplicate_skipped", "no_fresh_topics", "story_generation_unavailable", "story_topics_skipped", "qa_failed", "blocked_storage"):
                    break
                if res.get("status") == "story_topics_skipped":
                    _cycle_activity = "Story batch exhausted; waiting for the next research cycle"
            except Exception as exc:
                store.log_event("LOOP_ERROR", f"Cycle failed; Autopilot will retry automatically: {exc}", level="error")
                if not continuous or not store.get_config().get("enabled", False):
                    break
                consecutive_failure_retries += 1
                retry_seconds = min(6 * 3600, 5 * 60 * (2 ** min(consecutive_failure_retries - 1, 6)))
                retry_at = datetime.now(timezone.utc) + timedelta(seconds=retry_seconds)
                _cycle_wait_reason = "error_retry"
                _cycle_activity = "Recovering from a cycle error"
                _next_cycle_at = retry_at.isoformat()
                store.log_event("SCHEDULE", f"Automatic recovery retry {consecutive_failure_retries} scheduled for {retry_at.isoformat()}.", level="warning")
                if _cycle_wake.wait(timeout=retry_seconds):
                    break
                _cycle_wait_reason = ""
                _next_cycle_at = None
                continue
            if not continuous or _cycle_wake.is_set():
                break
            if res.get("status") in ("qa_failed", "story_topics_skipped", "no_fresh_topics"):
                wait_seconds = 15 * 60
                store.log_event("SCHEDULE", "Batch did not complete; scheduling recovery research cycle in 15 minute(s).", level="warning")
                _cycle_wait_reason = "recovery_cooldown"
                _cycle_activity = "Waiting 15m before retrying research cycle"
                _next_cycle_at = (datetime.now(timezone.utc) + timedelta(seconds=wait_seconds)).isoformat()
                if _cycle_wake.wait(timeout=wait_seconds):
                    break
                _cycle_wait_reason = ""
                _next_cycle_at = None
                duplicate_topic_retries = 0
                quality_topic_retries = 0
                continue
            try:
                interval_hours = int(cfg.get("research_interval_hours") or 6)
            except (TypeError, ValueError):
                interval_hours = 6
            interval_hours = max(1, min(168, interval_hours))
            store.log_event("SCHEDULE", f"Next automatic research cycle in {interval_hours} hour(s).")
            _cycle_wait_reason = "research_interval"
            _cycle_activity = "Waiting for configured research interval"
            _next_cycle_at = (datetime.now(timezone.utc) + timedelta(hours=interval_hours)).isoformat()
            if _cycle_wake.wait(timeout=interval_hours * 3600):
                break
            _cycle_wait_reason = ""
            _next_cycle_at = None
            duplicate_topic_retries = 0
            quality_topic_retries = 0
    finally:
        with _cycle_lock:
            _cycle_running = False
            _cycle_wait_reason = ""
            _next_cycle_at = None
            _cycle_activity = "Cycle worker stopped"


def _start_cycle_worker(**kwargs: Any) -> bool:
    """Claim the singleton worker synchronously before scheduling its thread."""
    global _cycle_running, _cycle_activity
    with _cycle_lock:
        if _cycle_running:
            return False
        _cycle_running = True
        _cycle_activity = "Starting Autopilot"
    try:
        threading.Thread(
            target=_run_cycle_bg,
            kwargs={**kwargs, "preclaimed": True},
            daemon=True,
        ).start()
        return True
    except Exception:
        with _cycle_lock:
            _cycle_running = False
            _cycle_activity = "Cycle worker failed to start"
        raise


def resume_autopilot_if_enabled() -> bool:
    """Automatically resume autopilot cycle on server startup/redeploy if automation is enabled."""
    store = get_autopilot_store()
    cfg = store.get_config()
    if not cfg.get("enabled"):
        return False
    try:
        interval_hours = int(cfg.get("research_interval_hours") or 6)
    except (TypeError, ValueError):
        interval_hours = 6
    interval_hours = max(1, min(168, interval_hours))
    recovered_job = None
    # Serialize startup recovery with API-triggered run-once/enable requests.
    # A running DB row without this process's claimed worker is stale.
    with _cycle_lock:
        if _cycle_running:
            return False
        with store._conn() as conn:
            last_job = conn.execute(
                "SELECT id, cycle_id, stage, status, updated_at FROM video_jobs ORDER BY updated_at DESC LIMIT 1"
            ).fetchone()
            if last_job and str(last_job["status"] or "").lower() == "running":
                # A process restart destroys any in-memory renderer. Preserve
                # its checkpoint before allowing a new API or startup worker.
                restarted_at = datetime.now(timezone.utc).isoformat()
                conn.execute(
                    "UPDATE video_jobs SET stage='PAUSED', status='paused', error_detail=COALESCE(error_detail, 'Backend restarted during this stage; checkpoint preserved and Autopilot will start a fresh cycle.'), updated_at=?, completed_at=? WHERE id=? AND status='running'",
                    (restarted_at, restarted_at, last_job["id"]),
                )
                if last_job["cycle_id"]:
                    conn.execute(
                        "UPDATE research_cycles SET status='paused', completed_at=? WHERE id=? AND status='running'",
                        (restarted_at, last_job["cycle_id"]),
                    )
                recovered_job = dict(last_job)
    delay_seconds = 0.0
    if recovered_job:
        store.log_event(
            "RECOVERY_RESTART",
            f"Backend restarted during {str(recovered_job['stage'] or 'an active stage')}; checkpoint preserved and a fresh Autopilot cycle will start immediately.",
            level="warning",
            job_id=str(recovered_job["id"]),
        )
    elif last_job and last_job["updated_at"]:
        try:
            last_attempt = datetime.fromisoformat(str(last_job["updated_at"]).replace("Z", "+00:00"))
            if last_attempt.tzinfo is None:
                last_attempt = last_attempt.replace(tzinfo=timezone.utc)
            elapsed = (datetime.now(timezone.utc) - last_attempt.astimezone(timezone.utc)).total_seconds()
            delay_seconds = max(0.0, interval_hours * 3600 - elapsed)
        except (TypeError, ValueError):
            delay_seconds = 0.0
    if delay_seconds > 0:
        store.log_event("SYSTEM", "Autopilot enabled on startup; resuming after its configured interval.")
    elif not last_job or str(last_job["status"] or "").lower() != "running":
        store.log_event("SYSTEM", "Autopilot enabled on startup; starting its next research cycle now.")
    return _start_cycle_worker(offline_research=False, skip_publish=False, initial_delay_seconds=delay_seconds)


class ConfigPatchRequest(BaseModel):
    research_enabled: Optional[bool] = None
    content_generation_enabled: Optional[bool] = None
    auto_publish: Optional[bool] = None
    daily_publish_limit: Optional[int] = None
    target_duration_seconds: Optional[int] = None
    video_format: Optional[str] = None
    languages: Optional[List[str]] = None
    visual_style_id: Optional[str] = None
    voice_id: Optional[str] = None
    caption_style_id: Optional[str] = None
    accent_color: Optional[str] = None
    pacing_mode: Optional[str] = None
    camera_override: Optional[str] = None
    research_category: Optional[str] = None
    story_mode: Optional[str] = None
    custom_niche_prompt: Optional[str] = None
    character_guidance: Optional[str] = None
    animation_mode: Optional[str] = None
    video_model: Optional[str] = None
    character_preset: Optional[str] = None
    negative_prompt: Optional[str] = None
    opuscar_style: Optional[str] = None
    render_mode: Optional[str] = None
    agent_target: Optional[str] = None
    style_customizations: Optional[Dict[str, Any]] = None
    research_interval_hours: Optional[int] = None
    platforms: Optional[Dict[str, bool]] = None


class PerformancePostRequest(BaseModel):
    niche_name: str
    hook_type: str = "curiosity_gap"
    video_format: str = "viral_explainer"
    platform: str = "youtube"
    views: int = 0
    retention_pct: float = 50.0
    shares: int = 0
    saves: int = 0


class SyncConnectionItem(BaseModel):
    platform: str
    username: str = ""
    account_id: str = ""
    access_token: str = ""
    refresh_token: str = ""
    api_base: str = ""


class SyncTokensRequest(BaseModel):
    connections: List[SyncConnectionItem] = []
    google_client_id: str = ""
    google_client_secret: str = ""
    youtube_api_key: str = ""
    pixabay_api_key: str = ""


def _derive_ui_status(enabled: bool, latest_job: Optional[Dict[str, Any]]) -> str:
    if not enabled:
        return "Paused"
    if not latest_job or latest_job.get("status") != "running":
        return "Idle (Armed)" if enabled else "Paused"
    stage = str(latest_job.get("stage", "")).upper()
    if stage in ("DISCOVER", "RESEARCH", "RANK", "SELECT"):
        return "Researching"
    if stage in ("PLAN", "SOURCE", "TRANSCRIBE", "GENERATE", "RENDER", "QUALITY_CHECK", "METADATA"):
        return "Creating"
    if stage in ("PUBLISH", "VERIFY"):
        return "Publishing"
    return "Researching"


@automation_router.get("/status")
async def get_automation_status():
    store = get_autopilot_store()
    cfg = store.get_config()
    if not cfg.get("enabled", False) and not _cycle_running:
        # Recover status left mid-cycle by a worker restart while the master switch is off.
        with store._conn() as conn:
            conn.execute(
                "UPDATE research_cycles SET status='paused', completed_at=? WHERE status='running'",
                (datetime.now(timezone.utc).isoformat(),),
            )
            conn.execute(
                "UPDATE video_jobs SET stage='PAUSED', status='paused', error_detail=COALESCE(error_detail, 'Backend restarted while this job was active; it needs a new cycle to resume.'), completed_at=? WHERE status='running'",
                (datetime.now(timezone.utc).isoformat(),),
            )
    with store._conn() as conn:
        job_row = conn.execute("SELECT * FROM video_jobs ORDER BY updated_at DESC LIMIT 1").fetchone()
        cycle_row = conn.execute("SELECT * FROM research_cycles ORDER BY started_at DESC LIMIT 1").fetchone()
        art_row = conn.execute("SELECT * FROM video_artifacts ORDER BY created_at DESC LIMIT 1").fetchone()
        published_today = conn.execute(
            "SELECT COUNT(*) FROM publishing_jobs WHERE status='published' AND date(updated_at)=date('now')"
        ).fetchone()[0]
    latest_job = dict(job_row) if job_row else None
    latest_cycle = dict(cycle_row) if cycle_row else None
    latest_artifact = dict(art_row) if art_row else None
    interrupted_checkpoint = False
    if latest_job and str(latest_job.get("status") or "").lower() == "running":
        try:
            job_updated = datetime.fromisoformat(str(latest_job.get("updated_at") or "").replace("Z", "+00:00"))
            if job_updated.tzinfo is None:
                job_updated = job_updated.replace(tzinfo=timezone.utc)
            interrupted_checkpoint = job_updated < _runtime_started_at
        except (TypeError, ValueError):
            interrupted_checkpoint = True
    live_pipeline = None
    if latest_job:
        try:
            checkpoint = json.loads(str(latest_job.get("checkpoint_json") or "{}"))
            live_pipeline = {
                "job_id": latest_job.get("id"),
                "stage": latest_job.get("stage"),
                "status": latest_job.get("status"),
                "updated_at": latest_job.get("updated_at"),
                "error_detail": latest_job.get("error_detail"),
                "creative_plan": checkpoint.get("creative_plan") if isinstance(checkpoint, dict) else None,
            }
        except (TypeError, ValueError):
            live_pipeline = {
                "job_id": latest_job.get("id"),
                "stage": latest_job.get("stage"),
                "status": latest_job.get("status"),
                "updated_at": latest_job.get("updated_at"),
                "error_detail": latest_job.get("error_detail"),
                "creative_plan": None,
            }
    if latest_artifact and latest_artifact.get("file_path"):
        from pathlib import Path as _Path
        from src.asset_retention import compute_expiry_iso
        fpath = _Path(str(latest_artifact["file_path"]))
        fname = fpath.name
        exists_ok = fpath.exists() and not bool(latest_artifact.get("asset_deleted"))
        latest_artifact["asset_deleted"] = not exists_ok
        latest_artifact["expires_at"] = compute_expiry_iso(latest_artifact.get("created_at"))
        if exists_ok:
            latest_artifact["preview_url"] = f"/api/media/{fname}"
        else:
            latest_artifact["preview_url"] = None
            latest_artifact["asset_deleted_reason"] = (
                latest_artifact.get("asset_deleted_reason")
                or "Automatically deleted after 48 hours for storage cleanup."
            )
    ui_status = (
        "Waiting for quota reset" if _cycle_wait_reason == "quota"
        else "Retrying after error" if _cycle_wait_reason == "error_retry"
        else "Waiting for research interval" if _cycle_wait_reason == "research_interval"
        else "Recovering interrupted run" if interrupted_checkpoint
        else "Recovering" if _cycle_running and latest_job and latest_job.get("status") != "running"
        else _derive_ui_status(bool(cfg.get("enabled")), latest_job)
    )
    from src.web_studio.service import get_system_telemetry
    return api_success(
        {
            "config": cfg,
            "ui_status": ui_status,
            "cycle_running": _cycle_running,
            "cycle_activity": _cycle_activity if _cycle_running else (
                "Recovering an interrupted checkpoint" if interrupted_checkpoint
                else "Idle until next scheduled run" if cfg.get("enabled") else "Paused"
            ),
            # A scheduler thread remains alive while sleeping for the next quota
            # reset/research interval. That is not an active video or publish job.
            "cycle_processing": bool(_cycle_running and not _cycle_wait_reason and not interrupted_checkpoint),
            "runtime": {
                "instance_id": _runtime_instance_id,
                "pid": os.getpid(),
                "started_at": _runtime_started_at.isoformat(),
                "uptime_seconds": max(0, int(time.monotonic() - _runtime_started_monotonic)),
            },
            "schedule": {"next_run_at": _next_cycle_at, "reason": _cycle_wait_reason or None},
            "latest_job": latest_job,
            "live_pipeline": live_pipeline,
            "latest_cycle": latest_cycle,
            "latest_artifact": latest_artifact,
            "telemetry": get_system_telemetry(),
            "publishing_quota": {
                "daily_limit": max(1, int(cfg.get("daily_publish_limit") or 1)),
                "published_today": int(published_today),
                "remaining_today": max(0, max(1, int(cfg.get("daily_publish_limit") or 1)) - int(published_today)),
            },
            "storage": verify_storage_capacity(min_free_mb=50),
        }
    )


@automation_router.patch("/config")
@automation_router.post("/configure")
async def patch_automation_config(req: ConfigPatchRequest):
    store = get_autopilot_store()
    prev = store.get_config()
    patch = {k: v for k, v in req.model_dump().items() if v is not None}
    if "story_mode" in patch and patch["story_mode"] not in {"auto", "real_story", "original_fiction", "fantasy"}:
        raise HTTPException(status_code=422, detail="story_mode must be auto, real_story, original_fiction, or fantasy")
    cfg = store.update_config(patch)
    if (
        ("research_category" in patch and str(patch["research_category"]).strip() != str(prev.get("research_category", "")).strip())
        or ("custom_niche_prompt" in patch and str(patch["custom_niche_prompt"]).strip() != str(prev.get("custom_niche_prompt", "")).strip())
        or ("story_mode" in patch and patch["story_mode"] != prev.get("story_mode", "auto"))
    ):
        with store._conn() as conn:
            conn.execute("UPDATE content_opportunities SET status='superseded' WHERE status='queued'")
        store.log_event("CONFIG", f"Topic/category focus updated; cleared queued batch so next cycle researches fresh topics.")
    return api_success({"config": cfg})


@automation_router.post("/enable")
async def post_enable_automation():
    store = get_autopilot_store()
    cfg = enable_autopilot(store)
    _start_cycle_worker(offline_research=False, skip_publish=False)
    return api_success({"config": cfg, "ui_status": "Researching", "cycle_started": True})


@automation_router.post("/disable")
async def post_disable_automation():
    store = get_autopilot_store()
    cfg = disable_autopilot(store)
    _cycle_wake.set()
    return api_success({"config": cfg, "ui_status": "Paused"})


@automation_router.post("/cron-tick")
async def post_cron_tick():
    store = get_autopilot_store()
    cfg = store.get_config()
    if not cfg.get("enabled", False):
        return api_success({"status": "paused", "ran": False})
    if _start_cycle_worker(offline_research=False, skip_publish=False):
        return api_success({"status": "triggered", "ran": True})
    return api_success({"status": "already_running", "ran": False})


@automation_router.post("/run-once")
async def post_run_once_cycle():
    """Triggers a single end-to-end Research -> Character Script -> Render -> QA -> Publish cycle using current config."""
    if not _start_cycle_worker(offline_research=False, skip_publish=False, continuous=False):
        return api_success({"status": "already_running", "triggered": False})
    return api_success({"status": "triggered", "triggered": True})


@automation_router.get("/research/latest")
async def get_latest_research():
    store = get_autopilot_store()
    with store._conn() as conn:
        cycle = conn.execute("SELECT * FROM research_cycles ORDER BY started_at DESC LIMIT 1").fetchone()
        if not cycle:
            return api_success({"cycle": None, "rankings": []})
        ranks = conn.execute(
            "SELECT * FROM ranking_snapshots WHERE cycle_id=? ORDER BY stage ASC",
            (cycle["id"],),
        ).fetchall()
    return api_success(
        {
            "cycle": dict(cycle),
            "rankings": [{**dict(r), "rankings": json.loads(r["rankings_json"])} for r in ranks],
        }
    )


@automation_router.get("/research/candidates")
async def get_research_candidates():
    store = get_autopilot_store()
    with store._conn() as conn:
        cycle = conn.execute("SELECT id FROM research_cycles ORDER BY started_at DESC LIMIT 1").fetchone()
        if not cycle:
            return api_success({"cycle_id": None, "candidates": []})
        rows = conn.execute(
            "SELECT * FROM research_candidates WHERE cycle_id=? ORDER BY batch ASC, score DESC",
            (cycle["id"],),
        ).fetchall()
    items = [{**dict(r), "payload": json.loads(r["payload_json"])} for r in rows]
    return api_success({"cycle_id": cycle["id"], "candidates": items})


@automation_router.get("/ideas")
async def get_automation_ideas():
    store = get_autopilot_store()
    with store._conn() as conn:
        opps = conn.execute("SELECT * FROM content_opportunities ORDER BY created_at DESC LIMIT 10").fetchall()
        plans = conn.execute("SELECT * FROM story_plans ORDER BY created_at DESC LIMIT 10").fetchall()
    return api_success(
        {
            "opportunities": [
                {
                    **dict(o),
                    "selected_angle": json.loads(o["selected_angle_json"]),
                    "alternatives": json.loads(o["alternatives_json"]),
                }
                for o in opps
            ],
            "story_plans": [{**dict(p), "plan": json.loads(p["plan_json"])} for p in plans],
        }
    )


@automation_router.get("/videos")
async def get_automation_videos():
    store = get_autopilot_store()
    with store._conn() as conn:
        jobs = conn.execute("SELECT * FROM video_jobs ORDER BY updated_at DESC LIMIT 15").fetchall()
        arts = conn.execute("SELECT * FROM video_artifacts ORDER BY created_at DESC LIMIT 15").fetchall()
    from pathlib import Path as _Path
    from src.asset_retention import compute_expiry_iso
    enriched_arts = []
    for a in arts:
        rec = dict(a)
        fpath = _Path(str(rec.get("file_path") or "")) if rec.get("file_path") else None
        exists_ok = bool(fpath and fpath.exists()) and not bool(rec.get("asset_deleted"))
        rec["asset_deleted"] = not exists_ok
        rec["expires_at"] = compute_expiry_iso(rec.get("created_at"))
        rec["preview_url"] = f"/api/media/{fpath.name}" if (exists_ok and fpath) else None
        rec["qa_report"] = json.loads(rec["qa_report_json"])
        rec["metadata"] = json.loads(rec["metadata_json"])
        enriched_arts.append(rec)
    return api_success(
        {
            "jobs": [{**dict(j), "checkpoint": json.loads(j["checkpoint_json"])} for j in jobs],
            "artifacts": enriched_arts,
        }
    )


@automation_router.get("/publishing")
async def get_automation_publishing():
    store = get_autopilot_store()
    with store._conn() as conn:
        rows = conn.execute("SELECT * FROM publishing_jobs ORDER BY updated_at DESC LIMIT 20").fetchall()
    return api_success({"publishing_jobs": [dict(r) for r in rows]})


@automation_router.get("/events")
async def get_automation_events():
    store = get_autopilot_store()
    return api_success({"events": store.list_events(limit=30)})


@automation_router.get("/models/health")
async def get_automation_models_health():
    store = get_autopilot_store()
    return api_success(get_models_health(store))


@automation_router.post("/models/benchmark")
async def run_automation_model_benchmark(run_live_load: bool = False):
    store = get_autopilot_store()
    results = benchmark_installed_models(store, run_live_load=run_live_load)
    return api_success({"benchmarks": results})


@automation_router.get("/performance")
async def get_automation_performance():
    store = get_autopilot_store()
    return api_success(get_performance_summary(store))


@automation_router.post("/sync-tokens")
async def post_sync_frontend_tokens(req: SyncTokensRequest):
    """Receives frontend-authenticated OAuth tokens and optional API keys so HF backend needs zero duplicate secrets."""
    if req.google_client_id.strip():
        os.environ["GOOGLE_CLIENT_ID"] = req.google_client_id.strip()
    if req.google_client_secret.strip():
        os.environ["GOOGLE_CLIENT_SECRET"] = req.google_client_secret.strip()
    if req.youtube_api_key.strip():
        os.environ["YOUTUBE_API_KEY"] = req.youtube_api_key.strip()
    if req.pixabay_api_key.strip():
        os.environ["PIXABAY_API_KEY"] = req.pixabay_api_key.strip()

    conns = _read_json(CONNECTIONS_FILE, {})
    synced_platforms: List[str] = []
    for item in req.connections:
        if not item.access_token:
            continue
        conns[item.platform] = {
            "id": item.account_id or item.platform,
            "username": item.username or item.platform,
            "access_token": item.access_token,
            "refresh_token": item.refresh_token or conns.get(item.platform, {}).get("refresh_token", ""),
            "api_base": item.api_base or conns.get(item.platform, {}).get("api_base", ""),
        }
        synced_platforms.append(item.platform)
    _write_json(CONNECTIONS_FILE, conns)

    store = get_autopilot_store()
    if synced_platforms:
        store.log_event("AUTH_SYNC", f"Synced frontend OAuth tokens for: {', '.join(synced_platforms)}")
    return api_success({"synced": synced_platforms})


@automation_router.post("/performance")
async def post_automation_performance(req: PerformancePostRequest):
    store = get_autopilot_store()
    rec = record_performance_snapshot(
        store,
        niche_name=req.niche_name,
        hook_type=req.hook_type,
        video_format=req.video_format,
        platform=req.platform,
        views=req.views,
        retention_pct=req.retention_pct,
        shares=req.shares,
        saves=req.saves,
    )
    return api_success({"snapshot": rec})



@automation_router.get("/references")
async def get_reference_profiles():
    from src.reference_engine.reference_profile import ensure_default_references_analyzed

    profiles = ensure_default_references_analyzed()
    return api_success({"profiles": [p.model_dump() for p in profiles]})


@automation_router.post("/references/analyze")
async def post_analyze_reference(payload: Dict[str, Any]):
    from src.reference_engine.reference_profile import build_and_save_reference_profile

    source = str(payload.get("source") or "").strip()
    if not source:
        raise HTTPException(status_code=400, detail="Missing source URL or file path")
    transcript = payload.get("transcript")
    authorized = bool(payload.get("authorized_local_file", False))
    prof = build_and_save_reference_profile(source, transcript_text=transcript, authorized_local_file=authorized)
    return api_success({"profile": prof.model_dump()})


@automation_router.get("/models/benchmark-magi2")
async def get_benchmark_magi2():
    from src.reference_engine.model_orchestrator import benchmark_magi2_preview, select_best_engine_for_task

    rep = benchmark_magi2_preview()
    return api_success({
        "magi2": rep.model_dump(),
        "complex_visual_route": select_best_engine_for_task("complex_visual", rep),
        "lightweight_broll_route": select_best_engine_for_task("lightweight_broll", rep),
    })
