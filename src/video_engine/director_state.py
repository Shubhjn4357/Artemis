"""Persistent Director State Machine, Per-Shot Ledger, Agent Event Log & Revision Router."""

from __future__ import annotations

import json
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

from src.config import WORKSPACE_DIR

DirectorState = Literal[
    "CREATED",
    "RESEARCHING",
    "CREATIVE_DEVELOPMENT",
    "SCRIPT_REVIEW",
    "CHARACTER_DESIGN",
    "STORYBOARD_CREATION",
    "PRODUCTION_REVIEW",
    "MODEL_SELECTION",
    "DRAFT_GENERATION",
    "DRAFT_QA",
    "FINAL_GENERATION",
    "SHOT_QA",
    "AUDIO_PRODUCTION",
    "EDITING",
    "AUDIENCE_ANALYSIS",
    "REVISION_REQUIRED",
    "FINAL_RENDER",
    "EXPORT_QA",
    "COMPLETED",
    "FAILED",
    "CANCELLED",
]

REVISION_TARGET_MAP: Dict[str, Dict[str, Any]] = {
    "story_failure": {"agents": ["Creative Director", "Scriptwriter", "Story Editor"], "affects": "script_and_shots", "preserve_approved_shots": False},
    "character_inconsistency": {"agents": ["Character Director", "Model Supervisor"], "affects": "character_refs_and_failed_shots", "preserve_approved_shots": True},
    "wrong_visual": {"agents": ["Storyboard Director", "Cinematographer", "Model Supervisor"], "affects": "failed_shots_only", "preserve_approved_shots": True},
    "weak_camera": {"agents": ["Cinematographer", "Model Supervisor"], "affects": "failed_shots_only", "preserve_approved_shots": True},
    "audio_sync": {"agents": ["Audio Director", "Film Editor"], "affects": "audio_and_timeline", "preserve_approved_shots": True},
    "caption_failure": {"agents": ["Audio Director", "Film Editor"], "affects": "captions_only", "preserve_approved_shots": True},
    "weak_opening": {"agents": ["Creative Director", "Scriptwriter"], "affects": "opening_shot_only", "preserve_approved_shots": True},
    "export_failure": {"agents": ["Generation Supervisor"], "affects": "export_only", "preserve_approved_shots": True},
}


class RetryPolicy(BaseModel):
    max_shot_retries: int = 2
    max_script_revisions: int = 2
    max_full_revisions: int = 1
    max_provider_fallbacks: int = 3
    max_budget_usd: float = 5.0


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def resolve_revision_plan(failure_type: str, failed_shot_ids: Optional[List[str]] = None, reason: str = "") -> Dict[str, Any]:
    rule = REVISION_TARGET_MAP.get(failure_type, REVISION_TARGET_MAP["wrong_visual"])
    return {
        "failure_type": failure_type,
        "evidence": reason or f"Detected {failure_type}",
        "owner_agents": rule["agents"],
        "affects": rule["affects"],
        "failed_shot_ids": failed_shot_ids or [],
        "preserve_approved_shots": bool(rule["preserve_approved_shots"]),
    }


class DirectorStateStore:
    def __init__(self, db_path: Optional[Path] = None):
        env_p = os.getenv("DIRECTOR_STATE_DB_PATH")
        root = Path("/data/workspace") if Path("/data").is_dir() else WORKSPACE_DIR
        self.db_path = Path(env_p) if env_p else (db_path or root / "director_state.db")
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _conn(self) -> sqlite3.Connection:
        c = sqlite3.connect(str(self.db_path), timeout=20.0)
        c.row_factory = sqlite3.Row
        return c

    def _init_schema(self) -> None:
        with self._conn() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS director_runs (
                    job_id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    state TEXT NOT NULL,
                    active_agent TEXT NOT NULL,
                    attempt_count INTEGER DEFAULT 0,
                    estimated_cost_usd REAL DEFAULT 0.0,
                    actual_cost_usd REAL DEFAULT 0.0,
                    bible_json TEXT DEFAULT '{}',
                    error_detail TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS director_shots (
                    shot_key TEXT PRIMARY KEY,
                    job_id TEXT NOT NULL,
                    project_id TEXT NOT NULL,
                    scene_id TEXT NOT NULL,
                    provider_id TEXT NOT NULL,
                    model_id TEXT NOT NULL,
                    status TEXT NOT NULL,
                    locked INTEGER DEFAULT 0,
                    attempt_count INTEGER DEFAULT 0,
                    clip_path TEXT,
                    keyframe_path TEXT,
                    qa_json TEXT DEFAULT '{}',
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS director_agent_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    job_id TEXT NOT NULL,
                    agent TEXT NOT NULL,
                    state TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    evidence_json TEXT DEFAULT '{}',
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS audience_outcomes (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    platform TEXT NOT NULL,
                    niche TEXT NOT NULL,
                    topic TEXT NOT NULL,
                    duration_sec REAL NOT NULL,
                    hook_type TEXT DEFAULT 'curiosity',
                    visual_style TEXT NOT NULL,
                    impressions INTEGER DEFAULT 0,
                    views INTEGER DEFAULT 0,
                    avg_watch_sec REAL DEFAULT 0.0,
                    completion_rate REAL DEFAULT 0.0,
                    likes INTEGER DEFAULT 0,
                    shares INTEGER DEFAULT 0,
                    saves INTEGER DEFAULT 0,
                    comments INTEGER DEFAULT 0,
                    predicted_score REAL DEFAULT 0.0,
                    recorded_at TEXT NOT NULL
                );
                """
            )

    def upsert_run(
        self,
        *,
        job_id: str,
        project_id: str,
        state: DirectorState,
        active_agent: str,
        attempt_count: int = 0,
        estimated_cost_usd: float = 0.0,
        actual_cost_usd: float = 0.0,
        bible: Optional[Dict[str, Any]] = None,
        error_detail: Optional[str] = None,
    ) -> None:
        now = utc_now_iso()
        with self._conn() as conn:
            row = conn.execute("SELECT created_at, bible_json FROM director_runs WHERE job_id=?", (job_id,)).fetchone()
            created_at = row["created_at"] if row else now
            bible_json = json.dumps(bible) if bible is not None else (row["bible_json"] if row else "{}")
            conn.execute(
                """INSERT OR REPLACE INTO director_runs
                (job_id, project_id, state, active_agent, attempt_count, estimated_cost_usd, actual_cost_usd, bible_json, error_detail, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (job_id, project_id, state, active_agent, attempt_count, estimated_cost_usd, actual_cost_usd, bible_json, error_detail, created_at, now),
            )

    def log_agent_event(
        self,
        *,
        project_id: str,
        job_id: str,
        agent: str,
        state: str,
        summary: str,
        evidence: Optional[Dict[str, Any]] = None,
    ) -> None:
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO director_agent_events (project_id, job_id, agent, state, summary, evidence_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (project_id, job_id, agent, state, summary, json.dumps(evidence or {}), utc_now_iso()),
            )

    def list_agent_events(self, project_id: str, limit: int = 30) -> List[Dict[str, Any]]:
        with self._conn() as conn:
            rows = conn.execute(
                "SELECT agent, state, summary, evidence_json, created_at FROM director_agent_events WHERE project_id=? ORDER BY id DESC LIMIT ?",
                (project_id, limit),
            ).fetchall()
            out = [
                {
                    "agent": r["agent"],
                    "state": r["state"],
                    "summary": r["summary"],
                    "evidence": json.loads(r["evidence_json"] or "{}"),
                    "created_at": r["created_at"],
                }
                for r in rows
            ]
            out.reverse()
            return out

    def upsert_shot_state(
        self,
        *,
        job_id: str,
        project_id: str,
        scene_id: str,
        provider_id: str,
        model_id: str,
        status: str,
        locked: bool = False,
        attempt_count: int = 1,
        clip_path: Optional[str] = None,
        keyframe_path: Optional[str] = None,
        qa: Optional[Dict[str, Any]] = None,
    ) -> None:
        key = f"{project_id}:{scene_id}"
        with self._conn() as conn:
            conn.execute(
                """INSERT OR REPLACE INTO director_shots
                (shot_key, job_id, project_id, scene_id, provider_id, model_id, status, locked, attempt_count, clip_path, keyframe_path, qa_json, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (key, job_id, project_id, scene_id, provider_id, model_id, status, 1 if locked else 0, attempt_count, clip_path, keyframe_path, json.dumps(qa or {}), utc_now_iso()),
            )

    def get_run(self, job_id: str) -> Optional[Dict[str, Any]]:
        with self._conn() as conn:
            r = conn.execute("SELECT * FROM director_runs WHERE job_id=?", (job_id,)).fetchone()
            return dict(r) if r else None

    def get_project_shots(self, project_id: str) -> List[Dict[str, Any]]:
        with self._conn() as conn:
            rows = conn.execute("SELECT * FROM director_shots WHERE project_id=? ORDER BY scene_id ASC", (project_id,)).fetchall()
            return [{**dict(r), "locked": bool(r["locked"]), "qa": json.loads(r["qa_json"] or "{}")} for r in rows]

    def set_shot_lock(self, project_id: str, scene_id: str, locked: bool) -> bool:
        key = f"{project_id}:{scene_id}"
        with self._conn() as conn:
            cur = conn.execute("UPDATE director_shots SET locked=?, updated_at=? WHERE shot_key=?", (1 if locked else 0, utc_now_iso(), key))
            return cur.rowcount > 0

    def record_outcome(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        oid = payload.get("id") or f"out-{uuid.uuid4().hex[:8]}"
        now = utc_now_iso()
        with self._conn() as conn:
            conn.execute(
                """INSERT INTO audience_outcomes
                (id, project_id, platform, niche, topic, duration_sec, hook_type, visual_style, impressions, views, avg_watch_sec, completion_rate, likes, shares, saves, comments, predicted_score, recorded_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    oid,
                    str(payload.get("project_id") or "manual"),
                    str(payload.get("platform") or "youtube"),
                    str(payload.get("niche") or "explainer"),
                    str(payload.get("topic") or "story"),
                    float(payload.get("duration_sec") or 30.0),
                    str(payload.get("hook_type") or "curiosity"),
                    str(payload.get("visual_style") or "realistic_3d_animation"),
                    int(payload.get("impressions") or 0),
                    int(payload.get("views") or 0),
                    float(payload.get("avg_watch_sec") or 0.0),
                    float(payload.get("completion_rate") or 0.0),
                    int(payload.get("likes") or 0),
                    int(payload.get("shares") or 0),
                    int(payload.get("saves") or 0),
                    int(payload.get("comments") or 0),
                    float(payload.get("predicted_score") or 0.0),
                    now,
                ),
            )
        return {"id": oid, **payload, "recorded_at": now}

    def list_outcomes(self, platform: Optional[str] = None, limit: int = 50) -> List[Dict[str, Any]]:
        with self._conn() as conn:
            if platform:
                rows = conn.execute("SELECT * FROM audience_outcomes WHERE platform=? ORDER BY recorded_at DESC LIMIT ?", (platform, limit)).fetchall()
            else:
                rows = conn.execute("SELECT * FROM audience_outcomes ORDER BY recorded_at DESC LIMIT ?", (limit,)).fetchall()
            return [dict(r) for r in rows]


_DIRECTOR_STORE: Optional[DirectorStateStore] = None


def get_director_state_store() -> DirectorStateStore:
    global _DIRECTOR_STORE
    if _DIRECTOR_STORE is None:
        _DIRECTOR_STORE = DirectorStateStore()
    return _DIRECTOR_STORE
