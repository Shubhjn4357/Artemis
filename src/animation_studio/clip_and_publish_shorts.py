"""
Clips 4 Vertical 9:16 (1080x1920) Shorts from 'The Shadow That Waved Back' Full Film
and publishes them to the connected YouTube channel (@unoptimiseai).
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path
from typing import Dict, List

import cv2

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from googleapiclient.http import MediaFileUpload

from src.animation_studio import ANIMATION_OUTPUT_PATH
from src.animation_studio.published_records import record_and_cleanup_published_video
from src.config import ASSETS_DIR, FFMPEG_BIN, OUTPUT_DIR
from src.youtube_auth import get_authenticated_service
from src.youtube_quota_manager import record_successful_upload
from utils.hw_accel import run_ffmpeg_with_qsv_fallback

SHORTS_DIR = OUTPUT_DIR / "shorts"
SHORTS_DIR.mkdir(parents=True, exist_ok=True)
FULL_FILM_URL = "https://www.youtube.com/watch?v=OFrrUQcOS1w"

SHORT_SPECS: List[Dict[str, str | float]] = [
    {
        "id": "short_01_shadow_wave",
        "start": 25.0,
        "dur": 35.0,
        "hook": "HIS SHADOW DIDNT COPY HIM",
        "title": "His Shadow Refused To Move... Then It Waved Back! #Shorts",
        "desc": f"Ari raised his hand on a rainy night—and his shadow didn't move.\nWatch the full 20-min film: {FULL_FILM_URL}\n\n#Shorts #AnimatedShortFilm #TheShadowThatWavedBack #Mystery",
    },
    {
        "id": "short_02_lumen_cinema",
        "start": 378.0,
        "dur": 52.0,
        "hook": "ABANDONED CINEMA PLAYED HIS PAST",
        "title": "He Found A Forgotten Home Movie In An Abandoned Cinema #Shorts",
        "desc": f"An old projector sparks to life inside Lumen Cinema.\nWatch the full 20-min film: {FULL_FILM_URL}\n\n#Shorts #Animation #TheShadowThatWavedBack #MysteryFilm",
    },
    {
        "id": "short_03_storm_truth",
        "start": 800.0,
        "dur": 55.0,
        "hook": "THE NIGHT HE FORGOT HIS SISTER",
        "title": "The Heartbreaking Truth Behind The Storm Memory #Shorts",
        "desc": f"Ari finally remembers what happened on the night of the storm.\nWatch the full 20-min film: {FULL_FILM_URL}\n\n#Shorts #EmotionalAnimation #TheShadowThatWavedBack #ShortFilm",
    },
    {
        "id": "short_04_sunrise_wave",
        "start": 1155.0,
        "dur": 45.0,
        "hook": "SOME THINGS STILL STAY",
        "title": "Some Things Dont Come Back... They Still Stay #Shorts",
        "desc": f"\"I thought remembering her would bring back the worst night of my life. But it brought back her laugh.\"\nWatch the full 20-min film: {FULL_FILM_URL}\n\n#Shorts #AnimatedShortFilm #TheShadowThatWavedBack #Heartwarming",
    },
]


def _pick_font_escaped() -> str:
    cand = ASSETS_DIR / "fonts" / "THEBOLDFONT.ttf"
    if not cand.exists():
        cand = ASSETS_DIR / "fonts" / "Poppins-ExtraBold.ttf"
    return str(cand.resolve()).replace("\\", "/").replace(":", "\\:")


def render_vertical_short(spec: Dict[str, str | float]) -> Path:
    """Cuts a segment from the 1080p film and renders a 1080x1920 vertical Short."""
    out_mp4 = SHORTS_DIR / f"{spec['id']}.mp4"
    font_esc = _pick_font_escaped()
    hook_txt = str(spec["hook"]).replace("'", "")
    cta_txt = "FULL 20-MIN FILM ON CHANNEL"

    # Keep 1440x1080 (4:3 center crop) scaled to 1080x810 over atmospheric blurred 1080x1920 backdrop
    vf = (
        "[0:v]split=2[bg][fg];"
        "[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=26:4,eq=brightness=-0.16[bg_blur];"
        "[fg]crop=1440:1080:240:0,scale=1080:810:flags=lanczos[fg_main];"
        "[bg_blur][fg_main]overlay=0:540,"
        f"drawbox=x=54:y=350:w=972:h=120:color=black@0.75:t=fill,"
        f"drawtext=fontfile='{font_esc}':text='{hook_txt}':fontcolor=#FDE047:fontsize=46:x=(w-text_w)/2:y=386:shadowcolor=black:shadowx=3:shadowy=3,"
        f"drawbox=x=160:y=1420:w=760:h=76:color=#F59E0B@0.92:t=fill,"
        f"drawtext=fontfile='{font_esc}':text='{cta_txt}':fontcolor=black:fontsize=32:x=(w-text_w)/2:y=1442[v_out]"
    )

    def build_cmd(enc_args: list[str]) -> list[str]:
        return [
            str(FFMPEG_BIN), "-y",
            "-ss", str(spec["start"]),
            "-t", str(spec["dur"]),
            "-i", str(ANIMATION_OUTPUT_PATH),
            "-filter_complex", vf,
            "-map", "[v_out]",
            "-map", "0:a",
            *enc_args,
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
            "-movflags", "+faststart",
            str(out_mp4),
        ]

    run_ffmpeg_with_qsv_fallback(build_cmd, desc=f"Short {spec['id']}")
    cap = cv2.VideoCapture(str(out_mp4))
    w, h = int(cap.get(3)), int(cap.get(4))
    fc = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cap.release()
    assert w == 1080 and h == 1920 and fc > 100, f"Invalid Short output {out_mp4}: {w}x{h}, {fc} frames"
    print(f"[Clipped] {out_mp4.name} ({w}x{h}, {fc} frames)", flush=True)
    return out_mp4


def clip_and_publish_all() -> List[Dict[str, str]]:
    yt = get_authenticated_service()
    results = []
    for spec in SHORT_SPECS:
        mp4 = render_vertical_short(spec)
        body = {
            "snippet": {
                "title": str(spec["title"]),
                "description": str(spec["desc"]),
                "tags": ["Shorts", "AnimatedShortFilm", "TheShadowThatWavedBack", "Animation", "Mystery"],
                "categoryId": "1",
            },
            "status": {
                "privacyStatus": "public",
                "selfDeclaredMadeForKids": False,
            },
        }
        media = MediaFileUpload(str(mp4), chunksize=4 * 1024 * 1024, resumable=True, mimetype="video/mp4")
        req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
        resp = None
        while resp is None:
            _, resp = req.next_chunk()
        vid = resp["id"]
        url = f"https://www.youtube.com/shorts/{vid}"
        record_successful_upload(vid, str(spec["title"]), str(mp4))
        record_and_cleanup_published_video(vid, str(spec["title"]), local_path=mp4, is_short=True)
        print(f"[Published Short] {spec['id']} -> {url}", flush=True)
        results.append({"id": str(spec["id"]), "video_id": vid, "url": url, "title": str(spec["title"])})
    return results


if __name__ == "__main__":
    clip_and_publish_all()
