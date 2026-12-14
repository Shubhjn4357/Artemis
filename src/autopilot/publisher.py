"""
Idempotent YouTube Data API & Instagram Graph API Publishing Coordinator.
Prevents duplicate uploads and retries each platform independently.
"""

from __future__ import annotations

import json
import os
import uuid
from pathlib import Path
from typing import Any, Dict, List

from src.autopilot.store import AutopilotStore, utc_now_iso
from src.social_hub.publisher import publish_to_platform
from src.youtube_auth import TOKEN_FILE as YT_TOKEN_FILE, get_authenticated_service
from src.youtube_quota_manager import can_upload_today, record_successful_upload


def published_today_count(store: AutopilotStore) -> int:
    with store._conn() as conn:
        row = conn.execute(
            "SELECT COUNT(DISTINCT artifact_id) FROM publishing_jobs WHERE status='published' AND date(updated_at)=date('now')"
        ).fetchone()
    return int(row[0] or 0)


def has_deferred_publications(store: AutopilotStore, platforms: Dict[str, bool]) -> bool:
    enabled = [p for p in ("youtube", "instagram") if platforms.get(p, False)]
    if not enabled:
        return False
    marks = ",".join("?" for _ in enabled)
    with store._conn() as conn:
        row = conn.execute(
            f"SELECT 1 FROM publishing_jobs WHERE status='deferred_quota' AND platform IN ({marks}) LIMIT 1",
            enabled,
        ).fetchone()
    return row is not None


def resume_deferred_publications(store: AutopilotStore, platforms: Dict[str, bool]) -> List[Dict[str, Any]]:
    """Retry quota-deferred platform posts from their original QA-passed artifacts."""
    cfg = store.get_config()
    try:
        daily_limit = max(1, int(cfg.get("daily_publish_limit", 1)))
    except (TypeError, ValueError):
        daily_limit = 1
    if published_today_count(store) >= daily_limit:
        return []

    with store._conn() as conn:
        rows = conn.execute(
            """SELECT DISTINCT a.id, a.file_path, a.metadata_json
            FROM publishing_jobs p JOIN video_artifacts a ON a.id=p.artifact_id
            WHERE p.status='deferred_quota' AND a.qa_passed=1
            ORDER BY a.created_at ASC"""
        ).fetchall()

    results: List[Dict[str, Any]] = []
    for row in rows:
        if published_today_count(store) >= daily_limit:
            break
        artifact_path = Path(str(row["file_path"] or ""))
        if not artifact_path.is_file():
            with store._conn() as conn:
                conn.execute(
                    "UPDATE publishing_jobs SET status='expired', last_error=?, updated_at=? WHERE artifact_id=? AND status='deferred_quota'",
                    ("Quota-deferred artifact has expired or was cleaned up before its publish window.", utc_now_iso(), row["id"]),
                )
            continue
        try:
            metadata = json.loads(str(row["metadata_json"] or "{}"))
        except (TypeError, ValueError):
            metadata = {}
        results.extend(publish_artifact_idempotent(
            store,
            artifact_id=str(row["id"]),
            file_path=str(artifact_path),
            metadata=metadata if isinstance(metadata, dict) else {},
            platforms=platforms,
        ))
    return results


def _get_synced_youtube_service():
    from src.social_hub.oauth_registry import CONNECTIONS_FILE, _read_json
    conns = _read_json(CONNECTIONS_FILE, {})
    yt_conn = conns.get("youtube") or {}
    token = str(yt_conn.get("access_token") or "").strip()
    if not token:
        return None
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from src.social_hub.oauth_registry import get_app_credentials

    app_cid, app_csec = get_app_credentials("youtube")
    creds = Credentials(
        token=token,
        refresh_token=yt_conn.get("refresh_token") or None,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=yt_conn.get("client_id") or app_cid or os.getenv("GOOGLE_CLIENT_ID") or os.getenv("YOUTUBE_CLIENT_ID") or None,
        client_secret=yt_conn.get("client_secret") or app_csec or os.getenv("GOOGLE_CLIENT_SECRET") or os.getenv("YOUTUBE_CLIENT_SECRET") or None,
    )
    return build("youtube", "v3", credentials=creds)


def _publish_youtube_real(file_path: str, yt_meta: Dict[str, Any]) -> Dict[str, Any]:
    yt = None
    if YT_TOKEN_FILE.exists():
        yt = get_authenticated_service()
    else:
        yt = _get_synced_youtube_service()
    if yt is None:
        return {"status": "skipped_not_connected", "error": "YouTube OAuth token not connected yet."}
    allowed, reason, _ = can_upload_today()
    if not allowed:
        return {"status": "deferred_quota", "error": reason}

    from googleapiclient.http import MediaFileUpload
    body = {
        "snippet": {
            "title": yt_meta.get("title", "Artemis Short")[:100],
            "description": yt_meta.get("description", "")[:4900],
            "tags": yt_meta.get("keywords", ["Shorts"]),
            "categoryId": yt_meta.get("category_id", "22"),
        },
        "status": {
            "privacyStatus": yt_meta.get("privacy_status", "private"),
            "selfDeclaredMadeForKids": bool(yt_meta.get("made_for_kids", False)),
        },
    }
    media = MediaFileUpload(file_path, chunksize=1024 * 1024 * 4, resumable=True, mimetype="video/mp4")
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp = None
    while resp is None:
        _, resp = req.next_chunk()
    vid = resp.get("id", "")
    url = f"https://www.youtube.com/shorts/{vid}" if vid else ""
    if vid:
        record_successful_upload(vid, body["snippet"]["title"], file_path)
    return {"status": "published" if vid else "error", "platform_post_id": vid, "published_url": url}


def publish_artifact_idempotent(
    store: AutopilotStore,
    artifact_id: str,
    file_path: str,
    metadata: Dict[str, Any],
    platforms: Dict[str, bool],
    force_publish: bool = False,
) -> List[Dict[str, Any]]:
    """Publishes to enabled platforms independently with idempotency protection and kill-switch check."""
    cfg = store.get_config()
    if not force_publish and not cfg.get("enabled", False):
        return [{"platform": "all", "status": "aborted_kill_switch", "error": "Autopilot Master Switch is OFF."}]

    results: List[Dict[str, Any]] = []
    # The user-facing quota is a global daily cap across all enabled destinations.
    # Count successful posts from SQLite so Instagram follows the same limit as YouTube.
    try:
        daily_limit = max(1, int(cfg.get("daily_publish_limit", 1)))
    except (TypeError, ValueError):
        daily_limit = 1
    space_host = os.getenv("SPACE_HOST", "").strip()
    public_base = (os.getenv("PUBLIC_BACKEND_URL") or (f"https://{space_host}" if space_host else "")).rstrip("/")

    for platform in ("youtube", "instagram"):
        if not platforms.get(platform, False):
            continue
        idem_key = f"{artifact_id}:{platform}"
        with store._conn() as conn:
            existing = conn.execute(
                "SELECT * FROM publishing_jobs WHERE idempotency_key=?",
                (idem_key,),
            ).fetchone()
            if existing and existing["status"] == "published":
                results.append(dict(existing))
                continue

        pub_id = existing["id"] if existing else f"pub-{uuid.uuid4().hex[:8]}"
        attempt = (int(existing["attempt_count"]) + 1) if existing else 1
        now = utc_now_iso()

        try:
            published_today = published_today_count(store)
            if int(published_today) >= daily_limit:
                res = {
                    "status": "deferred_quota",
                    "error": f"Daily publishing limit reached ({daily_limit}); this platform was not sent.",
                }
            elif platform == "youtube":
                res = _publish_youtube_real(file_path, metadata.get("youtube", {}))
            else:
                fname = file_path.replace("\\", "/").split("/")[-1]
                base = public_base
                if not base and os.environ.get("SPACE_HOST"):
                    base = f"https://{os.environ['SPACE_HOST'].strip('/')}"
                video_url = f"{base}/api/media/{fname}" if base else ""
                ig_meta = metadata.get("instagram", {})
                res = publish_to_platform(platform, ig_meta.get("caption", ""), video_url=video_url, title="")
                if res.get("post_id"):
                    res["platform_post_id"] = res["post_id"]
                    res["published_url"] = f"https://www.instagram.com/reel/{res['post_id']}/"
        except Exception as exc:
            res = {"status": "error", "error": str(exc)}

        status = res.get("status", "error")
        with store._conn() as conn:
            conn.execute(
                """INSERT OR REPLACE INTO publishing_jobs
                (id, idempotency_key, artifact_id, platform, status, attempt_count, platform_post_id, published_url, last_error, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    pub_id,
                    idem_key,
                    artifact_id,
                    platform,
                    status,
                    attempt,
                    res.get("platform_post_id"),
                    res.get("published_url"),
                    res.get("error"),
                    existing["created_at"] if existing else now,
                    now,
                ),
            )
        results.append({"id": pub_id, "platform": platform, "status": status, **res})

    return results
