"""
YouTube Data API v3 Daily Quota Manager, Overflow Scheduler & Storage Purge.
Tracks the strict 10,000 unit/day limit (~1,600 units per video insert, max 6/day),
schedules overflow videos into upcoming publication windows, and purges uploaded local files.
"""

from __future__ import annotations

import json
import os
import shutil
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from src.config import OUTPUT_DIR, WORKSPACE_DIR

TRACKER_FILE = WORKSPACE_DIR / "youtube_quota_tracker.json"
DAILY_QUOTA_LIMIT = int(os.environ.get("YOUTUBE_DAILY_QUOTA_LIMIT", "150000"))
COST_PER_UPLOAD = 1600
MAX_UPLOADS_PER_DAY = DAILY_QUOTA_LIMIT // COST_PER_UPLOAD  # ~93 uploads at 150k units/day
MIN_UPLOAD_INTERVAL_SEC = int(os.environ.get("YOUTUBE_MIN_UPLOAD_INTERVAL_SEC", "180"))  # 3m anti-ban cooldown
SAFE_DAILY_UPLOAD_CAP = int(os.environ.get("YOUTUBE_SAFE_DAILY_CAP", "30"))  # Safe daily burst cap


def _get_current_quota_cycle() -> str:
    """
    Returns current YouTube quota cycle date string based on Pacific Time (00:00 PT reset / 08:00 UTC).
    """
    utc_now = datetime.now(timezone.utc)
    pt_now = utc_now - timedelta(hours=8)
    return pt_now.strftime("%Y-%m-%d")


def _get_next_reset_iso() -> str:
    """
    Calculates the ISO timestamp of the next YouTube daily quota reset (next 00:00 PT / 08:00 UTC).
    """
    utc_now = datetime.now(timezone.utc)
    pt_now = utc_now - timedelta(hours=8)
    next_pt_midnight = (pt_now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    next_reset_utc = next_pt_midnight + timedelta(hours=8)
    return next_reset_utc.isoformat()


def get_daily_quota_tracker() -> Dict[str, Any]:
    """
    Loads persistent quota usage. Resets daily counters when a new quota cycle begins.
    """
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    current_cycle = _get_current_quota_cycle()

    data: Dict[str, Any] = {}
    if TRACKER_FILE.exists():
        try:
            with open(TRACKER_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception:
            data = {}

    if data.get("cycle_date") != current_cycle:
        # Day reset
        data = {
            "cycle_date": current_cycle,
            "daily_limit_units": DAILY_QUOTA_LIMIT,
            "cost_per_upload": COST_PER_UPLOAD,
            "units_used": 0,
            "units_remaining": DAILY_QUOTA_LIMIT,
            "uploads_today": 0,
            "max_daily_uploads": MAX_UPLOADS_PER_DAY,
            "last_upload_at": None,
            "next_reset_at": _get_next_reset_iso(),
            "history": data.get("history", [])[-50:],  # preserve recent receipts
        }
        _save_tracker(data)

    # Recalculate remaining to ensure integrity
    used = int(data.get("units_used", 0))
    limit = max(DAILY_QUOTA_LIMIT, int(data.get("daily_limit_units", DAILY_QUOTA_LIMIT)))
    max_uploads = limit // COST_PER_UPLOAD
    data["daily_limit_units"] = limit
    data["max_daily_uploads"] = max_uploads
    data["units_remaining"] = max(0, limit - used)
    data["uploads_remaining"] = max(0, data["units_remaining"] // COST_PER_UPLOAD)
    data["percent_used"] = round((used / max(1, limit)) * 100, 1)
    data["percent_remaining"] = round(max(0.0, 100.0 - data["percent_used"]), 1)
    data["safe_daily_cap"] = SAFE_DAILY_UPLOAD_CAP
    data["min_upload_interval_sec"] = MIN_UPLOAD_INTERVAL_SEC

    cooldown_rem = 0
    last_at = data.get("last_upload_at")
    if last_at:
        try:
            elapsed = (datetime.now() - datetime.fromisoformat(last_at)).total_seconds()
            cooldown_rem = max(0, int(MIN_UPLOAD_INTERVAL_SEC - elapsed))
        except Exception:
            cooldown_rem = 0
    data["cooldown_remaining_sec"] = cooldown_rem
    data["can_upload"] = (
        data["units_remaining"] >= COST_PER_UPLOAD
        and data.get("uploads_today", 0) < max_uploads
        and data.get("uploads_today", 0) < SAFE_DAILY_UPLOAD_CAP
    )
    data["next_reset_at"] = _get_next_reset_iso()
    return data


def _save_tracker(data: Dict[str, Any]) -> None:
    """
    Atomically writes quota tracker to disk.
    """
    try:
        temp_file = TRACKER_FILE.with_suffix(".tmp")
        with open(temp_file, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
        shutil.move(temp_file, TRACKER_FILE)
    except Exception as e:
        print(f"[!] Warning: Failed saving quota tracker: {e}")


def can_upload_today(cost: int = COST_PER_UPLOAD) -> Tuple[bool, str, Dict[str, Any]]:
    """
    Checks whether a new video upload can be executed within the daily quota & safe anti-ban cap.
    """
    tracker = get_daily_quota_tracker()
    max_up = tracker.get("max_daily_uploads", MAX_UPLOADS_PER_DAY)
    limit_u = tracker.get("daily_limit_units", DAILY_QUOTA_LIMIT)
    if tracker["units_remaining"] < cost or tracker["uploads_today"] >= max_up:
        msg = (
            f"Daily YouTube API quota reached: {tracker['uploads_today']}/{max_up} uploads used "
            f"({tracker['units_used']}/{limit_u} units). Resets at {tracker['next_reset_at']}."
        )
        return False, msg, tracker
    if tracker["uploads_today"] >= SAFE_DAILY_UPLOAD_CAP:
        msg = f"Anti-ban safe daily cap reached ({tracker['uploads_today']}/{SAFE_DAILY_UPLOAD_CAP} uploads today)."
        return False, msg, tracker

    return True, "Quota available", tracker


def check_rate_limit_cooldown(title: Optional[str] = None) -> Tuple[bool, int, str]:
    """
    Anti-ban guard: enforces minimum cooldown between uploads and blocks duplicate titles.
    Returns (is_ready, wait_seconds, reason).
    """
    tracker = get_daily_quota_tracker()
    if title:
        norm = " ".join(title.lower().split())
        for h in tracker.get("history", []):
            if " ".join(str(h.get("title", "")).lower().split()) == norm:
                return False, 0, f"Duplicate title blocked to prevent spam flag: {title}"
    wait_sec = int(tracker.get("cooldown_remaining_sec", 0))
    if wait_sec > 0:
        return False, wait_sec, f"Anti-ban cooldown active: wait {wait_sec}s before next upload"
    return True, 0, "Ready"


def record_successful_upload(
    video_id: str,
    title: str,
    file_path: Optional[str] = None,
    cost: int = COST_PER_UPLOAD,
) -> Dict[str, Any]:
    """
    Records an executed video upload, consuming 1,600 quota units and logging receipt.
    """
    tracker = get_daily_quota_tracker()
    tracker["units_used"] = min(DAILY_QUOTA_LIMIT, tracker.get("units_used", 0) + cost)
    tracker["units_remaining"] = max(0, DAILY_QUOTA_LIMIT - tracker["units_used"])
    tracker["uploads_today"] = tracker.get("uploads_today", 0) + 1
    tracker["uploads_remaining"] = max(0, tracker["units_remaining"] // COST_PER_UPLOAD)
    tracker["can_upload"] = tracker["units_remaining"] >= COST_PER_UPLOAD and tracker["uploads_today"] < MAX_UPLOADS_PER_DAY
    tracker["last_upload_at"] = datetime.now().isoformat()

    receipt = {
        "video_id": video_id,
        "title": title,
        "file": str(file_path) if file_path else None,
        "cost_units": cost,
        "timestamp": datetime.now().isoformat(),
    }
    history = tracker.get("history", [])
    history.append(receipt)
    tracker["history"] = history[-100:]

    _save_tracker(tracker)
    print(f"[📊 Quota Tracker] Consumed {cost} units. Used: {tracker['units_used']}/{DAILY_QUOTA_LIMIT} "
          f"({tracker['uploads_today']}/{MAX_UPLOADS_PER_DAY} uploads). Remaining: {tracker['uploads_remaining']} uploads.")
    return tracker


def record_quota_exhausted(reason: str = "YouTube 429 Daily Upload Limit Exceeded") -> Dict[str, Any]:
    """
    Marks the daily quota as fully exhausted if YouTube API throws a 429 quota exception.
    """
    tracker = get_daily_quota_tracker()
    tracker["units_used"] = DAILY_QUOTA_LIMIT
    tracker["units_remaining"] = 0
    tracker["uploads_remaining"] = 0
    tracker["can_upload"] = False
    tracker["last_error"] = reason
    _save_tracker(tracker)
    return tracker


def calculate_next_schedule_slot() -> datetime:
    """
    Calculates the next available scheduled release time.
    Distributes videos across peak engagement slots (14:00, 17:00, 20:00 local time).
    If today's slots are filled or quota exhausted, advances to tomorrow or subsequent days.
    """
    from src.web_studio.social_manager import list_scheduled_posts

    existing_posts = list_scheduled_posts(platform="youtube")
    scheduled_times = {p.get("scheduled_time") for p in existing_posts if p.get("status") in ("scheduled", "queued_quota_reset")}

    peak_hours = [14, 17, 20]  # 2:00 PM, 5:00 PM, 8:00 PM
    now = datetime.now()

    # If quota exhausted today, start searching from tomorrow
    tracker = get_daily_quota_tracker()
    start_day_offset = 0 if tracker["can_upload"] else 1

    for day_offset in range(start_day_offset, 30):
        target_date = now.date() + timedelta(days=day_offset)
        for hour in peak_hours:
            candidate_dt = datetime(target_date.year, target_date.month, target_date.day, hour, 0, 0)
            if candidate_dt > now + timedelta(hours=1):
                iso_slot = candidate_dt.isoformat()
                if iso_slot not in scheduled_times:
                    return candidate_dt

    # Fallback: tomorrow at 17:00
    return (now + timedelta(days=1)).replace(hour=17, minute=0, second=0, microsecond=0)


def schedule_overflow_video(
    video_path: Path,
    title: str,
    description: str = "",
    tags: Optional[List[str]] = None,
    streamer_name: str = "",
) -> Dict[str, Any]:
    """
    Places an upload-ready video into the release schedule when YouTube daily quota is exceeded.
    Stages the video safely and records it in workspace/scheduled_posts.json.
    """
    from src.web_studio.social_manager import create_scheduled_post

    video_path = Path(video_path).resolve()
    slot_dt = calculate_next_schedule_slot()
    iso_time = slot_dt.isoformat()

    # Copy video to persistent staging directory so it isn't deleted until scheduled upload runs
    ready_dir = OUTPUT_DIR / "ready_to_upload"
    ready_dir.mkdir(parents=True, exist_ok=True)
    staged_video = ready_dir / video_path.name
    if video_path.exists() and not staged_video.exists():
        shutil.copy2(video_path, staged_video)

    clip_id = video_path.stem
    post = create_scheduled_post(
        clip_id=clip_id,
        platform="youtube",
        title=title,
        caption=description,
        tags=tags or ["#shorts", "#viral", "#gaming"],
        scheduled_time=iso_time,
        status="scheduled",
    )

    print(f"\n[📅 Quota Overflow Scheduled] Daily upload limit active.")
    print(f"[*] Post '{title}' safely staged and scheduled for: {slot_dt.strftime('%A, %b %d at %I:%M %p')}")
    print(f"[*] Staged File: {staged_video.name}")

    return {
        "scheduled": True,
        "post_id": post["id"],
        "scheduled_time": iso_time,
        "staged_file": str(staged_video),
        "title": title,
    }


def purge_uploaded_file(file_path: str | Path, video_id: Optional[str] = None) -> Dict[str, Any]:
    """
    Deletes the heavy local rendered video file after a successful YouTube upload.
    Prevents storage bloat while keeping metadata, logs, and video URL intact.
    """
    p = Path(file_path).resolve()
    purged = False
    freed_bytes = 0

    if p.exists() and p.is_file():
        try:
            freed_bytes = p.stat().st_size
            p.unlink()
            purged = True
            mb = freed_bytes / (1024 * 1024)
            print(f"[🧹 Storage Purged] Successfully deleted uploaded file '{p.name}' ({mb:.2f} MB freed).")
        except Exception as e:
            print(f"[!] Warning: Could not purge uploaded file {p.name}: {e}")

    # Also clean up ready_to_upload copy if present
    ready_copy = OUTPUT_DIR / "ready_to_upload" / p.name
    if ready_copy.exists() and ready_copy.is_file():
        try:
            ready_copy.unlink()
            print(f"[🧹 Storage Purged] Deleted staged copy from ready_to_upload/{p.name}.")
        except Exception:
            pass

    return {
        "purged": purged,
        "freed_bytes": freed_bytes,
        "file_name": p.name,
        "video_id": video_id,
    }
