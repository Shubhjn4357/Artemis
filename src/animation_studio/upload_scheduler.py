"""
Persistent Upload Schedule Queue for Quota-Deferred & Longform Videos.
Schedules stuck or newly rendered videos into upcoming YouTube quota slots,
publishes due items with anti-ban cooldowns, and auto-cleans local files.
"""

from __future__ import annotations

import gc
import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List

from src.animation_studio.blocktoon_story_gen import EPISODES_DIR
from src.animation_studio.published_records import record_and_cleanup_published_video
from src.config import WORKSPACE_DIR
from src.youtube_auth import get_authenticated_service
from src.youtube_quota_manager import (
    calculate_next_schedule_slot,
    can_upload_today,
    check_rate_limit_cooldown,
    record_successful_upload,
)

SCHEDULE_FILE = WORKSPACE_DIR / "scheduled_uploads.json"


def load_scheduled_uploads() -> List[Dict[str, Any]]:
    if SCHEDULE_FILE.exists():
        try:
            return json.loads(SCHEDULE_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return []


def _save_scheduled_uploads(items: List[Dict[str, Any]]) -> None:
    SCHEDULE_FILE.parent.mkdir(parents=True, exist_ok=True)
    SCHEDULE_FILE.write_text(json.dumps(items, indent=2), encoding="utf-8")


def enqueue_video_for_schedule(
    mp4_path: Path,
    title: str,
    description: str = "",
    cover_path: str = "",
    is_short: bool = False,
    privacy_status: str = "public",
    tags: Optional[List[str]] = None,
    playlist_id: str = "PLebGF3_yjFS4",
    category_id: str = "27",
) -> Dict[str, Any]:
    items = load_scheduled_uploads()
    existing_paths = {it.get("mp4_path") for it in items if it.get("status") == "scheduled"}
    resolved = str(mp4_path.resolve())
    if resolved in existing_paths:
        existing = next(it for it in items if it.get("mp4_path") == resolved)
        existing["privacy_status"] = privacy_status
        if cover_path:
            existing["cover_path"] = cover_path
        if tags:
            existing["tags"] = tags
        if playlist_id:
            existing["playlist_id"] = playlist_id
        _save_scheduled_uploads(items)
        return existing

    base_slot = calculate_next_schedule_slot()
    pending_count = sum(1 for it in items if it.get("status") == "scheduled")
    slot = base_slot + timedelta(minutes=5 * pending_count)

    entry = {
        "id": f"sched_{mp4_path.stem}",
        "mp4_path": resolved,
        "cover_path": cover_path,
        "title": title,
        "description": description or f"{title}\n\n#TechSimplified #HinglishTech #Engineering",
        "is_short": is_short,
        "privacy_status": privacy_status,
        "tags": tags or [],
        "playlist_id": playlist_id,
        "category_id": category_id,
        "scheduled_for": slot.isoformat(),
        "status": "scheduled",
        "created_at": datetime.now().isoformat(),
    }
    items.append(entry)
    _save_scheduled_uploads(items)
    return entry


def enqueue_stuck_episodes() -> List[Dict[str, Any]]:
    """Finds any unuploaded .mp4 files in output/blocktoon_episodes and queues them."""
    added: List[Dict[str, Any]] = []
    if not EPISODES_DIR.exists():
        return added
    for mp4 in sorted(EPISODES_DIR.glob("*.mp4")):
        added.append(enqueue_video_for_schedule(mp4, f"What-If Animated Episode ({mp4.stem}) #Shorts", is_short=True))
    return added


def process_due_scheduled_uploads() -> Dict[str, Any]:
    from googleapiclient.http import MediaFileUpload

    items = load_scheduled_uploads()
    now = datetime.now()
    published: List[Dict[str, Any]] = []
    yt = None

    for it in items:
        if it.get("status") != "scheduled":
            continue
        due_at = datetime.fromisoformat(it["scheduled_for"])
        if due_at > now:
            continue
        ok, reason, _ = can_upload_today()
        if not ok:
            _save_scheduled_uploads(items)
            return {"status": "quota_deferred", "reason": reason, "published": published}
        ready, _, cd_reason = check_rate_limit_cooldown(it["title"])
        if not ready:
            _save_scheduled_uploads(items)
            return {"status": "cooldown_deferred", "reason": cd_reason, "published": published}

        p = Path(it["mp4_path"])
        if not p.exists():
            it["status"] = "missing_file"
            continue

        if yt is None:
            yt = get_authenticated_service()
        body = {
            "snippet": {
                "title": it["title"][:100],
                "description": it["description"][:5000],
                "tags": it.get("tags", [])[:30],
                "categoryId": it.get("category_id", "27"),
            },
            "status": {"privacyStatus": it.get("privacy_status", "public"), "selfDeclaredMadeForKids": False},
        }
        media = MediaFileUpload(str(p), chunksize=8 * 1024 * 1024, resumable=True, mimetype="video/mp4")
        req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
        resp = None
        while resp is None:
            _, resp = req.next_chunk()
        vid = resp["id"]
        del media, req
        gc.collect()

        playlist_id = it.get("playlist_id")
        if playlist_id:
            try:
                yt.playlistItems().insert(
                    part="snippet",
                    body={"snippet": {"playlistId": playlist_id, "resourceId": {"kind": "youtube#video", "videoId": vid}}},
                ).execute()
            except Exception as pl_err:
                print(f"[!] Playlist insert failed for {vid}: {pl_err}")

        cov = Path(it.get("cover_path", "")) if it.get("cover_path") else None
        if cov and cov.exists():
            try:
                tmedia = MediaFileUpload(str(cov), mimetype="image/jpeg")
                yt.thumbnails().set(videoId=vid, media_body=tmedia).execute()
                del tmedia
                cov.unlink(missing_ok=True)
            except Exception:
                pass

        record_successful_upload(vid, it["title"], str(p))
        rec = record_and_cleanup_published_video(vid, it["title"], local_path=p, is_short=it.get("is_short", False))
        it["status"] = "published"
        it["watch_url"] = rec["watch_url"]
        published.append(rec)
        _save_scheduled_uploads(items)

    _save_scheduled_uploads(items)
    return {"status": "ok", "published": published, "remaining_scheduled": sum(1 for i in items if i["status"] == "scheduled")}
