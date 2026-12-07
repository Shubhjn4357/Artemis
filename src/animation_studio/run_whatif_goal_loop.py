"""
Autonomous What-If Animation Goal Runner (Anti-Ban Rate-Limited):
Generates, renders (1080x1920 @ 24fps, rigged GLB, dusk lighting, -14 LUFS),
enforces jittered anti-ban upload cooldowns, varies metadata, publishes to
@unoptimiseai, and auto-cleans local files until daily safe cap or YouTube limit.
"""

from __future__ import annotations

import gc
import random
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

from src.animation_studio.published_records import (
    load_published_records,
    record_and_cleanup_published_video,
)
from src.animation_studio.script_tracker import pick_unique_topic, seed_from_published_records
from src.animation_studio.what_if_pipeline import render_what_if_master
from src.youtube_auth import get_authenticated_service
from src.youtube_quota_manager import (
    _save_tracker,
    can_upload_today,
    check_rate_limit_cooldown,
    get_daily_quota_tracker,
    record_successful_upload,
)

TOPICS = [
    "What If Trees Disappeared Overnight?",
    "What If Earth Stopped Spinning For 5 Seconds?",
    "What If You Never Had To Eat Again?",
    "What If Everyone Could Teleport Once A Day?",
    "What If The Moon Moved Twice As Close?",
    "What If You Could See Sound Waves?",
    "What If All Electricity Vanished For A Week?",
    "What If You Shrunk To The Size Of An Ant?",
    "What If Humans Could Photosynthesize Like Plants?",
    "What If Friction Disappeared For 10 Seconds?",
    "What If You Could Talk To Your Future Self?",
    "What If Every Lie Turned Your Hair Blue?",
    "What If Rain Fell As Solid Ice Cubes?",
    "What If You Only Needed 10 Minutes Of Sleep?",
    "What If Shadows Came Alive At Midnight?",
    "What If Gravity Was Half As Strong?",
    "What If You Could Replay Any Memory Like A Movie?",
    "What If Oceans Turned Into Fresh Water?",
    "What If Everyone Forgot How To Read For 1 Day?",
    "What If Insects Grew As Big As Dogs?",
    "What If Time Ran Backwards For 1 Hour?",
    "What If You Could Taste Colors?",
    "What If Clouds Were Solid Enough To Walk On?",
    "What If Earth Had Two Suns?",
    "What If Everyone Woke Up Speaking One Language?",
    "What If Mirrors Showed 5 Seconds Into The Future?",
    "What If Metal Dissolved In Rainwater?",
    "What If You Could Pause Your Own Aging?",
]

TAG_POOLS = [
    ["what if", "what if animation", "shorts", "3d animation", "science"],
    ["what if scenario", "animated story", "youtube shorts", "mystery", "3d"],
    ["science what if", "storytime 3d", "shorts animation", "curiosity"],
]


def main() -> None:
    yt = get_authenticated_service()
    seed_from_published_records()
    existing_count = len(load_published_records())
    ep_num = max(19, existing_count + 1)

    while True:
        ok, reason, tracker = can_upload_today()
        if not ok:
            print(f"[GoalLoop] STOPPED: {reason}", flush=True)
            break

        topic = pick_unique_topic(TOPICS)
        if not topic:
            print("[GoalLoop] STOPPED: All candidate topics have already been used in script_tracker.db", flush=True)
            break
        yt_title = f"{topic} (Episode {ep_num:03d}) #Shorts"

        ready, wait_sec, cd_reason = check_rate_limit_cooldown(yt_title)
        if not ready and wait_sec == 0:
            print(f"[GoalLoop] Skipping duplicate: {cd_reason}", flush=True)
            ep_num += 1
            idx += 1
            continue

        print(f"[GoalLoop] Rendering Ep {ep_num:03d}: {yt_title}", flush=True)
        res = render_what_if_master(topic, width=1080, height=1920, fps=24)
        p = Path(res["mp4_path"])
        sb = Path(res["storyboard_path"])
        cov = Path(res["cover_path"])

        # Wait remaining anti-ban cooldown + random jitter (20-60s) before uploading
        ready, wait_sec, _ = check_rate_limit_cooldown(yt_title)
        if not ready and wait_sec > 0:
            jitter = random.randint(20, 60)
            total_wait = wait_sec + jitter
            print(f"[GoalLoop] Anti-ban cooldown: sleeping {total_wait}s before upload...", flush=True)
            time.sleep(total_wait)

        body = {
            "snippet": {
                "title": yt_title[:100],
                "description": (
                    f"{topic}\n\n"
                    f"Episode {ep_num:03d} — What If Animated Science & Mystery Series.\n"
                    f"#Shorts #WhatIf #Episode{ep_num:03d} #3DAnimation"
                ),
                "tags": TAG_POOLS[ep_num % len(TAG_POOLS)],
                "categoryId": "1",
            },
            "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False},
        }

        media = None
        req = None
        try:
            media = MediaFileUpload(str(p), chunksize=8 * 1024 * 1024, resumable=True, mimetype="video/mp4")
            req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
            resp = None
            while resp is None:
                _, resp = req.next_chunk()
            vid = resp["id"]
            del media, req
            gc.collect()
            if cov.exists():
                try:
                    tmedia = MediaFileUpload(str(cov), mimetype="image/jpeg")
                    yt.thumbnails().set(videoId=vid, media_body=tmedia).execute()
                    del tmedia
                except Exception as t_err:
                    print(f"[GoalLoop] Cover upload skipped ({t_err})", flush=True)
            record_successful_upload(vid, yt_title, str(p))
            rec = record_and_cleanup_published_video(vid, yt_title, local_path=p, is_short=True)
            sb.unlink(missing_ok=True)
            cov.unlink(missing_ok=True)
            print(f"[GoalLoop] PUBLISHED Ep {ep_num:03d}: {rec['watch_url']}", flush=True)
        except HttpError as err:
            del media, req
            gc.collect()
            p.unlink(missing_ok=True)
            sb.unlink(missing_ok=True)
            cov.unlink(missing_ok=True)
            msg = err.content.decode("utf-8", errors="ignore")[:300]
            print(f"[GoalLoop] YOUTUBE LIMIT/ERROR ({err.resp.status}): {msg}", flush=True)
            if err.resp.status in (400, 403):
                tr = get_daily_quota_tracker()
                tr["units_used"] = tr["daily_limit_units"]
                _save_tracker(tr)
                break
            time.sleep(60)

        ep_num += 1
        idx += 1


if __name__ == "__main__":
    main()
