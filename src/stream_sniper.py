"""
Live Stream Auto-Clipper & Publisher Daemon (StreamSniper).
Monitors live stream chat spikes, buffers rolling video, clips moments 20s prior to spikes,
formats 9:16 vertical Shorts with animated subtitles & memes, and auto-publishes to @lifetale.official.
"""

from __future__ import annotations

import argparse
import json
import os
import queue
import random
import re
import shutil
import subprocess
import sys
import threading
import time
from collections import deque
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# Ensure project root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import pytchat

from src.config import FFMPEG_BIN, OUTPUT_DIR, WORKSPACE_DIR
from src.youtube_uploader import upload_short

HISTORY_FILE = WORKSPACE_DIR / "stream_sniper_history.json"
BUFFER_DIR = WORKSPACE_DIR / "stream_buffer"
READY_DIR = OUTPUT_DIR / "ready_to_upload"

# Centralized serial upload queue to prevent parallel bursts and 429 rate limit exceeded
UPLOAD_QUEUE: queue.Queue = queue.Queue()
DAILY_QUOTA_PAUSED_UNTIL: float = 0.0
UPLOAD_WORKER_STARTED: bool = False

REACTION_KEYWORDS = {
    "omg", "lmao", "lol", "w", "clip", "hype", "dead", "wtfa", "wtf", 
    "crazy", "insane", "bro", "no way", "gta", "headshot", "clutch",
    "gta 6", "gta6", "gta vi", "gtavi", "vice city", "lucia", "jason", "ps5", "rockstar", "leak"
}


def sanitize_filename(name: str) -> str:
    """Sanitize string for Windows filename safety."""
    return re.sub(r'[<>:"/\\|?*]+', '_', name).strip()


def load_history() -> List[Dict[str, Any]]:
    if HISTORY_FILE.exists():
        try:
            with open(HISTORY_FILE, "r", encoding="utf-8") as f:
                return json.load(f).get("clips", [])
        except Exception:
            return []
    return []


def save_history(entry: Dict[str, Any]) -> None:
    history = load_history()
    history.append(entry)
    with open(HISTORY_FILE, "w", encoding="utf-8") as f:
        json.dump({"clips": history, "updated_at": datetime.now().isoformat()}, f, indent=2)


def discover_active_live_streams(query: str = "GTA 5 live stream", max_streams: int = 6) -> List[Dict[str, str]]:
    """Dynamically scouts active YouTube live streams matching the gaming query."""
    print(f"[*] Scouting YouTube for active live streams matching '{query}'...")
    cmd = [
        sys.executable, "-m", "yt_dlp",
        f"ytsearch25:{query}",
        "--flat-playlist",
        "--print", "%(id)s|||%(title)s|||%(is_live)s",
    ]
    streams = []
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
        for line in res.stdout.strip().split("\n"):
            if "|||True" in line:
                parts = line.split("|||")
                streams.append({
                    "url": f"https://www.youtube.com/watch?v={parts[0]}",
                    "name": parts[1][:40],
                    "video_id": parts[0],
                })
                if len(streams) >= max_streams:
                    break
    except Exception as e:
        print(f"[!] Stream discovery error: {e}")

    print(f"[+] Found {len(streams)} active live streams.")
    return streams


def get_stream_video_id(url_or_id: str) -> str:
    """Extracts YouTube 11-char video ID from URL or bare ID."""
    match = re.search(r"(?:v=|\/live\/|\/shorts\/|youtu\.be\/|^)([A-Za-z0-9_-]{11})", url_or_id)
    if match:
        return match.group(1)
    return url_or_id


def get_stream_hls_url(video_id: str) -> List[str]:
    """Uses yt-dlp to extract the raw live HLS video/audio stream URLs."""
    stream_url = f"https://www.youtube.com/watch?v={video_id}"
    cmd = [
        sys.executable, "-m", "yt_dlp",
        "-g",
        stream_url,
    ]
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=35)
        if res.returncode == 0 and res.stdout.strip():
            lines = [l.strip() for l in res.stdout.strip().split("\n") if l.strip().startswith("http")]
            return lines
    except Exception as e:
        print(f"[!] Warning: Failed to extract stream URL for {video_id}: {e}")
    return []


def extract_clip_from_stream(
    hls_urls: List[str],
    output_mp4: Path,
    duration_s: int = 30,
) -> bool:
    """
    Dumps the most recent `duration_s` seconds from the live HLS stream.
    Uses ultra-fast stream packet copy without redundant re-encoding over the network.
    """
    if not hls_urls:
        return False

    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [str(FFMPEG_BIN), "-y"]

    if len(hls_urls) >= 2:
        cmd += [
            "-sseof", f"-{duration_s + 4}", "-i", hls_urls[0],
            "-sseof", f"-{duration_s + 4}", "-i", hls_urls[1],
            "-map", "0:v:0",
            "-map", "1:a:0",
            "-t", str(duration_s),
            "-c:v", "copy",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            str(output_mp4),
        ]
    else:
        cmd += [
            "-sseof", f"-{duration_s + 4}", "-i", hls_urls[0],
            "-map", "0:v:0",
            "-map", "0:a?",
            "-t", str(duration_s),
            "-c:v", "copy",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            str(output_mp4),
        ]

    try:
        proc = subprocess.run(cmd, capture_output=True, timeout=duration_s + 15)
        if proc.returncode == 0 and output_mp4.exists() and output_mp4.stat().st_size > 10000:
            return True
    except Exception as e:
        print(f"[!] Live extraction notice: {e}")

    return False


def detect_streamer_facecam(video_path: Path) -> Optional[Tuple[float, float, float, float]]:
    """
    Robust streamer webcam detector.
    Samples multiple timestamps across the video to verify a persistent, stationary
    facecam overlay in one of the stream corners/edges.
    
    Prevents false positives from in-game characters/cutscenes (which move or disappear)
    so gameplay is never mistakenly sliced into duplicate top/bottom frames.
    Returns normalized (x, y, w, h) if verified, else None.
    """
    try:
        import cv2
        import numpy as np
        import mediapipe as mp
        from mediapipe.tasks.python import vision, BaseOptions
        from src.viral.face_tracker import ensure_face_model

        model_path = ensure_face_model()
        options = vision.FaceDetectorOptions(
            base_options=BaseOptions(model_asset_path=str(model_path)),
            min_detection_confidence=0.50,
        )
        detector = vision.FaceDetector.create_from_options(options)
        cap = cv2.VideoCapture(str(video_path))
        src_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        src_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        if src_w <= 0 or src_h <= 0:
            cap.release()
            return None

        # Sample 6 distinct timestamps across the video
        timestamps_ms = [2000, 6000, 10000, 14000, 18000, 22000]
        detections_by_frame = []

        for ms in timestamps_ms:
            cap.set(cv2.CAP_PROP_POS_MSEC, ms)
            ret, frame = cap.read()
            if not ret:
                continue
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            res = detector.detect(mp_img)
            frame_boxes = []
            if res.detections:
                for d in res.detections:
                    b = d.bounding_box
                    norm_box = (b.origin_x / src_w, b.origin_y / src_h, b.width / src_w, b.height / src_h)
                    frame_boxes.append(norm_box)
            detections_by_frame.append(frame_boxes)
        cap.release()

        # Track spatial stability: streamer facecam stays stationary in the corner/edge
        candidate_tracks = []
        for boxes in detections_by_frame:
            for b in boxes:
                bx, by, bw, bh = b
                cx, cy = bx + bw / 2.0, by + bh / 2.0

                # Reject in-game center faces (protagonist/cutscene center)
                if 0.35 < cx < 0.65 and 0.30 < cy < 0.70:
                    continue
                # Reject tiny NPCs or full-screen closeups
                if bw < 0.04 or bw > 0.30:
                    continue

                matched = False
                for track in candidate_tracks:
                    lx, ly, lw, lh = track[-1]
                    lcx, lcy = lx + lw / 2.0, ly + lh / 2.0
                    dist = np.hypot(cx - lcx, cy - lcy)
                    if dist < 0.08:  # Consistent webcam overlay position
                        track.append(b)
                        matched = True
                        break
                if not matched:
                    candidate_tracks.append([b])

        # Require face detection in >= 3 sampled frames to verify persistent facecam overlay
        valid_facecams = [t for t in candidate_tracks if len(t) >= 3]
        if not valid_facecams:
            return None

        best_track = max(valid_facecams, key=len)
        avg_x = sum(b[0] for b in best_track) / len(best_track)
        avg_y = sum(b[1] for b in best_track) / len(best_track)
        avg_w = sum(b[2] for b in best_track) / len(best_track)
        avg_h = sum(b[3] for b in best_track) / len(best_track)
        return (avg_x, avg_y, avg_w, avg_h)

    except Exception as e:
        print(f"[*] Note: Streamer facecam check notice: {e}")
    return None


def reframe_smart_dual_screen(
    input_video: Path,
    output_video: Path,
    hook_text: str = "WAIT FOR THE END 😭",
    badge_text: str = "🔴 LIVE STREAM CLIP",
    fit_mode: str = "cupoftrending",
    facecam_corner: str = "auto"
) -> Path:
    """
    Renders professional 9:16 layout matching top viral YouTube Shorts:
    - CupOfTrending dual-screen split (facecam on top, gameplay on bottom, seam captions).
    - Or center-framed 1080x1000 action view (fill).
    """
    from src.viral_layout_engine import compose_viral_short_layout
    facecam_box = detect_streamer_facecam(input_video)
    return compose_viral_short_layout(
        input_video=input_video,
        output_video=output_video,
        hook_text=hook_text,
        badge_text=badge_text,
        facecam_box=facecam_box,
        fit_mode=fit_mode,
        facecam_corner=facecam_corner
    )


def reframe_to_vertical_9_16(input_video: Path, output_video: Path) -> Path:
    return reframe_smart_dual_screen(input_video, output_video)


def upload_worker_thread():
    """
    Dedicated serial uploader daemon thread.
    - Consumes clips one at a time from UPLOAD_QUEUE to eliminate parallel upload bursts.
    - Spaces out consecutive upload requests by 45 to 60 seconds to prevent triggering YouTube's 100 req/100s burst filter.
    - Implements exponential backoff + jitter for rate limits.
    - If daily upload quota (10k units daily limit) is hit, stages files in output/ready_to_upload/ and pauses API calls for 1 hour.
    """
    global DAILY_QUOTA_PAUSED_UNTIL
    READY_DIR.mkdir(parents=True, exist_ok=True)

    print("[🚀 Uploader Daemon] Serial upload queue worker initialized and listening...")

    while True:
        try:
            item = UPLOAD_QUEUE.get()
            if item is None:
                break

            final_video = item["final_video"]
            streamer_name = item["streamer_name"]
            title = item["title"]
            description = item["description"]
            tags = item["tags"]

            now = time.time()
            if now < DAILY_QUOTA_PAUSED_UNTIL:
                wait_sec = int(DAILY_QUOTA_PAUSED_UNTIL - now)
                print(f"[⏳ Daily Quota Paused] {wait_sec}s remaining until next window. Safely staging '{final_video.name}'...")
                staged_file = READY_DIR / final_video.name
                if not staged_file.exists():
                    shutil.copy2(final_video, staged_file)
                try:
                    from src.drive_uploader import stage_short_to_google_drive
                    stage_short_to_google_drive(
                        video_path=final_video,
                        title=title,
                        description=description,
                        tags=tags,
                        streamer_name=streamer_name,
                        delete_local=False,
                    )
                except Exception as drive_err:
                    print(f"[*] Note: Google Drive sync notice: {drive_err}")
                try:
                    from src.web_studio.social_manager import create_scheduled_post
                    create_scheduled_post(
                        clip_id=final_video.stem,
                        platform="youtube",
                        title=title,
                        caption=description,
                        tags=tags,
                        status="queued_quota_reset",
                    )
                except Exception:
                    pass
                UPLOAD_QUEUE.task_done()
                continue

            from src.config import get_upload_destination
            upload_dest = get_upload_destination()

            if upload_dest == "youtube_api":
                print(f"\n============================================================")
                print(f"🎬 YouTube Direct Data API v3 Uploader: '{title}'")
                print(f"File: {final_video.name} | Queue remaining: {UPLOAD_QUEUE.qsize()}")
                print(f"============================================================")
                try:
                    from src.youtube_uploader import upload_short
                    from src.youtube_quota_manager import purge_uploaded_file
                    yt_receipt = upload_short(
                        video_path=final_video,
                        title=title,
                        description=description,
                        tags=tags,
                        streamer_name=streamer_name,
                    )
                    if yt_receipt.get("scheduled"):
                        print(f"[📅 Quota Overflow Scheduled] '{title}' queued for: {yt_receipt.get('scheduled_time')}")
                    elif yt_receipt.get("success"):
                        vid_url = yt_receipt.get("video_url") or (f"https://youtu.be/{yt_receipt.get('id')}" if yt_receipt.get('id') else "")
                        record = {
                            "streamer": streamer_name,
                            "title": title,
                            "video_url": vid_url,
                            "video_id": yt_receipt.get("id"),
                            "file": str(final_video),
                            "timestamp": datetime.now().isoformat(),
                            "destination": "youtube_api",
                        }
                        save_history(record)
                        purge_uploaded_file(final_video, video_id=yt_receipt.get("id"))
                        print(f"[✔ YouTube Published & Local File Purged!] {vid_url}")
                except Exception as yt_err:
                    err_msg = str(yt_err)
                    print(f"[!] YouTube API upload error: {err_msg}")
                    if "quota" in err_msg.lower() or "429" in err_msg or "uploadlimitexceeded" in err_msg.lower():
                        print("[!] Daily YouTube quota exceeded. Pausing YouTube API and staging to Google Drive...")
                        DAILY_QUOTA_PAUSED_UNTIL = time.time() + 3600
                    staged_file = READY_DIR / final_video.name
                    if not staged_file.exists():
                        shutil.copy2(final_video, staged_file)
            else:
                print(f"\n============================================================")
                print(f"🚀 Google Drive Cloud Uploader Processing: '{title}'")
                print(f"File: {final_video.name} | Queue remaining: {UPLOAD_QUEUE.qsize()}")
                print(f"============================================================")

                try:
                    from src.drive_uploader import stage_short_to_google_drive
                    drive_receipt = stage_short_to_google_drive(
                        video_path=final_video,
                        title=title,
                        description=description,
                        tags=tags,
                        streamer_name=streamer_name,
                        delete_local=False,
                    )
                    record = {
                        "streamer": streamer_name,
                        "title": title,
                        "drive_folder_url": drive_receipt.get("drive_folder_url"),
                        "drive_video_url": drive_receipt.get("drive_video_url"),
                        "file": str(final_video),
                        "timestamp": datetime.now().isoformat(),
                        "destination": "google_drive",
                    }
                    save_history(record)
                    print(f"[✔ Google Drive Published!] {drive_receipt.get('drive_folder_url') or drive_receipt.get('drive_video_url')}")
                except Exception as drive_err:
                    print(f"[!] Google Drive upload notice: {drive_err}")
                    staged_file = READY_DIR / final_video.name
                    if not staged_file.exists():
                        shutil.copy2(final_video, staged_file)

        except Exception as q_err:
            print(f"[!] Upload worker error: {q_err}")

        # Mandatory anti-spam spacing: 45 to 60 seconds between consecutive uploads
        inter_upload_delay = random.uniform(45.0, 60.0)
        print(f"[*] Anti-spam spacing: waiting {inter_upload_delay:.1f}s before processing next upload...\n")
        time.sleep(inter_upload_delay)
        UPLOAD_QUEUE.task_done()


def ensure_upload_worker_running():
    global UPLOAD_WORKER_STARTED
    if not UPLOAD_WORKER_STARTED:
        t = threading.Thread(target=upload_worker_thread, daemon=True, name="SerialUploadWorker")
        t.start()
        UPLOAD_WORKER_STARTED = True
        print("[+] Serial upload worker thread started in background.")


def process_and_publish_clip(
    raw_clip_path: Path,
    streamer_name: str,
    spike_keywords: List[str],
) -> Optional[Dict[str, Any]]:
    """
    Executes the next-gen autonomous viral editing pipeline:
    1. Speech transcription with auto-language detection (Hindi/Hinglish/English).
    2. Context-aware viral hook & title generation matching reference styles.
    3. 9:16 layout reframing with hook header and floating PiP streamer cam.
    4. Language-adaptive animated yellow/cyan/white pop subtitles.
    5. Meme sound effects injection and -14 LUFS audio warmth mastering.
    6. Enqueues into rate-limited serial uploader with automatic cloud staging.
    """
    ensure_upload_worker_running()
    timestamp_str = datetime.now().strftime("%Y%m%d_%H%M%S")
    safe_streamer = sanitize_filename(streamer_name)

    # Step 1: Transcribe audio to detect language & spoken context
    print(f"[*] Analyzing speech and language context...")
    detected_lang = "en"
    transcript_text = ""
    trans_res = {}
    try:
        from src.transcribe import transcribe_video
        trans_res, _, _ = transcribe_video(raw_clip_path, lang_mode="auto")
        if trans_res:
            detected_lang = trans_res.get("detected_language", "en")
            transcript_text = trans_res.get("full_text", "")
            print(f"[+] Detected language: '{detected_lang}' | Transcript: '{transcript_text[:60]}...'")
    except Exception as trans_err:
        print(f"[*] Note: Fast transcription notice: {trans_err}")

    # Step 2: Generate dynamic viral hook text and high-CTR title
    from src.viral_hook_generator import generate_viral_hook_and_title
    hook_meta = generate_viral_hook_and_title(
        streamer_name=streamer_name,
        spike_keywords=spike_keywords,
        detected_lang=detected_lang,
        transcript_text=transcript_text,
        game_title="GTA 6"
    )
    hook_text = hook_meta["hook_text"]
    badge_text = hook_meta["badge_text"]
    title = hook_meta["title"]
    description = hook_meta["description"]
    tags = hook_meta["tags"]
    print(f"[🔥 Viral Hook] '{hook_text}' | Title: '{title}'")

    # Step 3: Reframe to 9:16 vertical with top hook banner and floating PiP cam
    vertical_clip = OUTPUT_DIR / f"short_{safe_streamer}_{timestamp_str}_vertical.mp4"
    print(f"[*] Composing viral 9:16 layout (Hook Banner + Action Framing)...")
    reframe_smart_dual_screen(
        input_video=raw_clip_path,
        output_video=vertical_clip,
        hook_text=hook_text,
        badge_text=badge_text
    )
    current_video = vertical_clip if vertical_clip.exists() else raw_clip_path

    # Step 4: Burn language-adaptive animated subtitles (Yellow with heavy black outline)
    if trans_res and trans_res.get("segments"):
        subtitled_clip = OUTPUT_DIR / f"short_{safe_streamer}_{timestamp_str}_subtitled.mp4"
        print(f"[*] Generating viral {detected_lang} animated subtitles...")
        try:
            from src.language_caption_director import generate_language_subtitles
            from src.burn_subtitles import burn_subtitles_to_video

            ass_file = generate_language_subtitles(
                transcription_data=trans_res,
                language=detected_lang,
                width=1080,
                height=1920
            )
            if ass_file and ass_file.exists():
                burn_subtitles_to_video(current_video, ass_file, subtitled_clip)
                if subtitled_clip.exists() and subtitled_clip.stat().st_size > 10000:
                    print(f"[+] Animated subtitles burned into: {subtitled_clip.name}")
                    current_video = subtitled_clip
        except Exception as sub_err:
            print(f"[!] Warning: Subtitle burn notice: {sub_err}")

    # Step 5: Enhance audio with meme sound effects & warmth mastering
    audio_enhanced_clip = OUTPUT_DIR / f"short_{safe_streamer}_{timestamp_str}_final.mp4"
    try:
        from src.meme_audio_enhancer import enhance_audio_with_meme_sfx
        enhance_audio_with_meme_sfx(
            input_video=current_video,
            output_video=audio_enhanced_clip,
            spike_keywords=spike_keywords,
            sfx_timestamps=[1.2]
        )
        if audio_enhanced_clip.exists() and audio_enhanced_clip.stat().st_size > 10000:
            current_video = audio_enhanced_clip
    except Exception as sfx_err:
        print(f"[*] Note: Audio mastering notice: {sfx_err}")

    READY_DIR.mkdir(parents=True, exist_ok=True)

    # Step 6: Push to thread-safe serial upload queue
    queue_item = {
        "final_video": current_video,
        "streamer_name": streamer_name,
        "title": title,
        "description": description,
        "tags": tags,
    }
    UPLOAD_QUEUE.put(queue_item)
    print(f"[+] Video enqueued for serial upload: '{title}' (Queue size: {UPLOAD_QUEUE.qsize()})")
    return queue_item


def prune_old_buffers(max_age_hours: float = 2.0) -> None:
    """Removes temporary raw stream buffers older than max_age_hours to prevent disk bloat."""
    if not BUFFER_DIR.exists():
        return
    cutoff = time.time() - (max_age_hours * 3600.0)
    for f in BUFFER_DIR.glob("raw_*.mp4"):
        try:
            if f.stat().st_mtime < cutoff:
                f.unlink(missing_ok=True)
        except Exception:
            pass


class StreamChatMonitor:
    """
    Monitors a single YouTube live stream chat for velocity spikes and triggers auto-clipping.
    Equipped with self-healing reconnection, manifest refreshing, and error tolerance.
    """
    def __init__(self, video_id: str, streamer_name: str, spike_threshold: float = 2.5):
        self.video_id = video_id
        self.streamer_name = streamer_name
        self.spike_threshold = spike_threshold
        self.recent_msg_times = deque()
        self.baseline_rates = deque(maxlen=30)
        self.last_clip_time = 0.0
        self.last_hls_refresh = 0.0
        self.cooldown_seconds = 180.0  # Min 3 minutes between clips from same stream
        self.collected_raw_clips: List[Path] = []

    def run_monitor(self, max_clips: int = 15):
        print(f"[*] Connecting to live chat for {self.streamer_name} ({self.video_id})...")
        clips_taken = 0
        hls_urls: List[str] = []
        reconnect_count = 0

        while clips_taken < max_clips and reconnect_count < 10:
            chat = None
            for attempt in range(3):
                try:
                    chat = pytchat.create(video_id=self.video_id, interruptable=False)
                    if chat and chat.is_alive():
                        break
                except Exception:
                    time.sleep(2.0 * (attempt + 1))

            if not chat or not chat.is_alive():
                reconnect_count += 1
                print(f"[!] Reconnecting to live chat for {self.streamer_name} (Attempt {reconnect_count}/10)...")
                time.sleep(5.0)
                continue

            print(f"[✔ Connected] Live chat stream attached for {self.streamer_name}")
            reconnect_count = 0  # Reset counter on successful attach

            try:
                alive_checks = 0
                while clips_taken < max_clips:
                    if not chat.is_alive():
                        print(f"[*] Stream '{self.streamer_name}' chat indicates stream has ended.")
                        break

                    items = chat.get().sync_items()
                    for c in items:
                        now = time.time()
                        self.recent_msg_times.append(now)

                        # Prune timestamps older than 5 seconds
                        while self.recent_msg_times and now - self.recent_msg_times[0] > 5.0:
                            self.recent_msg_times.popleft()

                        current_rate = len(self.recent_msg_times) / 5.0
                        msg_lower = c.message.lower()
                        matched_keywords = [k for k in REACTION_KEYWORDS if k in msg_lower]

                        avg_baseline = (sum(self.baseline_rates) / len(self.baseline_rates)) if self.baseline_rates else 1.0
                        self.baseline_rates.append(current_rate)

                        # Detect spike: current rate exceeds baseline multiplier or strong keyword burst
                        is_velocity_spike = current_rate >= max(3.0, avg_baseline * self.spike_threshold)
                        is_keyword_spike = len(matched_keywords) >= 2 or ("clip" in matched_keywords)

                        if (is_velocity_spike or is_keyword_spike) and (now - self.last_clip_time > self.cooldown_seconds):
                            print(f"\n[🔥 SPIKE DETECTED] {self.streamer_name} | Rate: {current_rate:.1f} msg/s (Base: {avg_baseline:.1f})")
                            print(f"    Message: '{c.author.name}': '{c.message}'")
                            self.last_clip_time = now

                            # Refresh HLS URLs every 5 minutes to prevent expired video tokens
                            if not hls_urls or (now - self.last_hls_refresh > 300.0):
                                hls_urls = get_stream_hls_url(self.video_id)
                                self.last_hls_refresh = now

                            if hls_urls:
                                safe_name = sanitize_filename(self.streamer_name)
                                clip_name = f"raw_{safe_name}_{int(now)}.mp4"
                                raw_clip = BUFFER_DIR / clip_name
                                print(f"[*] Slicing 30s moment (prior 20s before spike)...")
                                success = extract_clip_from_stream(hls_urls, raw_clip, duration_s=30)
                                if success:
                                    process_and_publish_clip(raw_clip, self.streamer_name, matched_keywords)
                                    clips_taken += 1
                                    self.collected_raw_clips.append(raw_clip)
                                    prune_old_buffers(max_age_hours=2.0)

                                    # Long-form video detection: High viral velocity or 3 accumulated highlights
                                    if len(self.collected_raw_clips) >= 3 or current_rate >= 8.5:
                                        try:
                                            from src.long_video_producer import (
                                                compile_highlight_episode,
                                                build_long_video_metadata,
                                                extract_long_stream_segment
                                            )
                                            long_out = OUTPUT_DIR / f"long_{safe_name}_{int(now)}_episode.mp4"
                                            if current_rate >= 8.5:
                                                print(f"[🎬 Long-Form Video] High viral hype ({current_rate:.1f} msg/s)! Cutting 3.5m continuous scene...")
                                                extract_long_stream_segment(hls_urls, long_out, duration_seconds=210, lookback_seconds=60)
                                            elif len(self.collected_raw_clips) >= 3:
                                                print(f"[🎬 Long-Form Video] Compiling 3-clip highlight episode for {self.streamer_name}...")
                                                compile_highlight_episode(
                                                    clip_paths=self.collected_raw_clips[-3:],
                                                    output_path=long_out,
                                                    episode_title=f"{self.streamer_name} GTA 6 Marathon",
                                                    intro_hook_text=f"{self.streamer_name.upper()} GTA 6 MARATHON HIGHLIGHTS"
                                                )

                                            if long_out.exists() and long_out.stat().st_size > 100000:
                                                long_meta = build_long_video_metadata(
                                                    streamer_name=self.streamer_name,
                                                    climax_keywords=matched_keywords,
                                                    episode_duration_s=180
                                                )
                                                UPLOAD_QUEUE.put({
                                                    "final_video": long_out,
                                                    "streamer_name": self.streamer_name,
                                                    "title": long_meta["title"],
                                                    "description": long_meta["description"],
                                                    "tags": long_meta["tags"]
                                                })
                                                print(f"[+] Long-Form Video enqueued: '{long_meta['title']}'")
                                                self.collected_raw_clips.clear()
                                        except Exception as long_err:
                                            print(f"[!] Long video production notice: {long_err}")
                            else:
                                print(f"[!] Unable to acquire live stream HLS feed.")

                    time.sleep(1.0)
            except Exception as loop_err:
                print(f"[!] Live chat exception for {self.streamer_name}: {loop_err}. Self-healing in 5s...")
                time.sleep(5.0)

            # If inner loop finished because stream died, break outer reconnection loop immediately
            if chat and not chat.is_alive():
                break

        # If stream concluded, automatically rotate to a fresh active live stream!
        print(f"[*] Stream '{self.streamer_name}' ({self.video_id}) concluded. Auto-scouting replacement stream...")
        rotation_queries = ["GTA 6 live stream", "GTA 6 gameplay live", "GTA 5 live stream", "GTA live"]
        for q in rotation_queries:
            try:
                fresh_streams = discover_active_live_streams(q, max_streams=6)
                for fs in fresh_streams:
                    if fs["video_id"] != self.video_id:
                        print(f"[🔄 Stream Rotated] Switched to new active live stream: '{fs['name']}' ({fs['video_id']})")
                        self.video_id = fs["video_id"]
                        self.streamer_name = fs["name"]
                        self.last_hls_refresh = 0.0
                        return self.run_monitor(max_clips=max_clips)
            except Exception as rot_err:
                print(f"[!] Stream rotation query notice ({q}): {rot_err}")


import threading


def monitor_streams_orchestrator(stream_targets: List[Dict[str, str]]):
    """
    Launches concurrent multi-threaded monitors for all targeted live streams.
    """
    BUFFER_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    ensure_upload_worker_running()
    print(f"\n============================================================")
    print(f"🎬 StreamSniper Perpetual Agency Active")
    print(f"Channel: @lifetale.official")
    print(f"Monitoring {len(stream_targets)} target streams simultaneously")
    print(f"============================================================\n")

    threads = []
    for target in stream_targets:
        vid = get_stream_video_id(target["url"])
        name = target.get("name", "Creator")
        monitor = StreamChatMonitor(video_id=vid, streamer_name=name)
        t = threading.Thread(target=monitor.run_monitor, daemon=True, name=f"Monitor_{vid}")
        t.start()
        threads.append(t)
        print(f"[+] Started background live monitor for '{name}' (ID: {vid})")
        time.sleep(1.5)  # Stagger thread connections on Windows

    # Monitor threads for up to 30 minutes before refreshing stream list
    cycle_start = time.time()
    max_cycle_duration = 1800.0  # 30 minutes per scout cycle

    try:
        while any(t.is_alive() for t in threads):
            if time.time() - cycle_start > max_cycle_duration:
                print("[*] 30-minute monitoring cycle completed. Cycling to fresh streams...")
                break
            time.sleep(2.0)
    except KeyboardInterrupt:
        print("\n[*] Stopping StreamSniper orchestrator...")
        raise


def run_perpetual_agency_loop(manual_streams: Optional[List[str]] = None):
    """
    Infinite outer loop that runs the agency indefinitely.
    Auto-scouts active streams, clips moments, and restarts seamlessly when streams conclude.
    """
    scout_queries = [
        "GTA 6 live stream",
        "GTA VI live",
        "GTA 6 gameplay live",
        "GTA 6 on PS5 PRO live",
        "GTA 5 live stream",
        "GTA online live",
    ]
    query_idx = 0

    while True:
        try:
            targets = []
            config_file = WORKSPACE_DIR / "stream_targets.json"

            if manual_streams:
                for idx, s in enumerate(manual_streams):
                    targets.append({"url": s, "name": f"Streamer_{idx+1}"})
            elif config_file.exists():
                try:
                    with open(config_file, "r", encoding="utf-8") as f:
                        cfg = json.load(f)
                        configured = [s for s in cfg.get("streams", []) if s.get("enabled", True)]
                        targets = [s for s in configured if "live_stream_id" not in s.get("url", "")]
                except Exception as e:
                    print(f"[!] Warning reading config: {e}")

            if not targets:
                active_query = scout_queries[query_idx % len(scout_queries)]
                query_idx += 1
                targets = discover_active_live_streams(query=active_query, max_streams=6)

            if not targets:
                print("[*] No active streams found right now. Sleeping 30s before next scout cycle...")
                time.sleep(30.0)
                continue

            monitor_streams_orchestrator(targets)

        except KeyboardInterrupt:
            print("[*] Manual stop signal received. Exiting agency loop.")
            break
        except Exception as e:
            print(f"[!] Agency orchestrator encountered an unexpected error: {e}. Re-spawning in 15s...")
            time.sleep(15.0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="StreamSniper: Perpetual Live Stream Auto-Clipper")
    parser.add_argument("--streams", nargs="+", help="YouTube live stream URLs or video IDs")
    args = parser.parse_args()

    run_perpetual_agency_loop(manual_streams=args.streams)
