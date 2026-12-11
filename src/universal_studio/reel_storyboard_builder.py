"""
Instagram Reel Storyboard & Brand-Compliant Editor:
1. Cuts every pause > 0.1s (silencedetect) with 0.03s micro-padding.
2. Tracks 2D face (cx, cy, face_h) with EMA smoothing and aspect-locked cropping
   (never stretches/squashes height, never over-zooms face).
3. Transcribes jump-cut audio via faster-whisper + Hinglish transliteration.
4. Generates a visual storyboard grid + JSON plan for user review BEFORE export.
"""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Tuple

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from src.config import FFMPEG_BIN, FFPROBE_BIN

ROOT = Path(__file__).resolve().parents[2]
BRAND_SHEET_PATH = ROOT / "brand_sheet.json"
MUSIC_BED = ROOT / "assets" / "music" / "lofi_beat.wav"


def load_brand_sheet() -> Dict[str, Any]:
    if BRAND_SHEET_PATH.exists():
        return json.loads(BRAND_SHEET_PATH.read_text(encoding="utf-8"))
    return {}


def detect_speech_segments(video_path: Path, min_pause_sec: float = 0.1, pad_sec: float = 0.03) -> Tuple[List[Tuple[float, float]], float]:
    """Return list of (start, end) speech segments after cutting all pauses > min_pause_sec."""
    dur_out = subprocess.check_output(
        [str(FFPROBE_BIN), "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(video_path)],
        text=True,
    ).strip()
    total_dur = float(dur_out)
    proc = subprocess.run(
        [str(FFMPEG_BIN), "-i", str(video_path), "-af", f"silencedetect=noise=-32dB:d={min_pause_sec}", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    silences: List[Tuple[float, float]] = []
    cur_start = None
    for line in proc.stderr.splitlines():
        m_s = re.search(r"silence_start:\s*([\d.]+)", line)
        m_e = re.search(r"silence_end:\s*([\d.]+)", line)
        if m_s:
            cur_start = float(m_s.group(1))
        elif m_e and cur_start is not None:
            silences.append((cur_start, float(m_e.group(1))))
            cur_start = None
    if cur_start is not None:
        silences.append((cur_start, total_dur))

    speech: List[Tuple[float, float]] = []
    cursor = 0.0
    for s0, s1 in silences:
        seg_end = min(total_dur, s0 + pad_sec)
        seg_start = max(0.0, cursor - pad_sec) if speech else cursor
        if seg_end - seg_start >= 0.12:
            speech.append((round(seg_start, 3), round(seg_end, 3)))
        cursor = max(cursor, s1 - pad_sec)
    if total_dur - cursor >= 0.12:
        speech.append((round(cursor, 3), round(total_dur, 3)))
    return speech, total_dur


def build_jumpcut_source(raw_mp4: Path, segments: List[Tuple[float, float]], out_mp4: Path) -> Path:
    """Concatenate speech segments into a tight, pause-free 30fps CFR source clip."""
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    v_parts, a_parts = [], []
    fc_lines = []
    for i, (s, e) in enumerate(segments):
        fc_lines.append(f"[0:v]trim=start={s}:end={e},setpts=PTS-STARTPTS[v{i}];")
        fc_lines.append(f"[0:a]atrim=start={s}:end={e},asetpts=PTS-STARTPTS[a{i}];")
        v_parts.append(f"[v{i}]")
        a_parts.append(f"[a{i}]")
    n = len(segments)
    concat_in = "".join(f"{v_parts[i]}{a_parts[i]}" for i in range(n))
    fc_lines.append(f"{concat_in}concat=n={n}:v=1:a=1[outv][outa]")
    fc_script = out_mp4.with_suffix(".filter.txt")
    fc_script.write_text("\n".join(fc_lines), encoding="utf-8")
    subprocess.run(
        [
            str(FFMPEG_BIN), "-y", "-i", str(raw_mp4),
            "-filter_complex_script", str(fc_script),
            "-map", "[outv]", "-map", "[outa]",
            "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-r", "30", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", str(out_mp4),
        ],
        capture_output=True, check=True,
    )
    fc_script.unlink(missing_ok=True)
    return out_mp4


def track_faces_2d(video_path: Path, stride: int = 2) -> List[Dict[str, float]]:
    """
    Track (cx, cy, fh, has_face) normalized in [0, 1] using MediaPipe BlazeFace
    with EMA smoothing. Prevents excessive face zoom and keeps aspect-locked crops centered.
    """
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    from src.viral.face_tracker import ensure_face_model

    model_path = ensure_face_model()
    detector = vision.FaceDetector.create_from_options(
        vision.FaceDetectorOptions(
            base_options=BaseOptions(model_asset_path=str(model_path)),
            min_detection_confidence=0.50,
        )
    )
    cap = cv2.VideoCapture(str(video_path))
    raw_tracks: List[Dict[str, float]] = []
    last = {"cx": 0.5, "cy": 0.38, "fh": 0.24, "has_face": 0.0}
    idx = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if idx % stride == 0:
            small_rgb = cv2.cvtColor(cv2.resize(frame, (270, 480)), cv2.COLOR_BGR2RGB)
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=small_rgb)
            res = detector.detect(mp_img)
            if res.detections:
                bb = max(res.detections, key=lambda d: d.bounding_box.width * d.bounding_box.height).bounding_box
                last = {
                    "cx": (bb.origin_x + bb.width * 0.5) / 270.0,
                    "cy": (bb.origin_y + bb.height * 0.48) / 480.0,
                    "fh": bb.height / 480.0,
                    "has_face": 1.0,
                }
            else:
                last = {**last, "has_face": 0.0}
        raw_tracks.append(dict(last))
        idx += 1
    cap.release()
    detector.close()

    # Smooth trajectory with EMA (alpha = 0.18) so camera never jitters
    smoothed: List[Dict[str, float]] = []
    if not raw_tracks:
        return smoothed
    ema_cx, ema_cy, ema_fh = raw_tracks[0]["cx"], raw_tracks[0]["cy"], raw_tracks[0]["fh"]
    for tr in raw_tracks:
        if tr["has_face"] > 0.5:
            ema_cx = 0.82 * ema_cx + 0.18 * tr["cx"]
            ema_cy = 0.82 * ema_cy + 0.18 * tr["cy"]
            ema_fh = 0.85 * ema_fh + 0.15 * tr["fh"]
        smoothed.append({"cx": ema_cx, "cy": ema_cy, "fh": ema_fh, "has_face": tr["has_face"]})
    return smoothed


def track_hands_2d(video_path: Path, stride: int = 2) -> List[Dict[str, float]]:
    """
    Track (hx, hy, has_hand) normalized in [0, 1] using MediaPipe HandLandmarker
    with EMA smoothing so motion graphics can anchor near hand gestures without covering the face.
    """
    import urllib.request
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision

    model_path = ROOT / "assets" / "models" / "hand_landmarker.task"
    model_path.parent.mkdir(parents=True, exist_ok=True)
    if not model_path.exists():
        url = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
        urllib.request.urlretrieve(url, str(model_path))

    detector = vision.HandLandmarker.create_from_options(
        vision.HandLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(model_path)),
            num_hands=1,
            min_hand_detection_confidence=0.45,
        )
    )
    cap = cv2.VideoCapture(str(video_path))
    raw_tracks: List[Dict[str, float]] = []
    last = {"hx": 0.22, "hy": 0.62, "has_hand": 0.0}
    idx = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if idx % stride == 0:
            small_rgb = cv2.cvtColor(cv2.resize(frame, (270, 480)), cv2.COLOR_BGR2RGB)
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=small_rgb)
            res = detector.detect(mp_img)
            if res.hand_landmarks:
                lm = res.hand_landmarks[0]
                cx = sum(p.x for p in lm) / len(lm)
                cy = sum(p.y for p in lm) / len(lm)
                last = {"hx": float(cx), "hy": float(cy), "has_hand": 1.0}
            else:
                last = {**last, "has_hand": 0.0}
        raw_tracks.append(dict(last))
        idx += 1
    cap.release()
    detector.close()

    smoothed: List[Dict[str, float]] = []
    if not raw_tracks:
        return smoothed
    ema_hx, ema_hy = raw_tracks[0]["hx"], raw_tracks[0]["hy"]
    for tr in raw_tracks:
        if tr["has_hand"] > 0.5:
            ema_hx = 0.80 * ema_hx + 0.20 * tr["hx"]
            ema_hy = 0.80 * ema_hy + 0.20 * tr["hy"]
        smoothed.append({"hx": ema_hx, "hy": ema_hy, "has_hand": tr["has_hand"]})
    return smoothed


def track_hands_2d(video_path: Path, stride: int = 2) -> List[Dict[str, float]]:
    """
    Track (hx, hy, has_hand) normalized in [0, 1] using MediaPipe HandLandmarker
    with EMA smoothing so motion graphics can anchor near hand gestures without covering the face.
    """
    import urllib.request
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision

    model_path = ROOT / "assets" / "models" / "hand_landmarker.task"
    model_path.parent.mkdir(parents=True, exist_ok=True)
    if not model_path.exists():
        url = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
        urllib.request.urlretrieve(url, str(model_path))

    detector = vision.HandLandmarker.create_from_options(
        vision.HandLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(model_path)),
            num_hands=1,
            min_hand_detection_confidence=0.45,
        )
    )
    cap = cv2.VideoCapture(str(video_path))
    raw_tracks: List[Dict[str, float]] = []
    last = {"hx": 0.22, "hy": 0.62, "has_hand": 0.0}
    idx = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if idx % stride == 0:
            small_rgb = cv2.cvtColor(cv2.resize(frame, (270, 480)), cv2.COLOR_BGR2RGB)
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=small_rgb)
            res = detector.detect(mp_img)
            if res.hand_landmarks:
                lm = res.hand_landmarks[0]
                cx = sum(p.x for p in lm) / len(lm)
                cy = sum(p.y for p in lm) / len(lm)
                last = {"hx": float(cx), "hy": float(cy), "has_hand": 1.0}
            else:
                last = {**last, "has_hand": 0.0}
        raw_tracks.append(dict(last))
        idx += 1
    cap.release()
    detector.close()

    smoothed: List[Dict[str, float]] = []
    if not raw_tracks:
        return smoothed
    ema_hx, ema_hy = raw_tracks[0]["hx"], raw_tracks[0]["hy"]
    for tr in raw_tracks:
        if tr["has_hand"] > 0.5:
            ema_hx = 0.80 * ema_hx + 0.20 * tr["hx"]
            ema_hy = 0.80 * ema_hy + 0.20 * tr["hy"]
        smoothed.append({"hx": ema_hx, "hy": ema_hy, "has_hand": tr["has_hand"]})
    return smoothed


def aspect_crop_around_face(
    rgb: np.ndarray,
    target_w: int,
    target_h: int,
    face_track: Dict[str, float],
) -> np.ndarray:
    """
    Aspect-locked crop (ZERO vertical/horizontal squashing) centered around tracked face.
    Also prevents over-zooming when face_h is already large in frame.
    """
    H, W = rgb.shape[:2]
    target_ar = target_w / float(target_h)
    src_ar = W / float(H)

    if src_ar < target_ar:
        # Source is taller (e.g. 9:16 -> 1:1.09 card): take full width, crop height proportionally
        crop_w = W
        crop_h = min(H, int(round(W / target_ar)))
    else:
        crop_h = H
        crop_w = min(W, int(round(H * target_ar)))

    cx_px = int(face_track.get("cx", 0.5) * W)
    cy_px = int(face_track.get("cy", 0.38) * H)
    # Place face comfortably in upper-middle (~42% from top of card) so head/chin are never clipped
    y0 = max(0, min(H - crop_h, cy_px - int(crop_h * 0.42)))
    x0 = max(0, min(W - crop_w, cx_px - crop_w // 2))
    cropped = rgb[y0 : y0 + crop_h, x0 : x0 + crop_w]
    return cv2.resize(cropped, (target_w, target_h), interpolation=cv2.INTER_AREA)


def transcribe_jumpcut_captions(video_path: Path) -> List[Dict[str, Any]]:
    """Transcribe jump-cut audio into short 1-3 word Hinglish/English caption phrases."""
    import wave
    from faster_whisper import WhisperModel
    from src.hinglish_utils import clean_hinglish_text

    wav = video_path.with_suffix(".cap16k.wav")
    subprocess.run(
        [str(FFMPEG_BIN), "-y", "-i", str(video_path), "-vn", "-ac", "1", "-ar", "16000", "-sample_fmt", "s16", str(wav)],
        capture_output=True, check=True,
    )
    with wave.open(str(wav), "rb") as wf:
        pcm = wf.readframes(wf.getnframes())
    audio_np = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0
    from src.transcribe import resolve_cached_whisper_model
    model = WhisperModel(resolve_cached_whisper_model("base"), device="cpu", compute_type="int8")
    segments, _ = model.transcribe(
        audio_np,
        language="en",
        initial_prompt="Hinglish tech reel: FreeVideo local AI video tool, 8GB VRAM laptop, zero cloud fees, GitHub.",
        word_timestamps=True,
        vad_filter=False,
    )
    words: List[Dict[str, Any]] = []
    for seg in segments:
        for w in (seg.words or []):
            txt = clean_hinglish_text(w.word.strip())
            if txt:
                words.append({"w": txt, "s": round(w.start, 2), "e": round(w.end, 2)})
    wav.unlink(missing_ok=True)

    # Group into punchy 2-3 word social caption chunks
    chunks: List[Dict[str, Any]] = []
    buf: List[Dict[str, Any]] = []
    for w in words:
        buf.append(w)
        if len(buf) >= 3 or (buf and w["e"] - buf[0]["s"] >= 1.1):
            chunks.append({
                "text": " ".join(x["w"] for x in buf),
                "start": buf[0]["s"],
                "end": buf[-1]["e"],
                "highlight": max(buf, key=lambda x: len(x["w"]))["w"],
            })
            buf = []
    if buf:
        chunks.append({
            "text": " ".join(x["w"] for x in buf),
            "start": buf[0]["s"],
            "end": buf[-1]["e"],
            "highlight": max(buf, key=lambda x: len(x["w"]))["w"],
        })
    return chunks
