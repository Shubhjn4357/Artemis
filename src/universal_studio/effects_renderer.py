"""
Deterministic Frame-Accurate Renderers for Camera, Transitions, and Cinematic VFX.
All functions operate on RGB uint8 numpy arrays at normalized progress t in [0, 1].
"""

from __future__ import annotations

import math
from typing import Tuple

import cv2
import numpy as np

from src.universal_studio.effects_engine import clamp01, easing_value


def apply_ken_burns_frame(
    rgb: np.ndarray,
    progress: float,
    start_scale: float = 1.0,
    end_scale: float = 1.18,
    start_xy: Tuple[float, float] = (0.0, 0.0),
    end_xy: Tuple[float, float] = (0.0, 0.0),
    easing: str = "ease_in_out",
) -> np.ndarray:
    """Apply aspect-safe Ken Burns pan & zoom around an anchor without exposed borders."""
    H, W = rgb.shape[:2]
    e = easing_value(easing, progress)
    scale = max(1.0, start_scale + (end_scale - start_scale) * e)
    ox = start_xy[0] + (end_xy[0] - start_xy[0]) * e
    oy = start_xy[1] + (end_xy[1] - start_xy[1]) * e

    cw, ch = max(2, int(round(W / scale))), max(2, int(round(H / scale)))
    cx = int(round(W * 0.5 + ox * W))
    cy = int(round(H * 0.5 + oy * H))
    x0 = max(0, min(W - cw, cx - cw // 2))
    y0 = max(0, min(H - ch, cy - ch // 2))
    return cv2.resize(rgb[y0 : y0 + ch, x0 : x0 + cw], (W, H), interpolation=cv2.INTER_LINEAR)


def apply_dutch_angle_frame(rgb: np.ndarray, progress: float, end_deg: float = 6.0, easing: str = "ease_in_out") -> np.ndarray:
    """Rotate frame around center with automatic zoom-in to prevent corner clipping."""
    H, W = rgb.shape[:2]
    deg = end_deg * easing_value(easing, progress)
    scale = 1.0 + abs(math.sin(math.radians(deg))) * 0.35
    M = cv2.getRotationMatrix2D((W / 2.0, H / 2.0), deg, scale)
    return cv2.warpAffine(rgb, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)


def apply_handheld_frame(rgb: np.ndarray, time_sec: float, intensity: float = 6.0, frequency: float = 2.4) -> np.ndarray:
    """Deterministic seeded organic handheld camera micro-motion."""
    H, W = rgb.shape[:2]
    dx = math.sin(time_sec * frequency * 2.1) * intensity + math.cos(time_sec * frequency * 3.7) * (intensity * 0.4)
    dy = math.cos(time_sec * frequency * 1.8) * intensity + math.sin(time_sec * frequency * 3.1) * (intensity * 0.4)
    M = np.float32([[1.02, 0, dx - W * 0.01], [0, 1.02, dy - H * 0.01]])
    return cv2.warpAffine(rgb, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)


def apply_film_grain(rgb: np.ndarray, frame_idx: int, strength: float = 14.0, seed: int = 101) -> np.ndarray:
    """Seeded deterministic 35mm film grain."""
    rng = np.random.default_rng(seed + frame_idx)
    noise = rng.normal(0.0, strength, rgb.shape[:2]).astype(np.float32)[:, :, None]
    return np.clip(rgb.astype(np.float32) + noise, 0, 255).astype(np.uint8)


def apply_chromatic_aberration(rgb: np.ndarray, shift_px: int = 3) -> np.ndarray:
    """RGB channel horizontal shift."""
    if shift_px <= 0:
        return rgb
    out = rgb.copy()
    out[:, shift_px:, 0] = rgb[:, :-shift_px, 0]
    out[:, :-shift_px, 2] = rgb[:, shift_px:, 2]
    return out


def apply_vhs_crt(rgb: np.ndarray, frame_idx: int, chroma_px: int = 3, scanline_alpha: float = 0.14) -> np.ndarray:
    """1980s VHS/CRT pass: chroma shift + scanlines + seeded tracking line."""
    out = apply_chromatic_aberration(rgb, chroma_px).astype(np.float32)
    out[::4, :, :] *= (1.0 - scanline_alpha)
    rng = np.random.default_rng(frame_idx + 77)
    if frame_idx % 9 == 0:
        ty = int(rng.integers(0, max(1, rgb.shape[0] - 8)))
        out[ty : ty + 5, :, :] = np.clip(out[ty : ty + 5, :, :] + 45.0, 0, 255)
    return np.clip(out, 0, 255).astype(np.uint8)


def apply_halation_bloom(rgb: np.ndarray, threshold: int = 200, radius: int = 21, strength: float = 0.35) -> np.ndarray:
    """Warm highlight bloom / halation."""
    k = radius if radius % 2 == 1 else radius + 1
    bright = np.where(rgb > threshold, rgb, 0).astype(np.float32)
    glow = cv2.GaussianBlur(bright, (k, k), 0)
    return np.clip(rgb.astype(np.float32) + glow * strength, 0, 255).astype(np.uint8)


def apply_vignette(rgb: np.ndarray, strength: float = 0.45) -> np.ndarray:
    """Smooth radial lens vignette."""
    H, W = rgb.shape[:2]
    Y, X = np.ogrid[:H, :W]
    dist = ((X - W * 0.5) / (W * 0.5)) ** 2 + ((Y - H * 0.5) / (H * 0.5)) ** 2
    mask = np.clip(1.0 - dist * strength * 0.65, 0.25, 1.0).astype(np.float32)[:, :, None]
    return np.clip(rgb.astype(np.float32) * mask, 0, 255).astype(np.uint8)


def apply_duotone(rgb: np.ndarray, shadow=(11, 15, 23), highlight=(250, 204, 21)) -> np.ndarray:
    """Map luminance to two brand colors."""
    gray = (cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255.0)[:, :, None]
    s_arr = np.array(shadow, dtype=np.float32).reshape(1, 1, 3)
    h_arr = np.array(highlight, dtype=np.float32).reshape(1, 1, 3)
    return np.clip(s_arr * (1.0 - gray) + h_arr * gray, 0, 255).astype(np.uint8)


def blend_transition_frames(
    frame_a: np.ndarray,
    frame_b: np.ndarray,
    progress: float,
    style: str = "cross_dissolve",
    easing: str = "ease_in_out",
) -> np.ndarray:
    """Blend two RGB frames using a named professional transition style."""
    H, W = frame_a.shape[:2]
    p = clamp01(easing_value(easing, progress))
    a = frame_a.astype(np.float32)
    b = frame_b.astype(np.float32)

    if style == "dip_to_black":
        if p < 0.5:
            return np.clip(a * (1.0 - p * 2.0), 0, 255).astype(np.uint8)
        return np.clip(b * ((p - 0.5) * 2.0), 0, 255).astype(np.uint8)
    if style == "dip_to_white":
        if p < 0.5:
            t = p * 2.0
            return np.clip(a * (1.0 - t) + 255.0 * t, 0, 255).astype(np.uint8)
        t = (p - 0.5) * 2.0
        return np.clip(255.0 * (1.0 - t) + b * t, 0, 255).astype(np.uint8)
    if style == "linear_wipe":
        cut_x = int(W * p)
        out = frame_a.copy()
        out[:, :cut_x] = frame_b[:, :cut_x]
        return out
    if style == "circle_reveal":
        Y, X = np.ogrid[:H, :W]
        max_r = math.hypot(W * 0.5, H * 0.5)
        mask = ((X - W * 0.5) ** 2 + (Y - H * 0.5) ** 2) <= (max_r * p) ** 2
        out = frame_a.copy()
        out[mask] = frame_b[mask]
        return out
    if style == "rgb_split_transition":
        shift = int(math.sin(p * math.pi) * 18)
        mixed = np.clip(a * (1.0 - p) + b * p, 0, 255).astype(np.uint8)
        return apply_chromatic_aberration(mixed, shift)
    # Default: cross_dissolve
    return np.clip(a * (1.0 - p) + b * p, 0, 255).astype(np.uint8)
