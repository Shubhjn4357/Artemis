"""Character-Anchored 2D/3D Kinematic Scene Composer (Animated Film Shot Renderer)."""

from __future__ import annotations

import math
import subprocess
import wave
from pathlib import Path
from typing import Any, List, Optional

import numpy as np
from PIL import Image

from src.config import get_ffmpeg_paths
from src.video_engine.characters import paint_scene_keyframe
from src.video_engine.schemas import CharacterBible, StructuredShotPlan


def _slice_audio_envelope(wav_path: Optional[Path], start_sec: float, dur_sec: float, fps: int) -> List[float]:
    if not wav_path or not wav_path.exists():
        return []
    try:
        with wave.open(str(wav_path), "rb") as wf:
            sr = wf.getframerate() or 44100
            n_ch = wf.getnchannels() or 2
            if wf.getsampwidth() != 2:
                return []
            start_frame = int(max(0.0, start_sec) * sr)
            n_frames = int(max(0.2, dur_sec) * sr)
            wf.setpos(min(wf.getnframes(), start_frame))
            raw = wf.readframes(n_frames)
        if not raw:
            return []
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        if n_ch > 1:
            arr = arr.reshape(-1, n_ch).mean(axis=1)
        total_out = max(1, int(round(dur_sec * fps)))
        step = max(1, len(arr) // total_out)
        env: List[float] = []
        for i in range(total_out):
            seg = arr[i * step : (i + 1) * step]
            peak = float(np.max(np.abs(seg))) if seg.size else 0.0
            env.append(min(1.0, peak * 2.8))
        return env
    except Exception:
        return []


def _apply_camera_crop(base_img: Image.Image, target_w: int, target_h: int, progress: float, movement: str) -> Image.Image:
    """Applies smooth sub-pixel camera trajectory (dolly, tracking, pan, tilt, pull_back, orbit)."""
    bw, bh = base_img.size
    mv = (movement or "dolly_in").lower()
    if mv in ("dolly_in", "push_in", "rack_focus"):
        scale = 1.0 + 0.14 * progress
        dx, dy = 0.0, -0.02 * progress
    elif mv in ("dolly_out", "pull_back"):
        scale = 1.14 - 0.13 * progress
        dx, dy = 0.0, 0.01 * progress
    elif mv in ("tracking", "pan", "follow", "orbit"):
        scale = 1.10
        dx = -0.045 + 0.09 * progress
        dy = 0.01 * math.sin(progress * math.pi)
    elif mv in ("tilt", "crane"):
        scale = 1.12
        dx = 0.0
        dy = 0.04 - 0.08 * progress
    else:
        scale = 1.04 + 0.04 * progress
        dx, dy = 0.015 * math.sin(progress * math.pi), 0.0

    crop_w = max(64, int(bw / scale))
    crop_h = max(64, int(bh / scale))
    cx = bw * (0.5 + dx)
    cy = bh * (0.5 + dy)
    x0 = max(0, min(bw - crop_w, int(cx - crop_w / 2)))
    y0 = max(0, min(bh - crop_h, int(cy - crop_h / 2)))
    cropped = base_img.crop((x0, y0, x0 + crop_w, y0 + crop_h))
    if cropped.size != (target_w, target_h):
        return cropped.resize((target_w, target_h), Image.Resampling.BILINEAR)
    return cropped


def render_character_shot_mp4(
    shot: StructuredShotPlan,
    bible: CharacterBible,
    out_mp4: Path,
    width: int = 1280,
    height: int = 720,
    fps: int = 24,
    voice_wav: Optional[Path] = None,
    audio_start_sec: float = 0.0,
) -> Path:
    """
    Renders a smooth animated character shot MP4 synced to the speech envelope and camera plan
    by interpolating keyframes across discrete animation states and piping JPEG frames into H.264 FFmpeg.
    """
    ffmpeg_cmd, _ = get_ffmpeg_paths()
    dur = max(1.2, float(shot.duration_target or 4.0))
    total_frames = max(12, int(round(dur * fps)))
    env = _slice_audio_envelope(voice_wav, audio_start_sec, dur, fps)

    # Render an oversampled canvas (1.16x) so camera pans/dollies stay ultra sharp without edge clipping
    cam_w = int(round(width * 1.16))
    cam_h = int(round(height * 1.16))

    # Pre-render 4 action+mouth state bases across the shot progression to keep CPU runtime under ~1.5s/scene
    tmp_dir = out_mp4.parent / f"{out_mp4.stem}_kfs"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    kf_phases = [0.0, 0.33, 0.66, 1.0]
    kf_closed: List[Image.Image] = []
    kf_open: List[Image.Image] = []
    for k_i, ph in enumerate(kf_phases):
        p_c = paint_scene_keyframe(bible, shot, tmp_dir / f"c_{k_i}.png", width=cam_w, height=cam_h, progress_phase=ph, mouth_open=0.1)
        p_o = paint_scene_keyframe(bible, shot, tmp_dir / f"o_{k_i}.png", width=cam_w, height=cam_h, progress_phase=ph, mouth_open=0.85)
        kf_closed.append(Image.open(p_c).convert("RGB"))
        kf_open.append(Image.open(p_o).convert("RGB"))

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.Popen(
        [
            ffmpeg_cmd,
            "-y",
            "-f",
            "image2pipe",
            "-vcodec",
            "mjpeg",
            "-framerate",
            str(fps),
            "-i",
            "-",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-pix_fmt",
            "yuv420p",
            str(out_mp4),
        ],
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        for f_idx in range(total_frames):
            prog = f_idx / max(1, total_frames - 1)
            bucket = min(3, int(prog * 4))
            loud = env[f_idx] if f_idx < len(env) else (0.5 if (f_idx // 3) % 2 == 0 else 0.1)
            base = kf_open[bucket] if loud > 0.22 else kf_closed[bucket]
            frame_img = _apply_camera_crop(base, width, height, prog, shot.camera.movement)
            if proc.stdin:
                frame_img.save(proc.stdin, format="JPEG", quality=88)
        if proc.stdin:
            proc.stdin.close()
        proc.wait(timeout=90)
    finally:
        for img_obj in (*kf_closed, *kf_open):
            img_obj.close()
        import shutil
        shutil.rmtree(tmp_dir, ignore_errors=True)

    return out_mp4
