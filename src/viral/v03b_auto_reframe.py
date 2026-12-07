"""
Stage 03b: Smart Auto-Reframe Engine (16:9 -> 9:16 Vertical Video).
Supports dynamic face_track, split_two (podcast two-speaker vstack),
blur_pad (zoomed background), and split_gameplay (ScaleReach-style satisfying loop stack).
"""

from __future__ import annotations

import gc
import subprocess
from pathlib import Path
from typing import Optional, Tuple

import cv2

from src.auto_cut import get_video_dimensions
from src.config import FFMPEG_BIN, WORKSPACE_DIR
from src.viral.face_tracker import (
    BLAZE_MODEL_PATH, detect_face_centers_strided, ensure_face_model, smooth_gimbal_trajectory
)
from src.viral.gameplay_manager import get_gameplay_video
from utils.hw_accel import get_video_encoder_args, init_iris_xe_opencl, run_ffmpeg_with_qsv_fallback

init_iris_xe_opencl()


def get_exact_r_frame_rate(video_path: Path, default_fps: float = 30.0) -> str:
    """Queries exact stream r_frame_rate via ffprobe to prevent fractional drift."""
    from src.config import get_ffmpeg_paths
    _, ffprobe_bin = get_ffmpeg_paths()
    cmd = [ffprobe_bin, "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "default=noprint_wrappers=1:nokey=1", str(video_path)]
    try:
        rate_str = subprocess.run(cmd, capture_output=True, text=True, timeout=5).stdout.strip()
        if "/" in rate_str:
            num, den = rate_str.split("/")
            if int(den) > 0 and int(num) > 0:
                return rate_str
        elif float(rate_str) > 0:
            return f"{float(rate_str):.4f}".rstrip("0").rstrip(".")
    except Exception:
        pass
    return f"{default_fps:.2f}".rstrip("0").rstrip(".")


def reframe_face_track(
    video_path: Path,
    output_path: Path,
    src_w: int,
    src_h: int,
    fps: float
) -> Path:
    """
    Executes dynamic 9:16 crop smoothly tracking active speaker face.
    Maintains exact audio-video presentation timestamps (PTS) to prevent pipe drift.
    """
    # Use CAP_FFMPEG backend for reliable, non-dropping frame decoding
    cap = cv2.VideoCapture(str(video_path), cv2.CAP_FFMPEG)
    if not cap.isOpened():
        cap = cv2.VideoCapture(str(video_path))
    real_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    real_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    if real_w > 0 and real_h > 0:
        src_w, src_h = real_w, real_h

    crop_w = int(round(src_h * (9.0 / 16.0)))
    crop_w = crop_w - (crop_w % 2)
    crop_w = max(2, min(src_w, crop_w))

    stride = 3
    print("[AutoReframe] Scanning face coordinates with 480p proxy (stride=3)...")
    sampled_centers, scene_cuts, _ = detect_face_centers_strided(cap, src_w, src_h, stride=stride)
    cap.release()

    smoothed_sampled = smooth_gimbal_trajectory(sampled_centers, scene_cuts, src_w, alpha=0.12)
    cap = cv2.VideoCapture(str(video_path), cv2.CAP_FFMPEG)
    if not cap.isOpened():
        cap = cv2.VideoCapture(str(video_path))
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    enc_args = get_video_encoder_args()
    exact_fps = get_exact_r_frame_rate(video_path, default_fps=fps)
    ffmpeg_cmd = [
        str(FFMPEG_BIN), "-y", "-f", "rawvideo", "-pix_fmt", "bgr24",
        "-s", f"{crop_w}x{src_h}", "-r", exact_fps, "-i", "-", "-i", str(video_path),
        "-map", "0:v:0", "-map", "1:a?",
        "-vf", "setpts=PTS-STARTPTS,scale=1080:1920:flags=lanczos",
        *enc_args, "-movflags", "+faststart",
        "-af", "asetpts=PTS-STARTPTS,aresample=async=1000:first_pts=0",
        "-c:a", "aac", "-b:a", "192k", "-shortest", str(output_path)
    ]

    pipe = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE)
    print(f"[AutoReframe] Streaming 9:16 crop to FFmpeg ({total_frames} frames, {enc_args[1]}, rate={exact_fps})...")

    frame_idx = 0
    try:
        while True:
            ret, frame = cap.read()
            if not ret or frame is None:
                break

            sample_idx = frame_idx // stride
            sub_t = (frame_idx % stride) / float(stride)

            if sample_idx >= len(smoothed_sampled) - 1:
                cx = smoothed_sampled[-1] if smoothed_sampled else src_w / 2.0
            else:
                c1 = smoothed_sampled[sample_idx]
                c2 = smoothed_sampled[sample_idx + 1]
                cx = (1.0 - sub_t) * c1 + sub_t * c2

            x1 = int(round(cx - (crop_w / 2.0)))
            x1 = max(0, min(src_w - crop_w, x1))
            x1 = x1 - (x1 % 2)

            cropped = frame[:, x1 : x1 + crop_w]
            if cropped.shape[0] != src_h or cropped.shape[1] != crop_w:
                cropped = cv2.resize(cropped, (crop_w, src_h))
            pipe.stdin.write(cropped.tobytes())
            frame_idx += 1
    except (BrokenPipeError, IOError):
        pass
    finally:
        try:
            pipe.stdin.close()
        except Exception:
            pass
        pipe.wait()
        cap.release()
        gc.collect()

    # Guard against 0-byte or corrupted stream output (prevents "moov atom not found")
    if not output_path.exists() or output_path.stat().st_size < 1024 or (pipe.returncode and pipe.returncode != 0):
        print("[AutoReframe] Warning: Face-track streaming failed or was truncated. Falling back to blur_pad...")
        try:
            output_path.unlink(missing_ok=True)
        except Exception:
            pass
        return reframe_blur_pad(video_path, output_path)

    return output_path


def reframe_blur_pad(video_path: Path, output_path: Path) -> Path:
    """Keeps full 16:9 video centered over zoomed Gaussian-blurred background."""
    print("[AutoReframe] Applying high-performance 9:16 blur-pad framing...")
    vf = (
        "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,"
        "crop=1080:1920,boxblur=25:5[bg];"
        "[0:v]scale=1080:-2[fg];"
        "[bg][fg]overlay=(W-w)/2:(H-h)/2[v_out]"
    )

    def build_cmd(enc_args: list[str]) -> list[str]:
        return [
            str(FFMPEG_BIN), "-y",
            "-i", str(video_path),
            "-filter_complex", vf,
            "-map", "[v_out]",
            "-map", "0:a?",
            *enc_args,
            "-movflags", "+faststart",
            "-c:a", "copy",
            str(output_path)
        ]

    run_ffmpeg_with_qsv_fallback(build_cmd, desc="reframe blur pad")
    return output_path


def reframe_split_two(video_path: Path, output_path: Path, src_w: int, src_h: int) -> Path:
    """Stacks two speakers in vertical 9:16 layout with intelligent dual-screen shift."""
    print("[AutoReframe] Applying split-screen podcast layout (dual stacked 1080x960)...")
    crop_w = int(round(src_h * (1080.0 / 960.0)))
    crop_w = crop_w - (crop_w % 2)
    left_x = max(0, int(src_w * 0.25 - crop_w / 2))
    right_x = min(src_w - crop_w, int(src_w * 0.75 - crop_w / 2))
    try:
        cap = cv2.VideoCapture(str(video_path))
        _, _, two_faces = detect_face_centers_strided(cap, src_w, src_h, stride=5)
        cap.release()
        lf = [p[0] for p in two_faces if p[0] is not None]
        rf = [p[1] for p in two_faces if p[1] is not None]
        if lf and rf:
            import numpy as np
            left_x = max(0, min(src_w - crop_w, int(float(np.median(lf)) - crop_w / 2)))
            right_x = max(0, min(src_w - crop_w, int(float(np.median(rf)) - crop_w / 2)))
            print(f"[AutoReframe] Intelligent dual screen shift: L={left_x}, R={right_x}")
    except Exception:
        pass

    vf = (
        f"[0:v]crop={crop_w}:{src_h}:{left_x}:0,scale=1080:960:flags=lanczos[top];"
        f"[0:v]crop={crop_w}:{src_h}:{right_x}:0,scale=1080:960:flags=lanczos[bottom];"
        f"[top][bottom]vstack=inputs=2,drawbox=y=958:color=black@0.9:width=1080:height=4:t=fill[v_out]"
    )

    def build_cmd(enc_args: list[str]) -> list[str]:
        return [
            str(FFMPEG_BIN), "-y",
            "-i", str(video_path),
            "-filter_complex", vf,
            "-map", "[v_out]",
            "-map", "0:a?",
            *enc_args,
            "-movflags", "+faststart",
            "-c:a", "copy",
            str(output_path)
        ]

    run_ffmpeg_with_qsv_fallback(build_cmd, desc="reframe split two")
    return output_path


def reframe_split_gameplay(
    video_path: Path,
    output_path: Path,
    src_w: int,
    src_h: int,
    gameplay_theme: str = "minecraft"
) -> Path:
    """Stacks video speaker on top with satisfying gameplay loop on bottom."""
    print(f"[AutoReframe] Applying gameplay split-screen ({gameplay_theme} bottom 1080x960)...")
    gameplay_vid = get_gameplay_video(gameplay_theme)
    crop_w = int(round(src_h * (1080.0 / 960.0)))
    crop_w = crop_w - (crop_w % 2)
    crop_x = max(0, int((src_w - crop_w) / 2))

    vf = (
        f"[0:v]crop={crop_w}:{src_h}:{crop_x}:0,scale=1080:960:flags=lanczos[top];"
        f"[1:v]scale=1080:960:force_original_aspect_ratio=increase,crop=1080:960[bottom];"
        f"[top][bottom]vstack=inputs=2,drawbox=y=958:color=black@0.9:width=1080:height=4:t=fill[v_out]"
    )

    def build_cmd(enc_args: list[str]) -> list[str]:
        return [
            str(FFMPEG_BIN), "-y",
            "-i", str(video_path),
            "-stream_loop", "-1",
            "-i", str(gameplay_vid),
            "-filter_complex", vf,
            "-map", "[v_out]",
            "-map", "0:a?",
            *enc_args,
            "-movflags", "+faststart",
            "-c:a", "copy",
            "-shortest",
            str(output_path)
        ]

    run_ffmpeg_with_qsv_fallback(build_cmd, desc=f"reframe gameplay {gameplay_theme}")
    return output_path


def execute_auto_reframe(
    video_path: Path,
    aspect: str = "auto",
    reframe_mode: str = "face_track",
    output_path: Optional[Path] = None,
    gameplay_theme: str = "minecraft"
) -> Tuple[Path, bool]:
    """Reframes landscape video to 9:16 vertical orientation."""
    src_w, src_h = get_video_dimensions(video_path)
    is_vertical = (src_h > src_w)

    if aspect == "16:9" or (aspect == "auto" and is_vertical):
        print(f"[AutoReframe] Aspect '{aspect}' already satisfied ({src_w}x{src_h}). Bypassing.")
        return video_path, False

    if output_path is None:
        output_path = WORKSPACE_DIR / "reframed_9_16.mp4"

    print(f"\n[AutoReframe] Reframing {src_w}x{src_h} -> 1080x1920 (mode: {reframe_mode})...")

    cap = cv2.VideoCapture(str(video_path))
    real_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    real_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    if real_w > 0 and real_h > 0:
        src_w, src_h = real_w, real_h
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    cap.release()

    if reframe_mode == "blur_pad":
        res_video = reframe_blur_pad(video_path, output_path)
    elif reframe_mode == "split_two":
        res_video = reframe_split_two(video_path, output_path, src_w, src_h)
    elif reframe_mode == "split_gameplay":
        res_video = reframe_split_gameplay(video_path, output_path, src_w, src_h, gameplay_theme)
    else:  # face_track or fallback
        res_video = reframe_face_track(video_path, output_path, src_w, src_h, fps)

    print(f"[AutoReframe] Successfully generated 9:16 master: {res_video.name}")
    return res_video, True
