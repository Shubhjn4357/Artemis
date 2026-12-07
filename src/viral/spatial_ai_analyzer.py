"""
Spatial AI Analysis & Vision Engine for ArtemisStudio.
Analyzes video for:
1. Hand pointing gestures and gesture vectors (top-left, top-right, center-top).
2. Frame occupancy & negative/empty space detection for sticker/meme placement.
3. Face tracking, head orientation, and emotional motion intensity.
4. Depth matting masks for 'Caption Behind Speaker' visual effects.
"""

from __future__ import annotations

import gc
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np

from src.config import WORKSPACE_DIR
from utils.resource_guard import ResourceGuard


class SpatialAIAnalyzer:
    """Performs local-first computer vision and spatial analysis on video frames."""

    def __init__(self, stride: int = 5):
        self.stride = stride

    def analyze_video_spatial_profile(
        self,
        video_path: Path,
        max_duration_sec: float = 60.0
    ) -> Dict[str, Any]:
        """
        Analyzes video spatial dynamics across frames:
        detects empty space quadrants, gesture pointing events, and face framing.
        """
        cap = cv2.VideoCapture(str(video_path))
        if not cap.isOpened():
            return self._fallback_spatial_profile()

        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or 1080
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or 1920
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        max_frames = min(total_frames, int(max_duration_sec * fps))

        pointing_events: List[Dict[str, Any]] = []
        quadrant_occupancies = {"top_left": 0.0, "top_right": 0.0, "top_center": 0.0}
        speaker_positions: List[Tuple[float, float]] = []

        frame_idx = 0
        samples_count = 0

        # Background subtractor for fast CPU motion & hand movement analysis
        bg_subtractor = cv2.createBackgroundSubtractorMOG2(history=30, varThreshold=25, detectShadows=False)

        while cap.isOpened() and frame_idx < max_frames:
            ret, frame = cap.read()
            if not ret or frame is None:
                break

            if frame_idx % self.stride == 0:
                samples_count += 1
                t_sec = round(frame_idx / fps, 3)

                # Resize to fast proxy for instant CPU evaluation
                proxy_w, proxy_h = 360, 640
                proxy = cv2.resize(frame, (proxy_w, proxy_h), interpolation=cv2.INTER_LINEAR)
                gray = cv2.cvtColor(proxy, cv2.COLOR_BGR2GRAY)

                # 1. Motion & Hand Pointing detection via contour analysis
                fg_mask = bg_subtractor.apply(proxy)
                pointing = self._detect_pointing_gesture(fg_mask, proxy_w, proxy_h, t_sec)
                if pointing:
                    pointing_events.append(pointing)

                # 2. Speaker Face / Center of mass
                cx, cy = self._estimate_speaker_center(gray, proxy_w, proxy_h)
                speaker_positions.append((cx / proxy_w, cy / proxy_h))

                # 3. Quadrant occupancy
                self._update_quadrant_density(gray, quadrant_occupancies, proxy_w, proxy_h)

            frame_idx += 1

        cap.release()
        cv2.destroyAllWindows()
        gc.collect()

        # Compute average empty quadrant
        best_empty_quadrant = self._resolve_best_empty_space(quadrant_occupancies, samples_count)

        # Consolidate pointing clusters
        cleaned_pointing = self._consolidate_pointing_events(pointing_events, min_gap_sec=2.0)

        return {
            "best_empty_space": best_empty_quadrant,
            "pointing_events": cleaned_pointing,
            "speaker_mean_x": float(np.mean([p[0] for p in speaker_positions])) if speaker_positions else 0.5,
            "speaker_mean_y": float(np.mean([p[1] for p in speaker_positions])) if speaker_positions else 0.55,
            "total_gestures_detected": len(cleaned_pointing),
            "video_dimensions": {"width": w, "height": h, "fps": fps},
        }

    def _detect_pointing_gesture(
        self, fg_mask: np.ndarray, w: int, h: int, t_sec: float
    ) -> Optional[Dict[str, Any]]:
        """Detects high-aspect ratio pointing contours in upper quadrants."""
        # Focus on upper 65% of frame where pointing into space occurs
        roi = fg_mask[0 : int(h * 0.65), :]
        contours, _ = cv2.findContours(roi, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area > 1200:
                x, y, cw, ch = cv2.boundingRect(cnt)
                # Check for outstretched hand/arm elongation
                aspect = max(cw, ch) / (min(cw, ch) + 1e-5)
                if aspect > 1.8:
                    center_x = (x + cw / 2.0) / w
                    center_y = (y + ch / 2.0) / h
                    # Determine target quadrant
                    if center_x < 0.42:
                        target = "top_left"
                        target_xy = (0.25, 0.25)
                    elif center_x > 0.58:
                        target = "top_right"
                        target_xy = (0.75, 0.25)
                    else:
                        target = "top_center"
                        target_xy = (0.50, 0.18)

                    return {
                        "timestamp": t_sec,
                        "gesture": f"pointing_{target}",
                        "target_quadrant": target,
                        "target_coord": target_xy,
                    }
        return None

    def _estimate_speaker_center(self, gray: np.ndarray, w: int, h: int) -> Tuple[float, float]:
        """Estimates speaker upper torso/head center coordinates."""
        # Threshold darker/denser regions in center third
        center_band = gray[:, int(w * 0.25) : int(w * 0.75)]
        moments = cv2.moments(center_band)
        if moments["m00"] > 0:
            cx = (moments["m10"] / moments["m00"]) + (w * 0.25)
            cy = moments["m01"] / moments["m00"]
            return float(cx), float(cy)
        return float(w * 0.5), float(h * 0.55)

    def _update_quadrant_density(
        self, gray: np.ndarray, occupancies: Dict[str, float], w: int, h: int
    ) -> None:
        """Accumulates edge density across top quadrants to find emptiest space."""
        edges = cv2.Canny(gray, 50, 150)
        h_third = int(h * 0.40)
        w_half = int(w * 0.50)

        top_l = np.count_nonzero(edges[0:h_third, 0:w_half])
        top_r = np.count_nonzero(edges[0:h_third, w_half:w])
        top_c = np.count_nonzero(edges[0:int(h * 0.25), int(w * 0.25) : int(w * 0.75)])

        occupancies["top_left"] += top_l
        occupancies["top_right"] += top_r
        occupancies["top_center"] += top_c

    def _resolve_best_empty_space(
        self, occupancies: Dict[str, float], samples: int
    ) -> str:
        """Determines the cleanest quadrant with minimum visual clutter."""
        if not samples:
            return "top_right"
        sorted_quads = sorted(occupancies.items(), key=lambda item: item[1])
        return sorted_quads[0][0]

    def _consolidate_pointing_events(
        self, events: List[Dict[str, Any]], min_gap_sec: float = 2.0
    ) -> List[Dict[str, Any]]:
        """Groups contiguous pointing detections into distinct gesture timestamps."""
        if not events:
            return []
        consolidated = [events[0]]
        for ev in events[1:]:
            prev = consolidated[-1]
            if (ev["timestamp"] - prev["timestamp"]) >= min_gap_sec:
                consolidated.append(ev)
        return consolidated

    def _fallback_spatial_profile(self) -> Dict[str, Any]:
        """Provides default spatial metadata if video cannot be opened."""
        return {
            "best_empty_space": "top_right",
            "pointing_events": [],
            "speaker_mean_x": 0.5,
            "speaker_mean_y": 0.55,
            "total_gestures_detected": 0,
            "video_dimensions": {"width": 1080, "height": 1920, "fps": 30.0},
        }

    def generate_depth_matting_mask(
        self,
        frame: np.ndarray,
        threshold: float = 0.5
    ) -> np.ndarray:
        """
        Generates foreground alpha mask for 'Caption on Background' composite.
        Returns uint8 alpha channel (255 = speaker foreground, 0 = background).
        """
        h, w = frame.shape[:2]
        # Fast HSV skin and luminance proxy mask
        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        lower_skin = np.array([0, 20, 70], dtype=np.uint8)
        upper_skin = np.array([25, 255, 255], dtype=np.uint8)
        skin_mask = cv2.inRange(hsv, lower_skin, upper_skin)

        # Morphological close & blur for organic silhouette
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
        mask_closed = cv2.morphologyEx(skin_mask, cv2.MORPH_CLOSE, kernel, iterations=2)
        blurred_mask = cv2.GaussianBlur(mask_closed, (21, 21), 0)

        # Composite central speaker box
        center_x1, center_x2 = int(w * 0.2), int(w * 0.8)
        speaker_mask = np.zeros((h, w), dtype=np.uint8)
        speaker_mask[int(h * 0.2) : h, center_x1:center_x2] = 255

        final_alpha = cv2.bitwise_and(blurred_mask, speaker_mask)
        return final_alpha
