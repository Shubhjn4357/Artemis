"""Persistent SQLite storage for Chat-to-Video Studio projects, messages, versions, and exports."""

from __future__ import annotations

import json
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

from src.asset_retention import DEFAULT_RETENTION_HOURS, compute_expiry_iso, parse_iso_utc
from src.config import WORKSPACE_DIR
from src.video_studio.schemas import (
    AttachmentRef,
    ChatMessageModel,
    ExportJobModel,
    RevisionScope,
    VideoProductionConfig,
    VideoProjectModel,
    VideoVersionModel,
)


_DATA_ROOT = Path("/data") if Path("/data").is_dir() else WORKSPACE_DIR
VIDEO_STUDIO_DB_PATH = Path(os.getenv("VIDEO_STUDIO_DB_PATH", str(_DATA_ROOT / "video_studio.db")))


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class VideoStudioStore:
    def __init__(self, db_path: Optional[Path] = None):
        self.db_path = db_path or VIDEO_STUDIO_DB_PATH
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    @contextmanager
    def _conn(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(str(self.db_path), timeout=30)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    def _init_schema(self) -> None:
        with self._conn() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS video_projects (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    prompt TEXT NOT NULL,
                    status TEXT NOT NULL,
                    active_version_id TEXT,
                    config_json TEXT NOT NULL,
                    preview_plan_json TEXT NOT NULL DEFAULT '{}',
                    references_json TEXT NOT NULL DEFAULT '[]',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS project_messages (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    attachments_json TEXT NOT NULL DEFAULT '[]',
                    revision_scope TEXT,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS project_versions (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    version_number INTEGER NOT NULL,
                    status TEXT NOT NULL,
                    job_id TEXT,
                    revision_note TEXT NOT NULL,
                    revision_scope TEXT NOT NULL,
                    config_json TEXT NOT NULL,
                    story_plan_json TEXT NOT NULL DEFAULT '{}',
                    artifact_path TEXT,
                    preview_url TEXT,
                    duration_seconds REAL NOT NULL DEFAULT 0.0,
                    width INTEGER NOT NULL DEFAULT 1080,
                    height INTEGER NOT NULL DEFAULT 1920,
                    qa_report_json TEXT NOT NULL DEFAULT '{}',
                    error_detail TEXT,
                    asset_deleted INTEGER NOT NULL DEFAULT 0,
                    asset_deleted_at TEXT,
                    asset_deleted_reason TEXT,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS export_jobs (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    version_id TEXT NOT NULL,
                    format TEXT NOT NULL,
                    resolution TEXT NOT NULL,
                    fps INTEGER NOT NULL DEFAULT 30,
                    status TEXT NOT NULL,
                    output_path TEXT,
                    download_url TEXT,
                    error_detail TEXT,
                    asset_deleted INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                """
            )
            # Safe additive migrations for existing DBs
            v_cols = {r["name"] for r in conn.execute("PRAGMA table_info(project_versions)").fetchall()}
            if "asset_deleted" not in v_cols:
                conn.execute("ALTER TABLE project_versions ADD COLUMN asset_deleted INTEGER NOT NULL DEFAULT 0")
            if "asset_deleted_at" not in v_cols:
                conn.execute("ALTER TABLE project_versions ADD COLUMN asset_deleted_at TEXT")
            if "asset_deleted_reason" not in v_cols:
                conn.execute("ALTER TABLE project_versions ADD COLUMN asset_deleted_reason TEXT")
            e_cols = {r["name"] for r in conn.execute("PRAGMA table_info(export_jobs)").fetchall()}
            if "asset_deleted" not in e_cols:
                conn.execute("ALTER TABLE export_jobs ADD COLUMN asset_deleted INTEGER NOT NULL DEFAULT 0")
            # Mark any interrupted generation jobs across restarts as failed cleanly so users can retry
            conn.execute(
                "UPDATE project_versions SET status='failed', error_detail='Interrupted by server restart; ready to retry.' WHERE status IN ('queued','running')"
            )

    def create_project(self, prompt: str, config: VideoProductionConfig, user_id: str = "local_creator", title: Optional[str] = None) -> VideoProjectModel:
        now = _now_iso()
        pid = f"proj-{uuid.uuid4().hex[:8]}"
        clean_title = (title or prompt.strip()[:64] or "Untitled Video Project").strip()
        proj = VideoProjectModel(
            id=pid,
            user_id=user_id,
            title=clean_title,
            prompt=prompt,
            status="draft",
            config=config,
            created_at=now,
            updated_at=now,
        )
        with self._conn() as conn:
            conn.execute(
                """INSERT INTO video_projects
                (id, user_id, title, prompt, status, active_version_id, config_json, preview_plan_json, references_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (pid, user_id, clean_title, prompt, "draft", None, config.model_dump_json(), "{}", "[]", now, now),
            )
        return proj

    def list_projects(self, user_id: str = "local_creator") -> List[VideoProjectModel]:
        with self._conn() as conn:
            rows = conn.execute(
                "SELECT * FROM video_projects WHERE user_id=? ORDER BY updated_at DESC", (user_id,)
            ).fetchall()
        return [self._row_to_project(r) for r in rows]

    def get_project(self, project_id: str, user_id: Optional[str] = None) -> Optional[VideoProjectModel]:
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM video_projects WHERE id=?", (project_id,)).fetchone()
        if not row:
            return None
        proj = self._row_to_project(row)
        if user_id and proj.user_id != user_id:
            return None
        return proj

    def update_project(
        self,
        project_id: str,
        *,
        status: Optional[str] = None,
        title: Optional[str] = None,
        config: Optional[VideoProductionConfig] = None,
        preview_plan: Optional[Dict[str, Any]] = None,
        references: Optional[List[AttachmentRef]] = None,
        active_version_id: Optional[str] = None,
    ) -> Optional[VideoProjectModel]:
        proj = self.get_project(project_id)
        if not proj:
            return None
        now = _now_iso()
        new_cfg = config or proj.config
        new_plan = preview_plan if preview_plan is not None else proj.preview_plan
        new_refs = references if references is not None else proj.references
        new_status = status or proj.status
        new_title = title or proj.title
        new_ver = active_version_id if active_version_id is not None else proj.active_version_id
        with self._conn() as conn:
            conn.execute(
                """UPDATE video_projects
                SET title=?, status=?, active_version_id=?, config_json=?, preview_plan_json=?, references_json=?, updated_at=?
                WHERE id=?""",
                (
                    new_title,
                    new_status,
                    new_ver,
                    new_cfg.model_dump_json(),
                    json.dumps(new_plan),
                    json.dumps([r.model_dump() for r in new_refs]),
                    now,
                    project_id,
                ),
            )
        return self.get_project(project_id)

    def delete_project(self, project_id: str, user_id: Optional[str] = None) -> bool:
        proj = self.get_project(project_id, user_id=user_id)
        if not proj:
            return False
        versions = self.list_versions(project_id)
        for v in versions:
            if v.artifact_path:
                try:
                    Path(v.artifact_path).unlink(missing_ok=True)
                except Exception:
                    pass
        with self._conn() as conn:
            conn.execute("DELETE FROM export_jobs WHERE project_id=?", (project_id,))
            conn.execute("DELETE FROM project_versions WHERE project_id=?", (project_id,))
            conn.execute("DELETE FROM project_messages WHERE project_id=?", (project_id,))
            conn.execute("DELETE FROM video_projects WHERE id=?", (project_id,))
        return True

    def add_message(
        self,
        project_id: str,
        role: str,
        content: str,
        attachments: Optional[List[AttachmentRef]] = None,
        revision_scope: Optional[RevisionScope] = None,
    ) -> ChatMessageModel:
        msg = ChatMessageModel(
            id=f"msg-{uuid.uuid4().hex[:8]}",
            project_id=project_id,
            role=role,  # type: ignore[arg-type]
            content=content,
            attachments=attachments or [],
            revision_scope=revision_scope,
            created_at=_now_iso(),
        )
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO project_messages (id, project_id, role, content, attachments_json, revision_scope, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (msg.id, project_id, msg.role, msg.content, json.dumps([a.model_dump() for a in msg.attachments]), revision_scope, msg.created_at),
            )
            conn.execute("UPDATE video_projects SET updated_at=? WHERE id=?", (msg.created_at, project_id))
        return msg

    def list_messages(self, project_id: str) -> List[ChatMessageModel]:
        with self._conn() as conn:
            rows = conn.execute("SELECT * FROM project_messages WHERE project_id=? ORDER BY created_at ASC, rowid ASC", (project_id,)).fetchall()
        return [
            ChatMessageModel(
                id=r["id"],
                project_id=r["project_id"],
                role=r["role"],
                content=r["content"],
                attachments=[AttachmentRef.model_validate(a) for a in json.loads(r["attachments_json"] or "[]")],
                revision_scope=r["revision_scope"],
                created_at=r["created_at"],
            )
            for r in rows
        ]

    def create_version(
        self,
        project_id: str,
        config: VideoProductionConfig,
        story_plan: Dict[str, Any],
        revision_note: str = "Initial generation",
        revision_scope: RevisionScope = "full_video",
    ) -> VideoVersionModel:
        with self._conn() as conn:
            cur_max = conn.execute("SELECT COALESCE(MAX(version_number), 0) FROM project_versions WHERE project_id=?", (project_id,)).fetchone()[0]
            ver_num = int(cur_max) + 1
            ver = VideoVersionModel(
                id=f"ver-{uuid.uuid4().hex[:8]}",
                project_id=project_id,
                version_number=ver_num,
                status="queued",
                job_id=f"sjob-{uuid.uuid4().hex[:8]}",
                revision_note=revision_note,
                revision_scope=revision_scope,
                config=config,
                story_plan=story_plan,
                created_at=_now_iso(),
            )
            conn.execute(
                """INSERT INTO project_versions
                (id, project_id, version_number, status, job_id, revision_note, revision_scope, config_json, story_plan_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (ver.id, project_id, ver_num, ver.status, ver.job_id, revision_note, revision_scope, config.model_dump_json(), json.dumps(story_plan), ver.created_at),
            )
        return ver

    def update_version(self, version_id: str, **fields: Any) -> Optional[VideoVersionModel]:
        allowed = {
            "status",
            "artifact_path",
            "preview_url",
            "duration_seconds",
            "width",
            "height",
            "qa_report_json",
            "error_detail",
            "story_plan_json",
            "asset_deleted",
            "asset_deleted_at",
            "asset_deleted_reason",
        }
        updates = {}
        for k, v in fields.items():
            if k == "qa_report":
                updates["qa_report_json"] = json.dumps(v)
            elif k == "story_plan":
                updates["story_plan_json"] = json.dumps(v)
            elif k in allowed:
                updates[k] = v
        if not updates:
            return self.get_version(version_id)
        clause = ", ".join(f"{k}=?" for k in updates)
        with self._conn() as conn:
            conn.execute(f"UPDATE project_versions SET {clause} WHERE id=?", (*updates.values(), version_id))
        return self.get_version(version_id)

    def get_version(self, version_id: str) -> Optional[VideoVersionModel]:
        with self._conn() as conn:
            r = conn.execute("SELECT * FROM project_versions WHERE id=?", (version_id,)).fetchone()
        return self._row_to_version(r) if r else None

    def list_versions(self, project_id: str) -> List[VideoVersionModel]:
        with self._conn() as conn:
            rows = conn.execute("SELECT * FROM project_versions WHERE project_id=? ORDER BY version_number DESC", (project_id,)).fetchall()
        return [self._row_to_version(r) for r in rows]

    def create_export_job(self, project_id: str, version_id: str, fmt: str, resolution: str, fps: int = 30) -> ExportJobModel:
        exp = ExportJobModel(
            id=f"exp-{uuid.uuid4().hex[:8]}",
            project_id=project_id,
            version_id=version_id,
            format=fmt,  # type: ignore[arg-type]
            resolution=resolution,  # type: ignore[arg-type]
            fps=fps,
            status="queued",
            created_at=_now_iso(),
        )
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO export_jobs (id, project_id, version_id, format, resolution, fps, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (exp.id, project_id, version_id, fmt, resolution, fps, exp.status, exp.created_at),
            )
        return exp

    def update_export_job(self, export_id: str, status: str, output_path: Optional[str] = None, download_url: Optional[str] = None, error_detail: Optional[str] = None) -> Optional[ExportJobModel]:
        with self._conn() as conn:
            conn.execute(
                "UPDATE export_jobs SET status=?, output_path=?, download_url=?, error_detail=? WHERE id=?",
                (status, output_path, download_url, error_detail, export_id),
            )
            r = conn.execute("SELECT * FROM export_jobs WHERE id=?", (export_id,)).fetchone()
        return self._row_to_export(r) if r else None

    def get_export_job(self, export_id: str) -> Optional[ExportJobModel]:
        with self._conn() as conn:
            r = conn.execute("SELECT * FROM export_jobs WHERE id=?", (export_id,)).fetchone()
        return self._row_to_export(r) if r else None

    def _row_to_project(self, r: sqlite3.Row) -> VideoProjectModel:
        return VideoProjectModel(
            id=r["id"],
            user_id=r["user_id"],
            title=r["title"],
            prompt=r["prompt"],
            status=r["status"],
            active_version_id=r["active_version_id"],
            config=VideoProductionConfig.model_validate_json(r["config_json"]),
            preview_plan=json.loads(r["preview_plan_json"] or "{}"),
            references=[AttachmentRef.model_validate(a) for a in json.loads(r["references_json"] or "[]")],
            created_at=r["created_at"],
            updated_at=r["updated_at"],
        )

    def _row_to_version(self, r: sqlite3.Row) -> VideoVersionModel:
        keys = set(r.keys())
        apath = r["artifact_path"]
        status = r["status"]
        db_deleted = bool(r["asset_deleted"]) if "asset_deleted" in keys else False
        file_missing = status == "completed" and (not apath or not Path(apath).exists())
        is_deleted = db_deleted or file_missing
        reason = (r["asset_deleted_reason"] if "asset_deleted_reason" in keys else None) or (
            "Video asset was removed or expired after the 48-hour auto-cleanup policy."
            if is_deleted
            else None
        )
        created_dt = parse_iso_utc(r["created_at"])
        hours_rem: Optional[float] = None
        if not is_deleted and created_dt:
            elapsed_h = max(0.0, (datetime.now(timezone.utc) - created_dt).total_seconds() / 3600.0)
            hours_rem = max(0.0, round(DEFAULT_RETENTION_HOURS - elapsed_h, 1))
        return VideoVersionModel(
            id=r["id"],
            project_id=r["project_id"],
            version_number=int(r["version_number"]),
            status=status,
            job_id=r["job_id"],
            revision_note=r["revision_note"],
            revision_scope=r["revision_scope"],
            config=VideoProductionConfig.model_validate_json(r["config_json"]),
            story_plan=json.loads(r["story_plan_json"] or "{}"),
            artifact_path=apath,
            preview_url=r["preview_url"],
            duration_seconds=float(r["duration_seconds"] or 0.0),
            width=int(r["width"] or 1080),
            height=int(r["height"] or 1920),
            qa_report=json.loads(r["qa_report_json"] or "{}"),
            error_detail=r["error_detail"],
            asset_deleted=is_deleted,
            asset_deleted_at=r["asset_deleted_at"] if "asset_deleted_at" in keys else None,
            asset_deleted_reason=reason,
            expires_at=compute_expiry_iso(r["created_at"]),
            hours_remaining=hours_rem,
            created_at=r["created_at"],
        )

    def _row_to_export(self, r: sqlite3.Row) -> ExportJobModel:
        keys = set(r.keys())
        opath = r["output_path"]
        status = r["status"]
        db_deleted = bool(r["asset_deleted"]) if "asset_deleted" in keys else False
        file_missing = status == "completed" and (not opath or not Path(opath).exists())
        return ExportJobModel(
            id=r["id"],
            project_id=r["project_id"],
            version_id=r["version_id"],
            format=r["format"],
            resolution=r["resolution"],
            fps=int(r["fps"] or 30),
            status=status,
            output_path=opath,
            download_url=r["download_url"],
            error_detail=r["error_detail"],
            asset_deleted=db_deleted or file_missing,
            expires_at=compute_expiry_iso(r["created_at"]),
            created_at=r["created_at"],
        )


_STUDIO_STORE: Optional[VideoStudioStore] = None


def get_video_studio_store() -> VideoStudioStore:
    global _STUDIO_STORE
    if _STUDIO_STORE is None:
        _STUDIO_STORE = VideoStudioStore()
    return _STUDIO_STORE
