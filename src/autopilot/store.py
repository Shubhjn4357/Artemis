"""
Durable SQLite Persistence Store for NEXUS Viral Autopilot.
Stores config, research cycles, candidates, rankings, story plans, licensed assets,
video jobs with checkpoints, publishing idempotency, performance snapshots, and events.
"""

from __future__ import annotations

import json
import os
import sqlite3
import tempfile
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

from src.config import OUTPUT_DIR, WORKSPACE_DIR

_DEFAULT_DATA_DIR = Path("/data") if Path("/data").exists() else WORKSPACE_DIR
AUTOPILOT_DB_PATH = Path(os.getenv("AUTOPILOT_DB_PATH", str(_DEFAULT_DATA_DIR / "nexus_autopilot.db")))

DEFAULT_CONFIG: Dict[str, Any] = {
    "enabled": False,
    "research_enabled": True,
    "content_generation_enabled": True,
    "auto_publish": True,
    "region": ["IN", "Global"],
    "languages": ["English", "Hindi"],
    "research_interval_hours": 6,
    "daily_publish_limit": 1,
    "video_format": "9:16",
    "target_duration_seconds": 45,
    "maximum_duration_seconds": 300,
    "visual_style_id": "cpp_auto",
    "animation_skill": "cpp-3d-styles",
    "voice_id": "kokoro:am_michael",
    "caption_style_id": "kinetic_yellow_pop",
    "accent_color": "",
    "pacing_mode": "snappy_1_5s",
    "camera_override": "",
    "research_category": "",
    "story_mode": "auto",
    "custom_niche_prompt": "",
    "character_guidance": "",
    "animation_mode": "cpp3d",
    "video_model": "cpp3d",
    "character_preset": "",
    "negative_prompt": "",
    "opuscar_style": "",
    "render_mode": "cpp3d",
    "agent_target": "antigravity",
    "style_customizations": {},
    "platforms": {"youtube": True, "instagram": True},
    "source_policy": "licensed_or_authorized_only",
    "resume_failed_jobs": True,
    "duplicate_protection": True,
}

_LEGACY_STYLE_IDS = {
    "paper_billions_comedy",
    "hybrid_2d_3d_story",
    "geoglobe_history_map",
    "kurzgesagt_cosmic",
    "history_chapter_doc",
    "cinematic_documentary",
    "realistic_3d_animation",
    "stylized_3d_cartoon",
    "2d_explainer",
    "neon_cyberpunk",
    "isometric_tech",
    "vox_motion_essay",
    "data_journalism",
    "anime_sakuga_2d",
    "manga_action_ink",
    "medical_atlas",
    "educational_short",
    "viral_explainer",
}


def _migrate_legacy_config(cfg: Dict[str, Any]) -> tuple[Dict[str, Any], bool]:
    """Upgrade persisted pre-revamp Autopilot style/engine keys to permanent C++20 3D defaults."""
    out = dict(cfg)
    changed = False
    style = str(out.get("visual_style_id") or "").strip()
    low_style = style.lower()
    if (
        not style
        or low_style == "auto"
        or low_style.startswith("lumreels_")
        or low_style.startswith("stickman_")
        or low_style.startswith("opuscar:")
        or low_style in _LEGACY_STYLE_IDS
    ):
        if style != "cpp_auto":
            out["visual_style_id"] = "cpp_auto"
            changed = True
    if str(out.get("animation_skill") or "").strip() in {"", "stickman-video-director"}:
        out["animation_skill"] = "cpp-3d-styles"
        changed = True
    if str(out.get("animation_mode") or "").strip() in {"", "auto_character_first"}:
        out["animation_mode"] = "cpp3d"
        changed = True
    if str(out.get("video_model") or "").strip() in {"", "auto"}:
        out["video_model"] = "cpp3d"
        changed = True
    return out, changed


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def verify_storage_capacity(min_free_mb: int = 200) -> Dict[str, Any]:
    """Verifies actual write permissions and free space on the active storage mount."""
    target = Path("/data") if Path("/data").is_dir() else WORKSPACE_DIR
    target.mkdir(parents=True, exist_ok=True)
    writable = False
    try:
        with tempfile.NamedTemporaryFile(dir=str(target), prefix=".nexus_probe_", delete=True) as tmp:
            tmp.write(b"ok")
            tmp.flush()
            writable = True
    except Exception:
        writable = False

    stat = os.statvfs(str(target)) if hasattr(os, "statvfs") else None
    if stat is not None:
        free_bytes = stat.f_bavail * stat.f_frsize
    else:
        import shutil
        free_bytes = shutil.disk_usage(str(target)).free
    free_mb = round(free_bytes / (1024 * 1024), 2)
    return {
        "mount_path": str(target),
        "writable": writable,
        "free_mb": free_mb,
        "sufficient": writable and free_mb >= min_free_mb,
    }


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS automation_config (
  id TEXT PRIMARY KEY,
  config_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS research_cycles (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  winning_niche TEXT,
  summary_json TEXT,
  started_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE TABLE IF NOT EXISTS research_candidates (
  id TEXT PRIMARY KEY,
  cycle_id TEXT NOT NULL,
  batch TEXT NOT NULL,
  niche_name TEXT NOT NULL,
  category TEXT NOT NULL,
  source_platform TEXT NOT NULL,
  primary_url TEXT NOT NULL,
  score REAL DEFAULT 0,
  confidence REAL DEFAULT 0,
  stage_reached INTEGER DEFAULT 1,
  rights_cleared INTEGER DEFAULT 1,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS trend_evidence (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  source_url TEXT NOT NULL,
  platform TEXT NOT NULL,
  published_at TEXT,
  views INTEGER DEFAULT 0,
  engagement REAL DEFAULT 0,
  evidence_json TEXT NOT NULL,
  captured_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ranking_snapshots (
  id TEXT PRIMARY KEY,
  cycle_id TEXT NOT NULL,
  stage INTEGER NOT NULL,
  rankings_json TEXT NOT NULL,
  report_text TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS content_opportunities (
  id TEXT PRIMARY KEY,
  cycle_id TEXT NOT NULL,
  niche_name TEXT NOT NULL,
  topic TEXT NOT NULL,
  selected_format TEXT NOT NULL,
  selected_angle_json TEXT NOT NULL,
  alternatives_json TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS story_plans (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL,
  hook TEXT NOT NULL,
  hook_score REAL NOT NULL,
  duration_seconds REAL NOT NULL,
  plan_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  local_path TEXT NOT NULL,
  file_hash TEXT NOT NULL,
  duration_seconds REAL DEFAULT 0,
  metadata_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS asset_licenses (
  asset_id TEXT PRIMARY KEY,
  source_url TEXT NOT NULL,
  creator TEXT NOT NULL,
  license_type TEXT NOT NULL,
  commercial_usage INTEGER NOT NULL,
  modification_permission INTEGER NOT NULL,
  attribution_text TEXT NOT NULL,
  download_date TEXT NOT NULL,
  file_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS video_jobs (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT UNIQUE NOT NULL,
  cycle_id TEXT,
  opportunity_id TEXT,
  stage TEXT NOT NULL,
  status TEXT NOT NULL,
  attempt_count INTEGER DEFAULT 0,
  checkpoint_json TEXT NOT NULL,
  error_detail TEXT,
  retry_eligible INTEGER DEFAULT 1,
  output_ref TEXT,
  started_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE TABLE IF NOT EXISTS video_artifacts (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  duration_seconds REAL NOT NULL,
  qa_passed INTEGER NOT NULL,
  qa_report_json TEXT NOT NULL,
  metadata_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS publishing_jobs (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT UNIQUE NOT NULL,
  artifact_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  status TEXT NOT NULL,
  attempt_count INTEGER DEFAULT 0,
  platform_post_id TEXT,
  published_url TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS platform_connections (
  platform TEXT PRIMARY KEY,
  account_handle TEXT,
  status TEXT NOT NULL,
  metadata_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS performance_snapshots (
  id TEXT PRIMARY KEY,
  publishing_job_id TEXT,
  platform TEXT NOT NULL,
  niche_name TEXT NOT NULL,
  hook_type TEXT NOT NULL,
  video_format TEXT NOT NULL,
  views INTEGER DEFAULT 0,
  watch_time_sec REAL DEFAULT 0,
  avg_view_duration REAL DEFAULT 0,
  retention_pct REAL DEFAULT 0,
  shares INTEGER DEFAULT 0,
  saves INTEGER DEFAULT 0,
  likes INTEGER DEFAULT 0,
  comments INTEGER DEFAULT 0,
  subscribers_gained INTEGER DEFAULT 0,
  captured_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS automation_events (
  id TEXT PRIMARY KEY,
  job_id TEXT,
  stage TEXT NOT NULL,
  level TEXT NOT NULL,
  message TEXT NOT NULL,
  payload_json TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS model_benchmarks (
  id TEXT PRIMARY KEY,
  model_id TEXT NOT NULL,
  device TEXT NOT NULL,
  cold_load_sec REAL,
  warm_inference_sec REAL,
  memory_mb REAL,
  valid_output INTEGER NOT NULL,
  notes TEXT,
  benchmarked_at TEXT NOT NULL
);
"""


class AutopilotStore:
    """Thread-safe SQLite store managing NEXUS Viral Autopilot persistence."""

    def __init__(self, db_path: Path = AUTOPILOT_DB_PATH) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    @contextmanager
    def _conn(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(str(self.db_path), timeout=15)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    def _init_schema(self) -> None:
        with self._conn() as conn:
            conn.executescript(SCHEMA_SQL)

    def get_config(self) -> Dict[str, Any]:
        with self._conn() as conn:
            row = conn.execute("SELECT config_json FROM automation_config WHERE id='default'").fetchone()
            if not row:
                merged = dict(DEFAULT_CONFIG)
                conn.execute(
                    "INSERT INTO automation_config (id, config_json, updated_at) VALUES (?, ?, ?)",
                    ("default", json.dumps(merged), utc_now_iso()),
                )
                return merged
            loaded = json.loads(row["config_json"])
            merged, migrated = _migrate_legacy_config({**DEFAULT_CONFIG, **loaded})
            if migrated:
                conn.execute(
                    "UPDATE automation_config SET config_json=?, updated_at=? WHERE id='default'",
                    (json.dumps(merged), utc_now_iso()),
                )
            return merged

    def update_config(self, patch: Dict[str, Any]) -> Dict[str, Any]:
        current = self.get_config()
        current.update(patch)
        with self._conn() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO automation_config (id, config_json, updated_at) VALUES (?, ?, ?)",
                ("default", json.dumps(current), utc_now_iso()),
            )
        return current

    def log_event(self, stage: str, message: str, level: str = "info", job_id: Optional[str] = None, payload: Optional[Dict[str, Any]] = None) -> str:
        eid = f"evt-{uuid.uuid4().hex[:10]}"
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO automation_events (id, job_id, stage, level, message, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (eid, job_id, stage, level, message, json.dumps(payload or {}), utc_now_iso()),
            )
        return eid

    def list_events(self, limit: int = 30) -> List[Dict[str, Any]]:
        with self._conn() as conn:
            rows = conn.execute(
                "SELECT * FROM automation_events ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
            return [dict(r) for r in rows]


_store_singleton: Optional[AutopilotStore] = None


def get_autopilot_store() -> AutopilotStore:
    global _store_singleton
    if _store_singleton is None:
        _store_singleton = AutopilotStore()
    return _store_singleton
