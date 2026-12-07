"""Split-screen NotebookLM-style editor: 90-deg CCW rotation, tool-only top, zoom outro & SFX."""

import math
import os
import subprocess
import wave
from typing import Tuple

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT_W, OUT_H = 1080, 1920


def _ease_out(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 1.0 - (1.0 - t) ** 3


def _draw_glow_cta(frame: np.ndarray, t: float) -> np.ndarray:
    """Render 'COMMENT \"AI\" OR \"YOUTUBE\" FOR PROCESS' with red glow on AI & YOUTUBE."""
    p = _ease_out((t - 24.5) / 0.6)
    pil = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).convert("RGBA")
    ov = Image.new("RGBA", (OUT_W, OUT_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(ov)
    try:
        f_lg = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 78)
        f_sm = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 44)
    except Exception:
        f_lg = ImageFont.load_default()
        f_sm = ImageFont.load_default()

    alpha = int(255 * p)
    y_base = 210 + int((1.0 - p) * 40)
    # Line 1: COMMENT "AI" OR "YOUTUBE"
    parts = [("COMMENT ", (255, 255, 255, alpha)), ('"AI"', (255, 59, 48, alpha)),
             (" OR ", (255, 255, 255, alpha)), ('"YOUTUBE"', (255, 59, 48, alpha))]
    total_w = sum(draw.textbbox((0, 0), txt, font=f_lg)[2] for txt, _ in parts)
    x = (OUT_W - total_w) // 2
    for txt, col in parts:
        draw.text((x, y_base), txt, font=f_lg, fill=col)
        x += draw.textbbox((0, 0), txt, font=f_lg)[2]

    sub = "FOR FULL PROCESS"
    sw = draw.textbbox((0, 0), sub, font=f_sm)[2]
    draw.text(((OUT_W - sw) // 2, y_base + 96), sub, font=f_sm, fill=(255, 255, 255, alpha))

    glow = ov.filter(ImageFilter.GaussianBlur(10))
    pil = Image.alpha_composite(pil, glow)
    pil = Image.alpha_composite(pil, ov).convert("RGB")
    return cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)


def compose_split_frame(ref_bgr: np.ndarray, usr_bgr: np.ndarray, t: float) -> np.ndarray:
    """Compose 1080x1920 frame: tool-only ref top, 90-deg CCW rotated user bottom, full zoom outro."""
    # Rotate user video 90 degrees left (counter-clockwise)
    usr_rot = cv2.rotate(usr_bgr, cv2.ROTATE_90_COUNTERCLOCKWISE)
    uh, uw = usr_rot.shape[:2]

    if t >= 24.5:
        # Smooth zoom-in outro without cutting face: fit full subject width over blurred backdrop
        zp = _ease_out((t - 24.5) / 0.8)
        bg = cv2.GaussianBlur(cv2.resize(usr_rot, (OUT_W, OUT_H)), (61, 61), 0)
        bg = (bg.astype(np.float32) * 0.35).astype(np.uint8)
        fit_w = int(OUT_W * (1.0 + 0.08 * zp))
        fit_h = int(uh * (fit_w / uw))
        fg = cv2.resize(usr_rot, (fit_w, fit_h), interpolation=cv2.INTER_AREA)
        # Center-crop horizontally only if > OUT_W
        fx0 = max(0, (fit_w - OUT_W) // 2)
        fg_c = fg[:, fx0:fx0 + OUT_W]
        y_off = (OUT_H - fit_h) // 2 + 80
        bg[y_off:y_off + fit_h, 0:fg_c.shape[1]] = fg_c
        return _draw_glow_cta(bg, t)

    # Top half: tool-only crop from ref (y: 0..450 of 720x1280) -> 1080x960
    top_crop = ref_bgr[0:450, 0:720]
    top_half = cv2.resize(top_crop, (OUT_W, 960), interpolation=cv2.INTER_AREA)

    # Bottom half: fit full 90-deg CCW rotated subject (zero face/hand cropping)
    bot_bg = cv2.GaussianBlur(cv2.resize(usr_rot, (OUT_W, 960)), (51, 51), 0)
    bot_bg = (bot_bg.astype(np.float32) * 0.30).astype(np.uint8)
    fit_h = int(uh * (OUT_W / uw))
    fg_bot = cv2.resize(usr_rot, (OUT_W, fit_h), interpolation=cv2.INTER_AREA)
    by0 = (960 - fit_h) // 2
    bot_bg[by0:by0 + fit_h, 0:OUT_W] = fg_bot

    out = np.vstack([top_half, bot_bg])
    cv2.line(out, (0, 960), (OUT_W, 960), (255, 140, 80), 3)
    return out


def build_storyboard_16(ref_path: str, usr_path: str, out_path: str) -> str:
    """Build 16-frame (4x4) storyboard for approval."""
    cap_r, cap_u = cv2.VideoCapture(ref_path), cv2.VideoCapture(usr_path)
    nr, nu = int(cap_r.get(cv2.CAP_PROP_FRAME_COUNT)), int(cap_u.get(cv2.CAP_PROP_FRAME_COUNT))
    fps = cap_r.get(cv2.CAP_PROP_FPS) or 30.0
    tiles = []
    for i in range(16):
        fr_i = min(nr - 1, int(i * (nr - 1) / 15))
        fu_i = min(nu - 1, int(i * (nu - 1) / 15))
        cap_r.set(cv2.CAP_PROP_POS_FRAMES, fr_i)
        cap_u.set(cv2.CAP_PROP_POS_FRAMES, fu_i)
        ok_r, fr = cap_r.read()
        ok_u, fu = cap_u.read()
        if not (ok_r and ok_u):
            continue
        comp = compose_split_frame(fr, fu, fr_i / fps)
        tile = cv2.resize(comp, (270, 480), interpolation=cv2.INTER_AREA)
        cv2.rectangle(tile, (0, 0), (270, 28), (15, 18, 28), -1)
        cv2.putText(tile, f"F{i+1:02d} {fr_i/fps:.1f}s", (8, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
        tiles.append(tile)
    cap_r.release()
    cap_u.release()
    grid = np.vstack([np.hstack(tiles[r * 4:(r + 1) * 4]) for r in range(4)])
    cv2.imwrite(out_path, grid)
    return out_path


def _synth_sfx_track(out_wav: str, duration: float = 28.9, sr: int = 24000) -> str:
    """Synthesize whoosh, click, and typing SFX track aligned to beat transitions."""
    n = int(duration * sr)
    buf = np.zeros(n, dtype=np.float32)
    rng = np.random.default_rng(42)

    def add_whoosh(t0: float, dur: float = 0.35, amp: float = 0.25):
        i0, m = int(t0 * sr), int(dur * sr)
        if i0 + m < n:
            env = np.sin(np.linspace(0, np.pi, m)) ** 2
            buf[i0:i0 + m] += rng.normal(0, 1, m).astype(np.float32) * env * amp

    def add_click(t0: float, amp: float = 0.35):
        i0, m = int(t0 * sr), int(0.04 * sr)
        if i0 + m < n:
            tt = np.linspace(0, 0.04, m)
            buf[i0:i0 + m] += np.sin(2 * np.pi * 1400 * tt) * np.exp(-tt * 90) * amp

    for tw in (0.1, 2.5, 9.2, 16.5, 24.5):
        add_whoosh(tw)
    for tc in (9.4, 11.3, 17.0, 20.8):
        add_click(tc)
    for k in range(12):
        add_click(11.0 + k * 0.12, amp=0.18)

    pcm = np.clip(buf * 32767.0, -32767, 32767).astype(np.int16)
    with wave.open(out_wav, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return out_wav


def render_split_video(ref_path: str, usr_path: str, out_mp4: str) -> str:
    """Render full 1080x1920 MP4 with 90-deg CCW user video, tool-only top, zoom outro & SFX."""
    os.makedirs(os.path.dirname(out_mp4), exist_ok=True)
    tmp_vid = out_mp4 + ".silent.mp4"
    sfx_wav = out_mp4 + ".sfx.wav"

    cap_r, cap_u = cv2.VideoCapture(ref_path), cv2.VideoCapture(usr_path)
    fps = cap_u.get(cv2.CAP_PROP_FPS) or 30.0
    nu = int(cap_u.get(cv2.CAP_PROP_FRAME_COUNT))
    nr = int(cap_r.get(cv2.CAP_PROP_FRAME_COUNT))
    writer = cv2.VideoWriter(tmp_vid, cv2.VideoWriter_fourcc(*"mp4v"), fps, (OUT_W, OUT_H))

    for idx in range(nu):
        ok_u, fu = cap_u.read()
        if not ok_u:
            break
        cap_r.set(cv2.CAP_PROP_POS_FRAMES, min(nr - 1, idx))
        ok_r, fr = cap_r.read()
        if not ok_r:
            fr = np.zeros((1280, 720, 3), dtype=np.uint8)
        writer.write(compose_split_frame(fr, fu, idx / fps))

    cap_r.release()
    cap_u.release()
    writer.release()

    _synth_sfx_track(sfx_wav, duration=nu / fps)
    subprocess.run([
        "ffmpeg", "-y", "-i", tmp_vid, "-i", usr_path, "-i", sfx_wav,
        "-filter_complex", "[1:a]volume=1.0[va];[2:a]volume=0.35[sa];[va][sa]amix=inputs=2:duration=first[aout]",
        "-map", "0:v:0", "-map", "[aout]",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-shortest", out_mp4,
    ], check=True)
    for p in (tmp_vid, sfx_wav):
        if os.path.exists(p):
            os.remove(p)
    return out_mp4
