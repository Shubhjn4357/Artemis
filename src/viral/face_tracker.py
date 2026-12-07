"""
Face Tracking and Trajectory Smoothing for Auto-Reframe.
Provides BlazeFace short-range detection with strided proxy downsampling,
dead-zone gating (<4% width micro-movements), and two-pass zero-phase EMA gimbal smoothing.
"""

from __future__ import annotations

import gc
import urllib.request
from pathlib import Path
from typing import List, Optional, Tuple

import cv2
import numpy as np

MODEL_DIR = Path("assets/models")
BLAZE_MODEL_PATH = MODEL_DIR / "blaze_face_short_range.tflite"


def ensure_face_model() -> Path:
    """
    Ensures lightweight BlazeFace short-range detection model is available locally.
    
    Returns:
        Path: Path to the cached blaze_face_short_range.tflite model file.
    """
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    if not BLAZE_MODEL_PATH.exists():
        url = "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite"
        print("[FaceTracker] Downloading lightweight BlazeFace model (~230KB)...")
        urllib.request.urlretrieve(url, str(BLAZE_MODEL_PATH))
    return BLAZE_MODEL_PATH


def detect_face_centers_strided(
    cap: cv2.VideoCapture,
    src_w: int,
    src_h: int,
    stride: int = 3
) -> Tuple[List[float], List[bool], List[Tuple[Optional[float], Optional[float]]]]:
    """
    Runs strided face detection on 480p proxy frames every Nth frame.
    
    Args:
        cap: OpenCV VideoCapture handle.
        src_w: Width of source video.
        src_h: Height of source video.
        stride: Frame sample stride (default: 3).
        
    Returns:
        Tuple: (raw_centers_x, scene_cuts, two_face_pairs)
    """
    import mediapipe as mp
    from mediapipe.tasks.python import vision, BaseOptions

    model_path = ensure_face_model()
    options = vision.FaceDetectorOptions(
        base_options=BaseOptions(model_asset_path=str(model_path)),
        min_detection_confidence=0.55
    )
    detector = vision.FaceDetector.create_from_options(options)

    proxy_h = 480
    proxy_w = int(480 * (src_w / src_h))
    default_center = src_w / 2.0

    raw_centers: List[float] = []
    scene_cuts: List[bool] = []
    two_faces: List[Tuple[Optional[float], Optional[float]]] = []
    prev_hist = None

    frame_idx = 0
    last_detected_cx = default_center

    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if frame_idx % stride == 0:
            proxy = cv2.resize(frame, (proxy_w, proxy_h))
            hsv = cv2.cvtColor(proxy, cv2.COLOR_BGR2HSV)
            hist = cv2.calcHist([hsv], [0, 1], None, [20, 20], [0, 180, 0, 256])
            cv2.normalize(hist, hist, 0, 1, cv2.NORM_MINMAX)

            is_cut = bool(prev_hist is not None and cv2.compareHist(prev_hist, hist, cv2.HISTCMP_CORREL) < 0.50)
            prev_hist = hist
            scene_cuts.append(is_cut)

            rgb_proxy = cv2.cvtColor(proxy, cv2.COLOR_BGR2RGB)
            result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_proxy))

            if result.detections:
                if len(result.detections) >= 2:
                    xs = sorted([d.bounding_box.origin_x + d.bounding_box.width / 2 for d in result.detections[:2]])
                    two_faces.append(((xs[0] / proxy_w) * src_w, (xs[1] / proxy_w) * src_w))
                else:
                    two_faces.append((None, None))

                best_det = max(result.detections, key=lambda d: d.bounding_box.width * d.bounding_box.height)
                bb = best_det.bounding_box
                last_detected_cx = float(((bb.origin_x + bb.width / 2.0) / proxy_w) * src_w)
            else:
                two_faces.append((None, None))

            raw_centers.append(last_detected_cx)
        frame_idx += 1

    detector.close()
    del detector
    gc.collect()
    return raw_centers, scene_cuts, two_faces


def smooth_gimbal_trajectory(
    raw_centers: List[float],
    scene_cuts: List[bool],
    src_w: int,
    alpha: float = 0.12
) -> List[float]:
    """
    Applies dead-zone gating (<4% width micro-movements) and two-pass zero-phase EMA smoothing.
    Resets instantly on scene cuts to eliminate transition lag.
    
    Args:
        raw_centers: Sampled face center coordinates along the x-axis.
        scene_cuts: Boolean list flagging detected scene transitions.
        src_w: Width of the source video in pixels.
        alpha: Smoothing coefficient (lower = smoother glide).
        
    Returns:
        List[float]: Zero-phase smoothed center coordinates.
    """
    if not raw_centers:
        return []

    # 1. Dead-zone gating (ignore micro jitter < 4% width)
    dead_zone_px = 0.04 * src_w
    gated = [raw_centers[0]]
    for i in range(1, len(raw_centers)):
        if scene_cuts[i]:
            gated.append(raw_centers[i])
        else:
            diff = raw_centers[i] - gated[-1]
            if abs(diff) < dead_zone_px:
                gated.append(gated[-1])
            else:
                gated.append(raw_centers[i])

    # 2. Forward EMA pass
    n = len(gated)
    fwd = [gated[0]]
    for i in range(1, n):
        if scene_cuts[i]:
            fwd.append(gated[i])
        else:
            fwd.append(alpha * gated[i] + (1.0 - alpha) * fwd[-1])

    # 3. Backward EMA pass (zero-phase cinematic glide)
    bwd = [0.0] * n
    bwd[-1] = fwd[-1]
    for i in range(n - 2, -1, -1):
        if (i + 1 < n) and scene_cuts[i + 1]:
            bwd[i] = fwd[i]
        else:
            bwd[i] = alpha * fwd[i] + (1.0 - alpha) * bwd[i + 1]

    return bwd
