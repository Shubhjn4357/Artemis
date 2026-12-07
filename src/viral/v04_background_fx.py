"""
Stage 4: Scene-Aware Background Blur, Lighting & Environment.
Uses MediaPipe SelfieSegmentation with temporal EMA edge-smoothing.
Supports:
- keep: Original background bypass
- bokeh: Optical Gaussian depth blur (sigma=18) + silhouette rim glow + soft vignette
- cyber_studio / scene_dynamic: Dynamic topic-reactive ambient studio backdrop
Enforces frame-by-frame memory safety for 8GB RAM profile.
"""

import gc
import subprocess
import cv2
import numpy as np
from pathlib import Path
import mediapipe as mp
from src.config import FFMPEG_BIN, WORKSPACE_DIR
from utils.hw_accel import get_video_encoder_args, run_ffmpeg_with_qsv_fallback
from utils.resource_guard import ResourceGuard


def create_vignette_mask(height: int, width: int) -> np.ndarray:
    """Creates a smooth radial vignette darkening towards the corners."""
    kernel_x = cv2.getGaussianKernel(width, width * 0.45)
    kernel_y = cv2.getGaussianKernel(height, height * 0.45)
    kernel = kernel_y * kernel_x.T
    mask = kernel / kernel.max()
    return np.clip(mask * 1.15, 0.45, 1.0)


def create_cyber_backdrop(height: int, width: int, frame_idx: int, tint: str = "blue") -> np.ndarray:
    """Generates an animated studio backdrop gradient."""
    # Base gradients
    y_coords, x_coords = np.mgrid[0:height, 0:width]
    nx = x_coords / width
    ny = y_coords / height

    # Color definitions (BGR)
    if tint == "amber":
        c1 = np.array([20, 70, 160], dtype=np.float32)   # Warm amber/gold
        c2 = np.array([10, 20, 50], dtype=np.float32)
    elif tint == "red":
        c1 = np.array([30, 20, 160], dtype=np.float32)   # Deep warning red
        c2 = np.array([10, 10, 40], dtype=np.float32)
    else:  # blue/tech
        c1 = np.array([180, 80, 20], dtype=np.float32)   # Electric cyan/blue
        c2 = np.array([40, 15, 10], dtype=np.float32)

    t_shift = (np.sin(frame_idx * 0.05) + 1.0) * 0.5
    weight = (nx * 0.6 + ny * 0.4 + t_shift * 0.15)[:, :, np.newaxis]
    weight = np.clip(weight, 0.0, 1.0)

    bg = (1.0 - weight) * c1 + weight * c2
    return np.clip(bg, 0, 255).astype(np.uint8)


@ResourceGuard.guard_stage("04_background_fx")
def apply_background_fx(
    video_path: Path,
    bg_mode: str = "bokeh",
    output_path: Path = None,
    tint: str = "blue"
) -> Path:
    """
    Applies real-time neural matting and background effects.
    
    Args:
        video_path: Mastered video file.
        bg_mode: 'keep', 'bokeh', 'cyber_studio', or 'scene_dynamic'.
        output_path: Path to write processed video.
        tint: Background color mood ('blue', 'amber', 'red').
        
    Returns:
        Path: Output video with applied background FX.
    """
    if bg_mode == "keep":
        print("[Stage 4 - Background FX] Mode 'keep' selected. Bypassing neural matting.")
        return video_path

    if output_path is None:
        output_path = WORKSPACE_DIR / f"bg_{bg_mode}.mp4"

    print(f"[Stage 4 - Background FX] Running MediaPipe SelfieSegmentation ({bg_mode})...")

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Could not open video file: {video_path}")

    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    # Initialize MediaPipe Selfie Segmentation
    mp_selfie = mp.solutions.selfie_segmentation
    segmenter = mp_selfie.SelfieSegmentation(model_selection=1)

    enc_args = get_video_encoder_args()
    exact_fps = f"{fps:.2f}".rstrip("0").rstrip(".")

    # Direct rawvideo pipe to FFmpeg eliminates OpenCV MJPEG compression artifacts and distortion
    ffmpeg_cmd = [
        str(FFMPEG_BIN), "-y",
        "-f", "rawvideo",
        "-pix_fmt", "bgr24",
        "-s", f"{width}x{height}",
        "-r", exact_fps,
        "-i", "-",
        "-i", str(video_path),
        "-map", "0:v:0",
        "-map", "1:a?",
        "-vf", "setpts=PTS-STARTPTS",
        *enc_args,
        "-af", "asetpts=PTS-STARTPTS,aresample=async=1000:first_pts=0",
        "-c:a", "aac",
        "-b:a", "192k",
        "-shortest",
        str(output_path)
    ]

    pipe = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE)
    print(f"[Stage 4 - Background FX] Streaming uncompressed composite to FFmpeg ({width}x{height}, {enc_args[1]})...")

    vignette = create_vignette_mask(height, width)
    prev_mask = None
    ema_alpha = 0.85  # Temporal smoothing to prevent edge flicker

    frame_count = 0
    try:
        while True:
            ret, frame = cap.read()
            if not ret or frame is None:
                break

            # Convert to RGB for MediaPipe
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            results = segmenter.process(rgb)
            raw_mask = results.segmentation_mask

            # Temporal EMA smoothing
            if prev_mask is None:
                smooth_mask = raw_mask
            else:
                smooth_mask = ema_alpha * prev_mask + (1.0 - ema_alpha) * raw_mask
            prev_mask = smooth_mask

            # Threshold and feather edge
            binary_mask = np.clip(smooth_mask, 0.0, 1.0)
            feathered_mask = cv2.GaussianBlur(binary_mask, (15, 15), 0)
            fg_mask_3d = feathered_mask[:, :, np.newaxis]

            if bg_mode == "bokeh":
                # True optical Gaussian blur (sigma=18)
                blurred_bg = cv2.GaussianBlur(frame, (37, 37), 18)
                # Apply soft vignette to background
                blurred_bg = (blurred_bg * vignette[:, :, np.newaxis]).astype(np.uint8)

                # Subtle rim-light glow around speaker silhouette
                rim_edge = cv2.Canny((feathered_mask * 255).astype(np.uint8), 50, 150)
                rim_glow = cv2.GaussianBlur(rim_edge, (19, 19), 0)[:, :, np.newaxis] / 255.0
                rim_color = np.array([255, 220, 180], dtype=np.float32)  # Warm highlight

                # Composite foreground + background + rim glow
                composite = (
                    frame * fg_mask_3d +
                    blurred_bg * (1.0 - fg_mask_3d) +
                    rim_glow * rim_color * 0.35
                )
                composite = np.clip(composite, 0, 255).astype(np.uint8)

            elif bg_mode in ["cyber_studio", "scene_dynamic"]:
                backdrop = create_cyber_backdrop(height, width, frame_count, tint=tint)
                composite = (
                    frame * fg_mask_3d +
                    backdrop * (1.0 - fg_mask_3d)
                ).astype(np.uint8)

            else:
                composite = frame

            pipe.stdin.write(composite.tobytes())
            frame_count += 1
    except (BrokenPipeError, IOError):
        pass
    finally:
        cap.release()
        try:
            pipe.stdin.close()
        except Exception:
            pass
        pipe.wait()
        segmenter.close()
        del segmenter, prev_mask
        gc.collect()

    print(f"[Stage 4 - Background FX] Complete: {output_path.name}")
    return output_path
