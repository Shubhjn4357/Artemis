"""
YouTube Data API v3 Publisher for 'The Shadow That Waved Back' (20m+ Feature Film).
Uploads in Film & Animation category without #Shorts tag and preserves the local master file.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from googleapiclient.http import MediaFileUpload

from src.animation_studio import ANIMATION_OUTPUT_PATH
from src.animation_studio.published_records import record_and_cleanup_published_video
from src.youtube_auth import get_authenticated_service
from src.youtube_quota_manager import record_successful_upload


def publish_master_film(privacy_status: str = "public") -> dict:
    video_path = ANIMATION_OUTPUT_PATH.resolve()
    if not video_path.exists():
        raise FileNotFoundError(f"Master film not found: {video_path}")

    yt = get_authenticated_service()

    title = "The Shadow That Waved Back | Original Animated Mystery Short Film (20 Min)"
    description = (
        "Every night, the shadow remembers what the world forgot.\n\n"
        "A quiet 12-year-old boy named Ari notices his shadow behaving strangely on a rain-soaked night. "
        "Instead of copying his movements, it turns its head, waves back, and leads him through town toward "
        "the abandoned Lumen Cinema—where a forgotten childhood memory and a torn movie ticket reveal a truth "
        "his family spent years trying to lock away.\n\n"
        "🎬 ABOUT THE FILM\n"
        "• Title: The Shadow That Waved Back\n"
        "• Genre: Mystery • Fantasy • Suspense • Emotional Drama\n"
        "• Format: Stylized 3D/2D Hybrid Animation (16:9 Full HD)\n"
        "• Runtime: 20m 45s\n\n"
        "⏱️ CHAPTERS\n"
        "00:00 — Scene 01: The Shadow\n"
        "01:00 — Scene 02: The Empty Place\n"
        "02:30 — Scene 03: The Message\n"
        "04:00 — Scene 04: The Journey\n"
        "06:00 — Scene 05: The Cinema\n"
        "08:30 — Scene 06: The Name\n"
        "10:00 — Scene 07: The Last Reel\n"
        "12:00 — Scene 08: What Really Happened\n"
        "15:30 — Scene 09: The Way Out\n"
        "17:30 — Scene 10: Remembering\n"
        "19:15 — Scene 11: The Shadow That Waved Back\n"
        "20:00 — Epilogue & End Credits\n\n"
        '"Some things don\'t come back. They still stay."\n\n'
        "#AnimatedShortFilm #TheShadowThatWavedBack #MysteryAnimation #3DAnimation #ShortFilm #IndieAnimation #EmotionalStory"
    )

    tags = [
        "animated short film", "mystery short film", "the shadow that waved back",
        "3d 2d hybrid animation", "emotional animated movie", "indie animation",
        "fantasy mystery animation", "animated film 20 minutes", "short film 2026",
        "storytelling animation",
    ]

    body = {
        "snippet": {
            "title": title,
            "description": description,
            "tags": tags,
            "categoryId": "1",
        },
        "status": {
            "privacyStatus": privacy_status,
            "selfDeclaredMadeForKids": False,
        },
    }

    media = MediaFileUpload(str(video_path), chunksize=8 * 1024 * 1024, resumable=True, mimetype="video/mp4")
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp = None
    while resp is None:
        status, resp = req.next_chunk()
        if status:
            print(f"Upload {int(status.progress() * 100)}%", flush=True)

    vid = resp["id"]
    url = f"https://www.youtube.com/watch?v={vid}"
    print("PUBLISHED_VIDEO_ID:", vid, flush=True)
    print("YOUTUBE_URL:", url, flush=True)
    record_successful_upload(vid, title, str(video_path))
    rec = record_and_cleanup_published_video(vid, title, local_path=video_path, is_short=False)
    return {"video_id": vid, "url": url, "title": title, "record": rec}


if __name__ == "__main__":
    publish_master_film("public")
