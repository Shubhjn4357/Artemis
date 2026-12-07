"""
YouTube Data API v3 Shorts Publisher & Daily Quota Guard.
Enforces the 10,000 unit/day limit (~1,600 units per upload, max 6 videos/day),
routes quota overflows to automated scheduling, and purges uploaded local video files.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional
import random
import time

from googleapiclient.http import MediaFileUpload

from src.youtube_auth import (
    TOKEN_FILE,
    get_authenticated_service,
    get_channel_info,
)
from src.youtube_quota_manager import (
    can_upload_today,
    purge_uploaded_file,
    record_quota_exhausted,
    record_successful_upload,
    schedule_overflow_video,
)


def upload_short(
    file_path: Optional[str | Path] = None,
    title: str = "Viral Short",
    description: str = "",
    tags: Optional[List[str]] = None,
    privacy_status: str = "public",
    video_path: Optional[str | Path] = None,
    **kwargs: Any,
) -> Dict[str, Any]:
    """
    Uploads a vertical MP4 video as a YouTube Short.
    Checks the daily 10,000 unit quota (~1,600 units/video).
    If quota is reached, automatically schedules the video for the next available slot.
    Upon successful upload, automatically purges the local video file to save disk space.
    """
    resolved_path = Path(file_path or video_path or "").resolve()
    if not resolved_path.exists():
        raise FileNotFoundError(f"Video file not found at: {resolved_path}")

    # Check daily quota headroom (10,000 units max, 1,600 units per upload)
    can_up, quota_msg, tracker = can_upload_today()
    if not can_up:
        print(f"\n[⚠️ YouTube Daily Upload Quota Limit (10,000 units)]")
        print(f"[*] {quota_msg}")
        sched_res = schedule_overflow_video(
            video_path=resolved_path,
            title=title,
            description=description,
            tags=tags,
            streamer_name=kwargs.get("streamer_name", ""),
        )
        return {
            "success": False,
            "reason": "daily_quota_exceeded_scheduled",
            "message": quota_msg,
            "scheduled": True,
            "scheduled_time": sched_res["scheduled_time"],
            "post_id": sched_res["post_id"],
            "file_path": str(resolved_path),
            "quota_status": tracker,
        }

    is_long_video = resolved_path.name.startswith("long_") or "long_video" in str(resolved_path)

    if not is_long_video:
        if "#Shorts" not in title and "#shorts" not in title:
            title = f"{title} #Shorts"
        if description and "#Shorts" not in description:
            description = f"{description}\n\n#Shorts #Viral"
        elif not description:
            description = "#Shorts #Viral"
    else:
        if not description:
            description = "Full marathon highlights! Subscribe for more content."

    if tags is None:
        tags = ["Shorts", "Viral", "Trending"]

    youtube = get_authenticated_service()

    body = {
        "snippet": {
            "title": title[:100],
            "description": description[:5000],
            "tags": tags,
            "categoryId": "20",  # 20 = Gaming
        },
        "status": {
            "privacyStatus": privacy_status,
            "selfDeclaredMadeForKids": False,
        },
    }

    media = MediaFileUpload(
        str(resolved_path),
        mimetype="video/mp4",
        resumable=True,
        chunksize=1024 * 1024 * 2,  # 2MB chunks
    )

    print(f"[*] Uploading '{resolved_path.name}' to YouTube as {privacy_status} Short (Quota used: {tracker['units_used']}/10,000)...")
    insert_request = youtube.videos().insert(
        part="snippet,status",
        body=body,
        media_body=media,
    )

    response = None
    retry_count = 0
    max_retries = 4
    backoff_delays = [30, 60, 120, 240]

    while response is None:
        try:
            status, response = insert_request.next_chunk()
            if status:
                print(f"[*] Upload progress: {int(status.progress() * 100)}%")
            retry_count = 0
        except Exception as chunk_err:
            err_msg = str(chunk_err)

            is_daily_limit = (
                "Video Uploads per day" in err_msg
                or "uploadLimitExceeded" in err_msg
                or ("quotaExceeded" in err_msg and "rateLimit" not in err_msg and "100" not in err_msg)
            )

            if is_daily_limit:
                print(f"\n[⚠️ YouTube Daily Upload Quota Limit Reached (429)] {err_msg[:120]}")
                record_quota_exhausted(err_msg)
                sched_res = schedule_overflow_video(
                    video_path=resolved_path,
                    title=title,
                    description=description,
                    tags=tags,
                )
                return {
                    "success": False,
                    "reason": "daily_quota_exceeded_scheduled",
                    "error": err_msg,
                    "scheduled": True,
                    "scheduled_time": sched_res["scheduled_time"],
                    "post_id": sched_res["post_id"],
                    "file_path": str(resolved_path),
                }

            is_rate_limit = (
                "rateLimitExceeded" in err_msg
                or "userRateLimitExceeded" in err_msg
                or "429" in err_msg
                or "quota" in err_msg.lower()
            )

            retry_count += 1
            if retry_count > max_retries:
                print(f"[!] Max upload retries ({max_retries}) reached. Error: {chunk_err}")
                return {
                    "success": False,
                    "reason": "rate_limit_exceeded" if is_rate_limit else "upload_error",
                    "error": err_msg,
                    "file_path": str(resolved_path),
                }

            base_wait = backoff_delays[min(retry_count - 1, len(backoff_delays) - 1)]
            jitter = random.uniform(3.0, 10.0)
            wait_time = base_wait + jitter

            if is_rate_limit:
                print(f"[⏳ Burst Rate Limit (429)] Waiting {wait_time:.1f}s before retry ({retry_count}/{max_retries})...")
            else:
                print(f"[!] Upload chunk interrupted ({chunk_err}). Retrying in {wait_time:.1f}s ({retry_count}/{max_retries})...")

            time.sleep(wait_time)

    video_id = response.get("id")
    shorts_url = f"https://www.youtube.com/shorts/{video_id}"
    watch_url = f"https://www.youtube.com/watch?v={video_id}"

    # 1. Record consumed quota (1,600 units)
    record_successful_upload(video_id=video_id, title=title, file_path=str(resolved_path))

    # 2. Purge uploaded local video file to save disk space
    purge_info = purge_uploaded_file(file_path=resolved_path, video_id=video_id)

    print(f"[+] Video successfully published! Video ID: {video_id}")
    print(f"[+] Shorts URL: {shorts_url}")

    return {
        "success": True,
        "id": video_id,
        "video_id": video_id,
        "video_url": shorts_url,
        "shorts_url": shorts_url,
        "watch_url": watch_url,
        "title": title,
        "privacy": privacy_status,
        "purged": purge_info.get("purged", False),
        "freed_bytes": purge_info.get("freed_bytes", 0),
    }


if __name__ == "__main__":
    print("[*] Testing YouTube Authentication & Quota...")
    info = get_channel_info()
    print("[*] Connected Channel Information:")
    for k, v in info.items():
        print(f"    - {k}: {v}")
    can_up, msg, q = can_upload_today()
    print(f"[*] Quota Status: {msg} (Used: {q['units_used']}/{q['daily_limit_units']} units, {q['uploads_today']}/{q['max_daily_uploads']} uploads)")
