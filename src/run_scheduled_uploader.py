"""
Scheduled YouTube Video Uploader via YouTube Data API v3.
Loads scheduled posts from workspace/scheduled_posts.json, matches them to saved videos,
and publishes them to YouTube with automatic quota tracking and metadata updates.
"""

from __future__ import annotations

import json
import os
import sys
import time
from datetime import datetime
from pathlib import Path

# Ensure root directory is in sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from typing import Any, Dict, List, Optional, Tuple

from src.config import OUTPUT_DIR, WORKSPACE_DIR
from src.youtube_auth import get_channel_info
from src.youtube_quota_manager import (
    can_upload_today,
    get_daily_quota_tracker,
    record_quota_exhausted,
)
from src.youtube_uploader import upload_short

POSTS_FILE = WORKSPACE_DIR / "scheduled_posts.json"
READY_DIR = OUTPUT_DIR / "ready_to_upload"


def load_scheduled_posts() -> List[Dict[str, Any]]:
    """Loads all scheduled posts from workspace/scheduled_posts.json."""
    if not POSTS_FILE.exists():
        return []
    try:
        with open(POSTS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data.get("posts", [])
    except Exception as e:
        print(f"[!] Error loading scheduled posts: {e}")
        return []


def save_posts(posts: List[Dict[str, Any]]) -> None:
    """Saves updated posts back to workspace/scheduled_posts.json atomically."""
    temp_file = POSTS_FILE.with_suffix(".tmp")
    with open(temp_file, "w", encoding="utf-8") as f:
        json.dump({"posts": posts}, f, indent=2)
    temp_file.replace(POSTS_FILE)


def find_video_for_post(post: Dict[str, Any]) -> Optional[Path]:
    """Finds matching video file for a scheduled post across output directories."""
    clip_id = post.get("clip_id") or ""
    if not clip_id:
        return None

    # 1. Exact filename in ready_to_upload
    p1 = READY_DIR / f"{clip_id}.mp4"
    if p1.exists():
        return p1

    p2 = READY_DIR / clip_id
    if p2.exists() and p2.is_file():
        return p2

    # 2. Exact filename in OUTPUT_DIR
    p3 = OUTPUT_DIR / f"{clip_id}.mp4"
    if p3.exists():
        return p3

    p4 = OUTPUT_DIR / clip_id
    if p4.exists() and p4.is_file():
        return p4

    # 3. Wildcard matching in ready_to_upload
    matches = list(READY_DIR.glob(f"*{clip_id}*"))
    for m in matches:
        if m.is_file() and m.suffix.lower() in (".mp4", ".mov", ".mkv"):
            return m

    # 4. Wildcard matching in OUTPUT_DIR
    matches_out = list(OUTPUT_DIR.glob(f"*{clip_id}*"))
    for m in matches_out:
        if m.is_file() and m.suffix.lower() in (".mp4", ".mov", ".mkv"):
            return m

    # 5. Check if post has a direct video_path
    if "video_path" in post and Path(post["video_path"]).exists():
        return Path(post["video_path"])

    return None


def run_scheduled_upload(
    max_uploads: int = 6,
    privacy_status: str = "public",
) -> Dict[str, Any]:
    """
    Executes the scheduled upload pipeline using YouTube Data API v3.
    Matches saved videos to due posts and publishes them within the daily quota.
    """
    print("\n" + "=" * 70)
    print("🚀 ARTEMIS YOUTUBE DATA API V3 SCHEDULED UPLOAD PIPELINE")
    print("=" * 70)

    # 1. Verify Authentication & Connected Channel
    try:
        channel = get_channel_info()
        print(f"[✓] Connected YouTube Channel: {channel.get('title')} ({channel.get('custom_url')})")
        print(f"    Channel ID: {channel.get('id')}")
    except Exception as auth_err:
        print(f"[✗] YouTube authentication failed: {auth_err}")
        return {"success": False, "error": str(auth_err)}

    # 2. Check Daily Quota Headroom
    can_up, quota_msg, tracker = can_upload_today()
    print(f"[*] Quota Status: {quota_msg}")
    print(f"    Units Used: {tracker['units_used']}/{tracker['daily_limit_units']}")
    print(f"    Uploads Today: {tracker['uploads_today']}/{tracker['max_daily_uploads']}")
    print(f"    Uploads Remaining: {tracker['uploads_remaining']}")

    if not can_up:
        print("[!] Daily quota is exhausted. Cannot upload new videos at this time.")
        return {
            "success": False,
            "reason": "quota_exhausted",
            "message": quota_msg,
            "tracker": tracker,
        }

    # 3. Load Scheduled Posts
    all_posts = load_scheduled_posts()
    scheduled_posts = [
        p for p in all_posts
        if p.get("platform") == "youtube" and p.get("status") == "scheduled"
    ]
    print(f"[*] Found {len(scheduled_posts)} total scheduled YouTube posts in database.")

    # 4. Match Posts to Available Video Files on Disk
    ready_queue: List[Tuple[Dict[str, Any], Path]] = []
    for p in scheduled_posts:
        vpath = find_video_for_post(p)
        if vpath:
            ready_queue.append((p, vpath))

    print(f"[*] Matched {len(ready_queue)} scheduled posts with existing video files on disk.")

    if not ready_queue:
        # Fallback: check ready_to_upload folder for any unscheduled video files
        unscheduled_files = [
            f for f in READY_DIR.glob("*.mp4")
            if not f.name.startswith("temp_") and not f.name.startswith("preview_")
        ]
        print(f"[*] Checking ready_to_upload directory: {len(unscheduled_files)} standalone videos found.")
        for uf in unscheduled_files[:max_uploads]:
            synthetic_post = {
                "id": f"post_direct_{uf.stem[:12]}",
                "clip_id": uf.stem,
                "title": uf.stem.replace("_", " ").title(),
                "caption": f"Viral Short from {uf.stem}\n\n#Shorts #Viral",
                "tags": ["Shorts", "Viral", "Trending", "Gaming"],
                "platform": "youtube",
                "status": "scheduled",
                "scheduled_time": datetime.now().isoformat(),
            }
            ready_queue.append((synthetic_post, uf))

    if not ready_queue:
        print("[!] No video files found ready for upload.")
        return {"success": True, "uploaded": 0, "message": "No video files found"}

    # 5. Process Uploads within Quota Limit
    limit = min(max_uploads, tracker.get("uploads_remaining", max_uploads))
    uploaded_results: List[Dict[str, Any]] = []

    print(f"\n[*] Starting upload batch (Target: up to {limit} videos)...")

    for idx, (post, video_file) in enumerate(ready_queue[:limit], start=1):
        # Double check quota before each upload
        can_up, qmsg, _ = can_upload_today()
        if not can_up:
            print(f"[⚠️] Daily quota limit reached during batch at video #{idx}. Stopping.")
            break

        print(f"\n--- Uploading Video #{idx}/{limit} ---")
        print(f"  Post ID: {post.get('id')}")
        print(f"  Title:   {post.get('title')}")
        print(f"  File:    {video_file.name} ({video_file.stat().st_size / (1024 * 1024):.1f} MB)")

        try:
            res = upload_short(
                file_path=video_file,
                title=post.get("title", "Viral Short"),
                description=post.get("caption", ""),
                tags=post.get("tags", ["Shorts", "Viral"]),
                privacy_status=privacy_status,
            )

            if res.get("success"):
                vid_id = res.get("video_id")
                shorts_url = res.get("shorts_url")
                print(f"[✓] Published successfully! URL: {shorts_url}")

                # Update post record in scheduled_posts.json
                post_id = post.get("id")
                for p in all_posts:
                    if p.get("id") == post_id:
                        p["status"] = "published"
                        p["published_at"] = datetime.now().isoformat()
                        p["published_url"] = shorts_url
                        p["video_id"] = vid_id
                        p["publish_receipt"] = {
                            "video_id": vid_id,
                            "url": shorts_url,
                            "method": "youtube_data_api_v3",
                            "uploaded_at": datetime.now().isoformat(),
                        }
                        break

                save_posts(all_posts)
                uploaded_results.append({
                    "post_id": post_id,
                    "title": post.get("title"),
                    "video_id": vid_id,
                    "shorts_url": shorts_url,
                    "file": str(video_file.name),
                })

                # Short delay between uploads to avoid burst rate limits
                if idx < limit:
                    print("[*] Waiting 5 seconds before next upload...")
                    time.sleep(5)
            else:
                err = res.get("error") or res.get("message") or "Unknown error"
                print(f"[✗] Upload failed: {err}")
                if "uploadLimitExceeded" in str(err) or "quota" in str(err).lower():
                    record_quota_exhausted(str(err))
                    break

        except Exception as e:
            print(f"[✗] Error during upload: {e}")
            if "uploadLimitExceeded" in str(e) or "quota" in str(e).lower():
                record_quota_exhausted(str(e))
                break

    # 6. Final Summary
    latest_tracker = get_daily_quota_tracker()
    print("\n" + "=" * 70)
    print(f"📊 UPLOAD PIPELINE COMPLETE: {len(uploaded_results)} videos published to YouTube!")
    print(f"    Daily Quota Remaining: {latest_tracker['units_remaining']}/{latest_tracker['daily_limit_units']} units")
    print(f"    Uploads Today: {latest_tracker['uploads_today']}/{latest_tracker['max_daily_uploads']}")
    print("=" * 70)

    for item in uploaded_results:
        print(f"  • {item['title']}")
        print(f"    Shorts URL: {item['shorts_url']}")
        print(f"    Video ID:   {item['video_id']}\n")

    return {
        "success": True,
        "uploaded_count": len(uploaded_results),
        "uploaded_videos": uploaded_results,
        "quota_tracker": latest_tracker,
    }


if __name__ == "__main__":
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 6
    privacy = sys.argv[2] if len(sys.argv) > 2 else "public"
    run_scheduled_upload(max_uploads=count, privacy_status=privacy)
