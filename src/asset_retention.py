"""
48-Hour Automatic Asset Retention & Bloatware Cleanup Engine.
Automatically deletes expired video renders, exports, voiceovers, uploads, and temp scratch
files older than 48 hours while preserving DB conversation history, scripts, storyboards,
and cached AI model weights. Also reconciles expired DB records so the UI displays a clear
'deleted / expired after 48h' state instead of broken video players.
"""

from __future__ import annotations

import os
import shutil
import threading
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Set, Tuple

from src.config import OUTPUT_DIR, RAW_DIR, WORKSPACE_DIR

DEFAULT_RETENTION_HOURS = max(1.0, float(os.getenv("ASSET_RETENTION_HOURS", "48")))

# Managed media extensions eligible for 48h expiry cleanup (never touches .db/.sqlite/models)
_MEDIA_EXTS = {
    ".mp4",
    ".mov",
    ".webm",
    ".mkv",
    ".avi",
    ".mp3",
    ".wav",
    ".m4a",
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".ass",
    ".srt",
    ".vtt",
    ".tmp",
    ".part",
}

_PROTECTED_JSON_NAMES = {
    "preferences.json",
    "api_keys.json",
    "cloned_voices.json",
    "connections.json",
    "projects.json",
    "queue_jobs.json",
    "autopilot_inference_cache.json",
    "subtitle_templates.json",
    "tunnel_status.json",
}

_CLEANUP_LOCK = threading.Lock()
_RETENTION_STATUS_CACHE: Dict[Tuple[str, str], Tuple[float, Dict[str, Any]]] = {}
_LAST_CLEANUP_STATS: Dict[str, Any] = {
    "last_run_at": None,
    "retention_hours": DEFAULT_RETENTION_HOURS,
    "deleted_files": 0,
    "freed_mb": 0.0,
    "expired_versions": 0,
    "expired_exports": 0,
    "expired_artifacts": 0,
}


def parse_iso_utc(raw: Optional[str]) -> Optional[datetime]:
    """Parses ISO-8601 timestamp string safely to UTC-aware datetime."""
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(str(raw).strip().replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        return None


def compute_expiry_iso(created_at_iso: Optional[str], hours: float = DEFAULT_RETENTION_HOURS) -> Optional[str]:
    dt = parse_iso_utc(created_at_iso)
    if not dt:
        return None
    return (dt + timedelta(hours=hours)).isoformat()


def cleanup_job_scratch(work_tmp: Path, job_id: str) -> int:
    """Immediately purges intermediate segments & WAV/ASS scratch files after a render finishes."""
    if not job_id or not work_tmp.exists():
        return 0
    removed = 0
    for p in list(work_tmp.glob(f"{job_id}_*")):
        try:
            if p.is_file() or p.is_symlink():
                p.unlink(missing_ok=True)
                removed += 1
            elif p.is_dir():
                shutil.rmtree(p, ignore_errors=True)
                removed += 1
        except Exception:
            continue
    return removed


def _managed_media_dirs() -> List[Tuple[Path, bool]]:
    """
    Returns (directory, delete_matching_sidecar_json) tuples eligible for age-based purge.
    Excludes hf_cache, torch_cache, assets/fonts, and root database mounts.
    """
    ref_tmp = Path(os.getenv("TMPDIR") or os.getenv("TEMP") or "/tmp") / "studio_refs"
    # Note: OUTPUT_DIR is walked recursively once, so avoid duplicating ready_to_upload/exports/voiceover
    dirs: List[Tuple[Path, bool]] = [
        (OUTPUT_DIR, True),
        (WORKSPACE_DIR / "nexus_tmp", False),
        (WORKSPACE_DIR / "broll_cache", False),
        (WORKSPACE_DIR / "animation" / "episodes", True),
        (WORKSPACE_DIR / "studio_refs", False),
        (WORKSPACE_DIR / "studio_keyframes", False),
        (WORKSPACE_DIR / "director_shots", False),
        (WORKSPACE_DIR / "studio_projects", False),
        (RAW_DIR, False),
        (WORKSPACE_DIR, False),  # only media extensions deleted via _MEDIA_EXTS guard (top-level only)
    ]
    data_dir = Path("/data")
    if data_dir.is_dir():
        dirs.append((data_dir / "studio_refs", False))
    dirs.append((ref_tmp, False))
    return dirs


def _collect_protected_paths() -> Set[Path]:
    """Collects file paths tied to in-flight queued/running renders so active jobs are never disrupted."""
    protected: Set[Path] = set()
    try:
        from src.video_studio.store import get_video_studio_store

        st = get_video_studio_store()
        with st._conn() as conn:
            rows = conn.execute(
                "SELECT artifact_path FROM project_versions WHERE status IN ('queued','running') AND artifact_path IS NOT NULL"
            ).fetchall()
            for r in rows:
                try:
                    protected.add(Path(r["artifact_path"]).resolve())
                except Exception:
                    pass
    except Exception:
        pass

    try:
        from src.autopilot.store import get_autopilot_store

        ap = get_autopilot_store()
        with ap._conn() as conn:
            rows = conn.execute(
                "SELECT output_ref FROM video_jobs WHERE status IN ('queued','running') AND output_ref IS NOT NULL"
            ).fetchall()
            for r in rows:
                try:
                    protected.add(Path(r["output_ref"]).resolve())
                except Exception:
                    pass
    except Exception:
        pass

    try:
        from src.video_engine.director_state import get_director_state_store

        director = get_director_state_store()
        with director._conn() as conn:
            rows = conn.execute(
                """SELECT s.clip_path, s.keyframe_path FROM director_shots s
                JOIN director_runs r ON r.project_id=s.project_id
                WHERE lower(r.state) NOT IN ('completed', 'revision_required', 'failed', 'cancelled')"""
            ).fetchall()
        for row in rows:
            for key in ("clip_path", "keyframe_path"):
                if row[key]:
                    try:
                        protected.add(Path(row[key]).resolve())
                    except Exception:
                        pass
    except Exception:
        pass
    return protected


def _delete_file_with_sidecars(target: Path, remove_sidecar_json: bool) -> Tuple[int, int]:
    """Deletes target file and optional metadata sidecars, returning (count, bytes_freed)."""
    count = 0
    freed = 0
    try:
        resolved = target.resolve()
        size = resolved.stat().st_size if resolved.exists() else 0
        resolved.unlink(missing_ok=True)
        count += 1
        freed += size
        if remove_sidecar_json and resolved.suffix.lower() in (".mp4", ".mov", ".webm", ".mp3"):
            stem, parent = resolved.stem, resolved.parent
            for sc_name in (f"{stem}.json", f"{stem}_metadata.json", f"{stem}.jpg", f"{stem}_thumbnail.jpg"):
                sc = parent / sc_name
                if sc.exists() and sc.is_file() and sc.name not in _PROTECTED_JSON_NAMES:
                    freed += sc.stat().st_size
                    sc.unlink(missing_ok=True)
                    count += 1
    except Exception:
        pass
    return count, freed


def _reconcile_stores(retention_hours: float, dry_run: bool = False) -> Tuple[int, int, int]:
    """Marks missing/expired DB records cleanly while leaving chat messages, scripts & storyboards intact."""
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    reason_msg = f"Automatically deleted after {int(retention_hours)}h retention cleanup to save storage."
    exp_versions = 0
    exp_exports = 0
    exp_artifacts = 0

    try:
        from src.video_studio.store import get_video_studio_store

        st = get_video_studio_store()
        with st._conn() as conn:
            rows = conn.execute(
                "SELECT id, project_id, version_number, status, artifact_path, preview_url, asset_deleted, created_at FROM project_versions"
            ).fetchall()
            for r in rows:
                if r["status"] != "completed" or int(r["asset_deleted"] or 0) == 1:
                    continue
                apath = r["artifact_path"]
                created_dt = parse_iso_utc(r["created_at"])
                age_expired = bool(created_dt and (now - created_dt).total_seconds() >= retention_hours * 3600)
                file_missing = not apath or not Path(apath).exists()
                if file_missing or age_expired:
                    exp_versions += 1
                    if not dry_run:
                        if apath and age_expired and Path(apath).exists():
                            _delete_file_with_sidecars(Path(apath), True)
                        conn.execute(
                            "UPDATE project_versions SET asset_deleted=1, asset_deleted_at=?, asset_deleted_reason=? WHERE id=?",
                            (now_iso, reason_msg, r["id"]),
                        )

            exps = conn.execute(
                "SELECT id, status, output_path, asset_deleted, created_at FROM export_jobs"
            ).fetchall()
            for e in exps:
                if e["status"] != "completed" or int(e["asset_deleted"] or 0) == 1:
                    continue
                opath = e["output_path"]
                created_dt = parse_iso_utc(e["created_at"])
                age_expired = bool(created_dt and (now - created_dt).total_seconds() >= retention_hours * 3600)
                if not opath or not Path(opath).exists() or age_expired:
                    exp_exports += 1
                    if not dry_run:
                        if opath and age_expired and Path(opath).exists():
                            _delete_file_with_sidecars(Path(opath), False)
                        conn.execute(
                            "UPDATE export_jobs SET asset_deleted=1, error_detail=? WHERE id=?",
                            (reason_msg, e["id"]),
                        )
    except Exception:
        pass

    try:
        from src.autopilot.store import get_autopilot_store

        ap = get_autopilot_store()
        with ap._conn() as conn:
            cols = {c["name"] for c in conn.execute("PRAGMA table_info(video_artifacts)").fetchall()}
            if "asset_deleted" not in cols:
                conn.execute("ALTER TABLE video_artifacts ADD COLUMN asset_deleted INTEGER DEFAULT 0")
                conn.execute("ALTER TABLE video_artifacts ADD COLUMN asset_deleted_reason TEXT")
            arts = conn.execute(
                "SELECT id, file_path, asset_deleted, created_at FROM video_artifacts"
            ).fetchall()
            for a in arts:
                if int(a["asset_deleted"] or 0) == 1:
                    continue
                fpath = a["file_path"]
                created_dt = parse_iso_utc(a["created_at"])
                age_expired = bool(created_dt and (now - created_dt).total_seconds() >= retention_hours * 3600)
                if not fpath or not Path(fpath).exists() or age_expired:
                    exp_artifacts += 1
                    if not dry_run:
                        if fpath and age_expired and Path(fpath).exists():
                            _delete_file_with_sidecars(Path(fpath), True)
                        conn.execute(
                            "UPDATE video_artifacts SET asset_deleted=1, asset_deleted_reason=? WHERE id=?",
                            (reason_msg, a["id"]),
                        )
    except Exception:
        pass

    return exp_versions, exp_exports, exp_artifacts


def cleanup_expired_assets(max_age_hours: Optional[float] = None, dry_run: bool = False) -> Dict[str, Any]:
    """
    Deletes rendered videos, exports, voiceovers, uploads, and temp scratch assets older
    than `max_age_hours` (default 48h), then reconciles Studio & Autopilot metadata.
    """
    hours = float(max_age_hours if max_age_hours is not None else DEFAULT_RETENTION_HOURS)
    cutoff_ts = time.time() - (hours * 3600.0)
    with _CLEANUP_LOCK:
        protected = _collect_protected_paths()
        deleted_files = 0
        freed_bytes = 0
        seen: Set[Path] = set()

        for base_dir, remove_sidecars in _managed_media_dirs():
            if not base_dir.exists() or not base_dir.is_dir():
                continue
            iterator: Iterable[Path] = base_dir.rglob("*") if base_dir != WORKSPACE_DIR else base_dir.iterdir()
            for item in list(iterator):
                try:
                    if not item.is_file():
                        continue
                    resolved = item.resolve()
                    if resolved in seen or resolved in protected:
                        continue
                    seen.add(resolved)
                    if item.name in _PROTECTED_JSON_NAMES:
                        continue
                    ext = item.suffix.lower()
                    # In root WORKSPACE_DIR never delete subdirs or database/config files
                    if ext not in _MEDIA_EXTS:
                        continue
                    st = item.stat()
                    if st.st_mtime < cutoff_ts:
                        if dry_run:
                            deleted_files += 1
                            freed_bytes += st.st_size
                        else:
                            cnt, f_bytes = _delete_file_with_sidecars(resolved, remove_sidecars)
                            deleted_files += cnt
                            freed_bytes += f_bytes
                except Exception:
                    continue

            # Remove empty temporary subfolders inside nexus_tmp / broll_cache / exports
            if not dry_run and base_dir.name in (
                "nexus_tmp", "broll_cache", "exports", "studio_refs", "studio_keyframes", "director_shots",
            ):
                for sub in sorted(base_dir.rglob("*"), reverse=True):
                    if sub.is_dir():
                        try:
                            sub.rmdir()
                        except Exception:
                            pass

        exp_v, exp_e, exp_a = _reconcile_stores(hours, dry_run=dry_run)
        summary = {
            "ok": True,
            "last_run_at": datetime.now(timezone.utc).isoformat(),
            "retention_hours": hours,
            "dry_run": dry_run,
            "deleted_files": deleted_files,
            "freed_mb": round(freed_bytes / (1024 * 1024), 2),
            "expired_versions": exp_v,
            "expired_exports": exp_e,
            "expired_artifacts": exp_a,
        }
        if not dry_run:
            _LAST_CLEANUP_STATS.update(summary)
        _RETENTION_STATUS_CACHE.clear()
        return summary


def find_expired_asset_record(filename_or_path: str) -> Optional[Dict[str, Any]]:
    """Checks if a requested media filename belongs to an expired/deleted Studio version or Autopilot artifact."""
    fname = Path((filename_or_path or "").strip().split("?")[0]).name
    if not fname:
        return None
    try:
        from src.video_studio.store import get_video_studio_store

        st = get_video_studio_store()
        with st._conn() as conn:
            row = conn.execute(
                """SELECT id, project_id, version_number, asset_deleted, asset_deleted_at, asset_deleted_reason, preview_url, artifact_path
                FROM project_versions
                WHERE preview_url LIKE ? OR artifact_path LIKE ?
                ORDER BY created_at DESC LIMIT 1""",
                (f"%{fname}%", f"%{fname}%"),
            ).fetchone()
            if row and (int(row["asset_deleted"] or 0) == 1 or not (row["artifact_path"] and Path(row["artifact_path"]).exists())):
                return {
                    "expired": True,
                    "source": "video_studio",
                    "project_id": row["project_id"],
                    "version_id": row["id"],
                    "version_number": int(row["version_number"]),
                    "deleted_at": row["asset_deleted_at"],
                    "reason": row["asset_deleted_reason"] or f"Video expired and auto-deleted after {int(DEFAULT_RETENTION_HOURS)}h cleanup.",
                }
    except Exception:
        pass

    try:
        from src.autopilot.store import get_autopilot_store

        ap = get_autopilot_store()
        with ap._conn() as conn:
            row = conn.execute(
                "SELECT id, job_id, file_path, asset_deleted, asset_deleted_reason, created_at FROM video_artifacts WHERE file_path LIKE ? ORDER BY created_at DESC LIMIT 1",
                (f"%{fname}%",),
            ).fetchone()
            if row and (int(row["asset_deleted"] or 0) == 1 or not Path(row["file_path"]).exists()):
                return {
                    "expired": True,
                    "source": "autopilot",
                    "artifact_id": row["id"],
                    "job_id": row["job_id"],
                    "deleted_at": compute_expiry_iso(row["created_at"]),
                    "reason": row["asset_deleted_reason"] or f"Autopilot video deleted after {int(DEFAULT_RETENTION_HOURS)}h retention cleanup.",
                }
    except Exception:
        pass
    return None


def _fast_scandir_media(
    base_dir: Path,
    *,
    recursive: bool,
    seen: Set[str],
    deadline_ts: float,
    max_entries: int = 2500,
) -> Tuple[int, int, bool]:
    """Iterative non-blocking os.scandir walker bounded by time & entry limits for FUSE/network buckets."""
    total_bytes = 0
    total_files = 0
    partial = False
    scanned = 0
    stack: List[str] = [str(base_dir)]

    while stack:
        if time.monotonic() >= deadline_ts or scanned >= max_entries:
            partial = True
            break
        cur = stack.pop()
        try:
            with os.scandir(cur) as it:
                for entry in it:
                    scanned += 1
                    if scanned >= max_entries or time.monotonic() >= deadline_ts:
                        partial = True
                        break
                    try:
                        if entry.is_dir(follow_symlinks=False):
                            if recursive:
                                stack.append(entry.path)
                        elif entry.is_file(follow_symlinks=False):
                            ext = os.path.splitext(entry.name)[1].lower()
                            if ext not in _MEDIA_EXTS:
                                continue
                            if entry.path not in seen:
                                seen.add(entry.path)
                                total_bytes += entry.stat(follow_symlinks=False).st_size
                                total_files += 1
                    except Exception:
                        continue
        except Exception:
            continue
    return total_files, total_bytes, partial


def get_retention_status() -> Dict[str, Any]:
    """Returns storage footprint across managed video/scratch folders with a 60s TTL cache and 1.2s FUSE budget."""
    cache_key = (str(OUTPUT_DIR), str(WORKSPACE_DIR))
    cached = _RETENTION_STATUS_CACHE.get(cache_key)
    if cached and (time.monotonic() - cached[0]) < 60.0:
        return dict(cached[1])

    total_bytes = 0
    total_files = 0
    partial = False
    seen: Set[str] = set()
    deadline_ts = time.monotonic() + 1.2

    for base_dir, _ in _managed_media_dirs():
        if time.monotonic() >= deadline_ts:
            partial = True
            break
        if not base_dir.exists() or not base_dir.is_dir():
            continue
        f_cnt, b_cnt, is_part = _fast_scandir_media(
            base_dir,
            recursive=(base_dir != WORKSPACE_DIR),
            seen=seen,
            deadline_ts=deadline_ts,
        )
        total_files += f_cnt
        total_bytes += b_cnt
        partial = partial or is_part

    result = {
        "retention_hours": DEFAULT_RETENTION_HOURS,
        "managed_files": total_files,
        "managed_size_mb": round(total_bytes / (1024 * 1024), 2),
        "scan_partial": partial,
        "last_cleanup": dict(_LAST_CLEANUP_STATS),
    }
    _RETENTION_STATUS_CACHE[cache_key] = (time.monotonic(), result)
    return dict(result)
