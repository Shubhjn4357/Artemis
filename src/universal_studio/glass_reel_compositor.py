"""Compositor for 3D Glassmorphism Folder + Text-Behind-Person Reel & 24-Frame Storyboard."""

import json
import os
import urllib.request
from pathlib import Path
from typing import Dict, List, Tuple

import cv2
import mediapipe as mp
from mediapipe.tasks.python import BaseOptions, vision
import numpy as np
from PIL import Image, ImageDraw, ImageFont

UI_DIR = Path(r"d:\Video-genartor\workspace\raw\curated_assets\ui_renders")
SEG_MODEL_PATH = Path(r"d:\Video-genartor\workspace\models\selfie_segmenter.tflite")
OUT_W, OUT_H = 1080, 1920


def _get_segmenter() -> vision.ImageSegmenter:
    """Load MediaPipe Tasks ImageSegmenter (downloading selfie_segmenter.tflite once if needed)."""
    if not SEG_MODEL_PATH.exists():
        SEG_MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
        url = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite"
        urllib.request.urlretrieve(url, str(SEG_MODEL_PATH))
    opts = vision.ImageSegmenterOptions(
        base_options=BaseOptions(model_asset_path=str(SEG_MODEL_PATH)),
        output_category_mask=False,
        output_confidence_masks=True,
    )
    return vision.ImageSegmenter.create_from_options(opts)


def _ease_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 1.0 - (1.0 - t) ** 3


def _alpha_paste(bg: np.ndarray, fg_rgba: np.ndarray, cx: int, cy: int, scale: float = 1.0) -> np.ndarray:
    """Alpha-composite an RGBA overlay centered at (cx, cy) onto a BGR frame."""
    if fg_rgba is None:
        return bg
    h, w = fg_rgba.shape[:2]
    nw, nh = max(1, int(w * scale)), max(1, int(h * scale))
    resized = cv2.resize(fg_rgba, (nw, nh), interpolation=cv2.INTER_AREA)
    x1, y1 = cx - nw // 2, cy - nh // 2
    x2, y2 = x1 + nw, y1 + nh

    bx1, by1 = max(0, x1), max(0, y1)
    bx2, by2 = min(bg.shape[1], x2), min(bg.shape[0], y2)
    if bx1 >= bx2 or by1 >= by2:
        return bg

    fx1, fy1 = bx1 - x1, by1 - y1
    fx2, fy2 = fx1 + (bx2 - bx1), fy1 + (by2 - by1)
    roi = bg[by1:by2, bx1:bx2].astype(np.float32)
    ov = resized[fy1:fy2, fx1:fx2]
    alpha = (ov[:, :, 3:4].astype(np.float32)) / 255.0
    rgb = ov[:, :, :3].astype(np.float32)
    bg[by1:by2, bx1:bx2] = np.clip(rgb * alpha + roi * (1.0 - alpha), 0, 255).astype(np.uint8)
    return bg


def _load_ui_frame(mode: str, local_t: float, total: int = 16) -> np.ndarray:
    idx = max(0, min(total - 1, int(round(local_t * (total - 1)))))
    path = UI_DIR / f"{mode}_{idx:03d}.png"
    return cv2.imread(str(path), cv2.IMREAD_UNCHANGED)


def _draw_behind_text(frame_bgr: np.ndarray, mask: np.ndarray, title: str, subtitle: str,
                       accent_bgr: Tuple[int, int, int], progress: float) -> np.ndarray:
    """Sandwich large subject-tracked typography behind the speaker (max ~20% occluded)."""
    h, w = frame_bgr.shape[:2]
    bg_dark = (frame_bgr.astype(np.float32) * 0.78).astype(np.uint8)
    pil_img = Image.fromarray(cv2.cvtColor(bg_dark, cv2.COLOR_BGR2RGB)).convert("RGBA")
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    try:
        font_big = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 178)
        font_sub = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 48)
    except Exception:
        font_big = ImageFont.load_default()
        font_sub = ImageFont.load_default()

    # Track subject position from segmentation mask so only bottom ~15-20% tucks behind head
    ys, xs = np.where(mask > 0.5)
    head_top = int(np.percentile(ys, 2)) if len(ys) > 200 else 360
    subj_cx = int(np.mean(xs)) if len(xs) > 200 else w // 2
    track_dx = int((subj_cx - w // 2) * 0.25)

    p = _ease_out_cubic(progress)
    y_shift = int((1.0 - p) * 70)
    alpha = int(245 * min(1.0, p * 1.35))
    r, g, b = accent_bgr[2], accent_bgr[1], accent_bgr[0]

    bbox = draw.textbbox((0, 0), title, font=font_big)
    tw, th_txt = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = max(30, min(w - tw - 30, (w - tw) // 2 + track_dx))
    # Position text so bottom ~20% tucks cleanly behind top of head/hair for 3D depth reveal
    ty = max(155, head_top - int(th_txt * 0.56)) + y_shift
    draw.text((tx, ty), title, font=font_big, fill=(255, 255, 255, alpha))
    if subtitle:
        sb = draw.textbbox((0, 0), subtitle, font=font_sub)
        sw = sb[2] - sb[0]
        sx = max(30, min(w - sw - 30, (w - sw) // 2 + track_dx))
        draw.text((sx, max(70, ty - 60)), subtitle, font=font_sub, fill=(r, g, b, alpha))

    composed = Image.alpha_composite(pil_img, overlay).convert("RGB")
    bg_with_text = cv2.cvtColor(np.array(composed), cv2.COLOR_RGB2BGR)

    m3 = np.repeat(mask[:, :, None], 3, axis=2)
    return np.clip(frame_bgr.astype(np.float32) * m3 + bg_with_text.astype(np.float32) * (1.0 - m3), 0, 255).astype(np.uint8)


def _fit_human_frame(frame: np.ndarray, zoom: float = 1.04) -> np.ndarray:
    """Resize/crop to 1080x1920 with natural human perspective (never extreme close-up)."""
    h, w = frame.shape[:2]
    scale = max(OUT_W / w, OUT_H / h) * max(1.0, min(1.12, zoom))
    nw, nh = int(w * scale), int(h * scale)
    resized = cv2.resize(frame, (nw, nh), interpolation=cv2.INTER_AREA)
    x0 = max(0, (nw - OUT_W) // 2)
    y0 = max(0, int((nh - OUT_H) * 0.25))  # preserve generous headroom above face
    return resized[y0:y0 + OUT_H, x0:x0 + OUT_W]


def _make_studio_bg(t: float) -> np.ndarray:
    """Create a deep editorial gradient + subtle slowly rotating studio board grid."""
    y_grid = np.linspace(0.0, 1.0, OUT_H, dtype=np.float32)[:, None]
    x_grid = np.linspace(0.0, 1.0, OUT_W, dtype=np.float32)[None, :]
    # Smooth diagonal dark-studio gradient (BGR)
    b = 34.0 + 38.0 * y_grid + 18.0 * x_grid
    g = 18.0 + 18.0 * y_grid + 14.0 * (1.0 - x_grid)
    r = 16.0 + 22.0 * x_grid + 16.0 * (1.0 - y_grid)
    bg = np.stack([b, g, r], axis=-1)

    # Subtle rotating board lines
    angle = t * 0.12
    ca, sa = np.cos(angle), np.sin(angle)
    cx, cy = OUT_W * 0.5, OUT_H * 0.5
    gx = (x_grid * OUT_W - cx) * ca - (y_grid * OUT_H - cy) * sa
    gy = (x_grid * OUT_W - cx) * sa + (y_grid * OUT_H - cy) * ca
    line_mask = ((np.abs(gx % 120.0) < 1.3) | (np.abs(gy % 120.0) < 1.3)).astype(np.float32) * 0.06
    bg = bg + line_mask[:, :, None] * 255.0
    return np.clip(bg, 0, 255).astype(np.uint8)


def _draw_rounded_pip(canvas: np.ndarray, person_frame: np.ndarray, box: Tuple[int, int, int, int], radius: int = 36) -> np.ndarray:
    """Place a distortion-free (aspect-preserved) rounded-corner PiP onto the canvas."""
    x, y, bw, bh = box
    ph, pw = person_frame.shape[:2]
    scale = max(bw / pw, bh / ph)
    nw, nh = int(round(pw * scale)), int(round(ph * scale))
    scaled = cv2.resize(person_frame, (nw, nh), interpolation=cv2.INTER_AREA)
    sx = max(0, (nw - bw) // 2)
    sy = max(0, int((nh - bh) * 0.25))
    pip = scaled[sy:sy + bh, sx:sx + bw]

    pil_m = Image.fromarray(np.zeros((bh, bw), dtype=np.uint8))
    ImageDraw.Draw(pil_m).rounded_rectangle([0, 0, bw - 1, bh - 1], radius=radius, fill=255)
    m = (np.array(pil_m).astype(np.float32) / 255.0)[:, :, None]
    roi = canvas[y:y + bh, x:x + bw].astype(np.float32)
    canvas[y:y + bh, x:x + bw] = np.clip(pip.astype(np.float32) * m + roi * (1.0 - m), 0, 255).astype(np.uint8)
    return canvas


def compose_frame(raw_bgr: np.ndarray, t: float, seg_model, caption: str = "") -> Tuple[np.ndarray, str, str]:
    """Compose a single frame at time t with beat-matched 3D Glass Folder & Text-Behind-Person."""
    base = _fit_human_frame(raw_bgr, zoom=1.04 + 0.04 * np.sin(t * 0.8))
    rgb = cv2.cvtColor(base, cv2.COLOR_BGR2RGB)
    mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    seg_res = seg_model.segment(mp_img)
    conf = seg_res.confidence_masks[0].numpy_view()
    mask = cv2.GaussianBlur((conf > 0.45).astype(np.float32), (11, 11), 0)

    if t < 2.2:
        p = t / 2.2
        out = _draw_behind_text(base, mask, "SUPER TOOL", "INTRODUCING", (244, 114, 182), p)
        beat_name, effect_name = "Beat 1: Hook", "Text Behind Person"
    elif t < 5.6:
        p = (t - 2.2) / 3.4
        bg = _make_studio_bg(t)
        bg = _draw_rounded_pip(bg, base, (315, 1020, 450, 800))
        ui = _load_ui_frame("fanout", min(1.0, p * 1.25))
        out = _alpha_paste(bg, ui, 540, 520, scale=0.60)
        beat_name, effect_name = "Beat 2: Stack", "3D Glass Folder Fan-Out"
    elif t < 9.5:
        p = (t - 5.6) / 3.9
        ui = _load_ui_frame("pills", min(1.0, p * 1.2))
        out = _alpha_paste(base.copy(), ui, 540, 290, scale=0.50)
        beat_name, effect_name = "Beat 3: Screen Demo", "Floating Glass Pills"
    elif t < 13.7:
        p = (t - 9.5) / 4.2
        bg = _make_studio_bg(t)
        bg = _draw_rounded_pip(bg, base, (315, 1020, 450, 800))
        ui = _load_ui_frame("player", min(1.0, p * 1.2))
        out = _alpha_paste(bg, ui, 540, 520, scale=0.62)
        beat_name, effect_name = "Beat 4: Demo", "Active Player + Drawer"
    else:
        p = min(1.0, (t - 13.7) / 3.7)
        bg = _make_studio_bg(t)
        bg = _draw_rounded_pip(bg, base, (315, 340, 450, 800))
        cv2.putText(bg, "DIRECT LINK", (405, 200), cv2.FONT_HERSHEY_SIMPLEX, 1.15, (96, 165, 250), 3, cv2.LINE_AA)
        cv2.putText(bg, "AUTO DM", (335, 290), cv2.FONT_HERSHEY_SIMPLEX, 2.45, (255, 255, 255), 6, cv2.LINE_AA)
        ui = _load_ui_frame("pills", min(1.0, p * 1.3))
        out = _alpha_paste(bg, ui, 540, 1465, scale=0.62)
        beat_name, effect_name = "Beat 5: CTA", "Shrunk Frame + Glass Pills"

    return out, beat_name, effect_name


def build_24_frame_storyboard(video_path: str, transcript_path: str, out_board_path: str) -> List[Dict]:
    """Generate 24 evenly sampled preview frames and stitch a 6x4 approval contact sheet."""
    with open(transcript_path, "r", encoding="utf-8") as f:
        tr = json.load(f)
    words = tr.get("words", [])
    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 1)
    dur = total_frames / fps

    seg_model = _get_segmenter()
    tiles: List[np.ndarray] = []
    rows: List[Dict] = []
    tw, th = 270, 480

    for i in range(24):
        t = (i / 23.0) * max(0.1, dur - 0.15)
        cap.set(cv2.CAP_PROP_POS_FRAMES, min(total_frames - 1, int(t * fps)))
        ok, frame = cap.read()
        if not ok:
            continue
        spoken = " ".join(w["word"] for w in words if abs(w["start"] - t) < 0.75)[:32]
        comp, beat, effect = compose_frame(frame, t, seg_model, spoken)
        tile = cv2.resize(comp, (tw, th), interpolation=cv2.INTER_AREA)
        cv2.rectangle(tile, (0, 0), (tw, 46), (10, 14, 24), -1)
        cv2.putText(tile, f"F{i+1:02d} {t:.1f}s | {effect[:18]}", (8, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (147, 197, 253), 1, cv2.LINE_AA)
        tiles.append(tile)
        rows.append({"frame": i + 1, "time": round(t, 2), "beat": beat, "effect": effect, "caption": spoken})

    cap.release()
    seg_model.close()
    grid = np.vstack([np.hstack(tiles[r * 6:(r + 1) * 6]) for r in range(4)])
    cv2.imwrite(out_board_path, grid)
    return rows


def render_full_video(video_path: str, out_mp4_path: str) -> str:
    """Render the full 1080x1920 H.264 MP4 with original audio muxed via FFmpeg."""
    import subprocess
    os.makedirs(os.path.dirname(out_mp4_path), exist_ok=True)
    tmp_video = out_mp4_path + ".silent.mp4"

    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 1)
    writer = cv2.VideoWriter(tmp_video, cv2.VideoWriter_fourcc(*"mp4v"), fps, (OUT_W, OUT_H))
    seg_model = _get_segmenter()

    idx = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        t = idx / fps
        comp, _, _ = compose_frame(frame, t, seg_model, "")
        writer.write(comp)
        idx += 1

    cap.release()
    writer.release()
    seg_model.close()

    cmd = [
        "ffmpeg", "-y", "-i", tmp_video, "-i", video_path,
        "-map", "0:v:0", "-map", "1:a:0?",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-shortest", out_mp4_path,
    ]
    subprocess.run(cmd, check=True)
    if os.path.exists(tmp_video):
        os.remove(tmp_video)
    return out_mp4_path
