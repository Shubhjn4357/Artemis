"""
Autonomous Create & Publish Loop (UAVS-001 + /reanimate Mixed 3D + 2D).
1. Publishes all queued videos in `scheduled_uploads.json` to YouTube + Twitch.
2. Generates fresh, non-repetitive Mixed 3D + Canvas 2D episodes (`script_tracker.db`),
   verifies QA Gates A-E >= 9.5, uploads to YouTube + Twitch with anti-ban cooldowns,
   and auto-cleans local files until daily quota/safe cap is exhausted.
"""

from __future__ import annotations

import gc
import json
import random
import time
from datetime import datetime
from pathlib import Path

from src.animation_studio.published_records import record_and_cleanup_published_video
from src.animation_studio.script_tracker import is_repetitive
from src.animation_studio.upload_scheduler import (
    _save_scheduled_uploads,
    load_scheduled_uploads,
    process_due_scheduled_uploads,
)
from src.social_hub.publisher import publish_to_platform
from src.universal_studio import StudioProjectRequest, UniversalVideoStudio
from src.youtube_auth import get_authenticated_service
from src.youtube_quota_manager import (
    can_upload_today,
    check_rate_limit_cooldown,
    record_successful_upload,
)
from googleapiclient.http import MediaFileUpload

UNIQUE_TOPICS = [
    ("How QR Codes Work Even When Half Torn", "Explain how QR code error correction and Reed-Solomon math recover damaged patterns"),
    ("Why Airplane Windows Have A Tiny Hole", "Explain cabin pressurization and the bleed hole in dual-pane airplane windows"),
    ("How Noise Cancelling Headphones Delete Sound", "Explain destructive interference and phase-inverted antinoise waves in headphones"),
    ("How Fiber Optic Cables Carry The Entire Internet", "Explain total internal reflection and laser pulses inside glass fiber strands"),
    ("Why Bridges Have Gaps That Expand In Summer", "Explain thermal expansion joints in steel and concrete highway bridges"),
    ("How Wireless Charging Transfers Power Through Air", "Explain electromagnetic induction between copper coils in Qi wireless chargers"),
    ("How LiDAR Maps A Room In 3D Using Light", "Explain time-of-flight laser pulses building a 3D point cloud"),
    ("Why Traffic Lights Use Magnetic Loops Under Asphalt", "Explain inductive vehicle detection coils buried under road intersections"),
    ("How OLED Screens Turn Off Individual Pixels", "Explain self-emissive organic diodes achieving true black contrast"),
    ("How Shazam Recognizes Any Song In 3 Seconds", "Explain audio spectrogram constellation hashing and fingerprint matching"),
    ("Why Microwave Ovens Have Metal Mesh On The Door", "Explain Faraday cage wavelength cutoffs keeping 2.45 GHz waves inside"),
    ("How Submarine Sonar Sees Underwater In Pitch Black", "Explain acoustic echo ranging and sound speed in ocean water"),
    ("How Credit Card Chips Block Cloning", "Explain EMV dynamic cryptographic challenge-response per transaction"),
    ("Why High Voltage Lines Use Three Cables Per Phase", "Explain bundled conductors reducing corona discharge and skin effect"),
    ("How Active Suspension Keeps Tanks Level On Bumps", "Explain gyroscopic sensors and hydraulic actuators stabilizing motion"),
    ("How E-Ink Displays Hold Text With Zero Power", "Explain charged black and white microcapsules in electrophoretic ink"),
    ("Why Jet Engines Have Spiral Lines On The Nose Cone", "Explain visual rotation safety cues and aerodynamic spinner flow"),
    ("How GPS Spoofing Tricks Navigation Receivers", "Explain fake weak satellite timing signals overpowering real orbital broadcasts"),
    ("How Regenerative Braking Recharges EV Batteries", "Explain electric motors reversing into generators during deceleration"),
    ("Why Touchscreens Only Work With Bare Fingers", "Explain projected capacitive mutual capacitance grid disturbance"),
    ("How Quantum Random Number Generators Work", "Explain photon beam-splitter quantum superposition randomness"),
    ("Why Rockets Launch Eastward Near The Equator", "Explain Earth rotational velocity boost for orbital insertion"),
    ("How Piezoelectric Lighters Create A Spark With No Battery", "Explain crystal lattice deformation generating high-voltage spikes"),
    ("How Airbags Inflate Faster Than A Blink", "Explain crash accelerometers triggering rapid nitrogen gas generation"),
    ("Why Submarine Hulls Are Cylindrical", "Explain uniform hydrostatic pressure distribution under deep water"),
    ("How Polarized Sunglasses Block Glare", "Explain vertical light-wave filtering eliminating horizontal reflections"),
    ("How Induction Cooktops Heat Pans Without Getting Hot", "Explain oscillating magnetic fields creating eddy currents in steel"),
    ("Why Helicopter Tail Rotors Are Essential", "Explain counter-torque stabilization against Newton third law spin"),
    ("How NFC Tap-To-Pay Works In 50 Milliseconds", "Explain 13.56 MHz short-range magnetic coupling and tokenized keys"),
]


def _wait_cooldown() -> None:
    ready, rem, _ = check_rate_limit_cooldown()
    if not ready and rem > 0:
        jitter = random.randint(20, 45)
        print(f"[Loop] Waiting {rem + jitter}s anti-ban cooldown...", flush=True)
        time.sleep(rem + jitter)


def run_loop() -> None:
    studio = UniversalVideoStudio()
    yt = None
    topic_idx = 0

    while True:
        ok, reason, _ = can_upload_today()
        if not ok:
            print(f"[Loop] Stopping: {reason}", flush=True)
            break

        # 1. Process any scheduled items first (make next scheduled item due now)
        items = load_scheduled_uploads()
        pending = [it for it in items if it.get("status") == "scheduled"]
        if pending:
            _wait_cooldown()
            pending[0]["scheduled_for"] = datetime.now().isoformat()
            _save_scheduled_uploads(items)
            res = process_due_scheduled_uploads()
            for pub in res.get("published", []):
                tw = publish_to_platform("twitch", message=pub["title"], video_url=pub["watch_url"], title="New Video Live:")
                print(f"[Loop] Published scheduled: {pub['watch_url']} | Twitch={tw.get('status')}", flush=True)
            if res.get("published"):
                continue

        # 2. Pick next unique topic not in script_tracker.db
        chosen = None
        while topic_idx < len(UNIQUE_TOPICS):
            title, prompt = UNIQUE_TOPICS[topic_idx]
            topic_idx += 1
            rep, _ = is_repetitive(title, [prompt])
            if not rep:
                chosen = (title, prompt)
                break

        if not chosen:
            print("[Loop] All candidate topics exhausted.", flush=True)
            break

        title, prompt = chosen
        print(f"[Loop] Creating & rendering: {title}", flush=True)
        try:
            res = studio.produce(
                StudioProjectRequest(
                    prompt=prompt,
                    title=title,
                    platform="youtube_shorts",
                    duration_sec=24,
                    fps=24,
                    language=random.choice(["en", "hinglish"]),
                    preferred_engine="hybrid",
                    allow_render=True,
                )
            )
            score = res.get("quality_report", {}).get("score", 0.0)
            mp4 = Path(res.get("render_result", {}).get("output_path", ""))
            if score < 9.5 or not mp4.exists():
                print(f"[Loop] Skipping upload (score={score}, exists={mp4.exists()})", flush=True)
                continue

            _wait_cooldown()
            ok, reason, _ = can_upload_today()
            if not ok:
                print(f"[Loop] Quota reached after render: {reason}", flush=True)
                break

            if yt is None:
                yt = get_authenticated_service()
            body = {
                "snippet": {
                    "title": f"{title} #Shorts"[:100],
                    "description": f"{title}\n\nGenerated with Universal Agentic Video Studio (UAVS-001 + Hybrid 3D/2D). #Shorts #Tech #Science",
                    "categoryId": "28",
                },
                "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False},
            }
            media = MediaFileUpload(str(mp4), chunksize=8 * 1024 * 1024, resumable=True, mimetype="video/mp4")
            req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
            resp = None
            while resp is None:
                _, resp = req.next_chunk()
            vid = resp["id"]
            del media, req
            gc.collect()
            record_successful_upload(vid, title, str(mp4))
            rec = record_and_cleanup_published_video(vid, title, local_path=mp4, is_short=True)
            tw = publish_to_platform("twitch", message=title, video_url=rec["watch_url"], title="New Video Live:")
            print(f"[Loop] Uploaded {rec['watch_url']} (QA={score}/10) | Twitch={tw.get('status')}", flush=True)
        except Exception as exc:
            print(f"[Loop] Error on '{title}': {exc}", flush=True)
            time.sleep(5)


if __name__ == "__main__":
    run_loop()
