"""
Idempotent YouTube Data API & Instagram Graph API Publishing Coordinator.
Prevents duplicate uploads and retries each platform independently.
"""

from __future__ import annotations

import os
import uuid
from typing import Any, Dict, List

from src.autopilot.store import AutopilotStore, utc_now_iso
from src.social_hub.publisher import publish_to_platform
from src.youtube_auth import TOKEN_FILE as YT_TOKEN_FILE, get_authenticated_service
from src.youtube_quota_manager import can_upload_today, record_successful_upload


def _publish_youtube_real(file_path: str, yt_meta: Dict[str, Any]) -> Dict[str, Any]:
    if not YT_TOKEN_FILE.exists():
        return {"status": "skipped_not_connected", "error": "YouTube OAuth token not connected yet."}
    allowed, reason, _ = can_upload_today()
    if not allowed:
        return {"status": "deferred_quota", "error": reason}

    from googleapiclient.http import MediaFileUpload

    yt = get_authenticated_service()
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
) -> List[Dict[str, Any]]:
    """Publishes to enabled platforms independently with idempotency protection and kill-switch check."""
    cfg = store.get_config()
    if not cfg.get("enabled", False):
        return [{"platform": "all", "status": "aborted_kill_switch", "error": "Autopilot Master Switch is OFF."}]

    results: List[Dict[str, Any]] = []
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
            if platform == "youtube":
                res = _publish_youtube_real(file_path, metadata.get("youtube", {}))
            else:
                fname = file_path.replace("\\", "/").split("/")[-1]
                video_url = f"{public_base}/api/media/{fname}" if public_base else ""
                ig_meta = metadata.get("instagram", {})
                res = publish_to_platform("instagram", ig_meta.get("caption", ""), video_url=video_url, title="")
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
