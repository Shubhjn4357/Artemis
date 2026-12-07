"""
Pro Reel Compositor (v9 - 9-Beat Dynamic Choreography Synced to Real Camera Cuts):
- Beat 1 (0.00-2.10s): Speaker Hook -> rembg Background Text Reveal ('FREE LOCAL / AI VIDEO')
- Beat 2 (2.10-4.80s): Laptop Demo -> Full-Frame 9:16 Rounded Shrink + Animated Motion Graph
- Beat 3 (4.80-7.80s): 2-Frame Up/Down -> Popup Component Drawing Cards + Live Video Below
- Beat 4 (7.80-11.20s): 2-Frame Up/Down -> Swiss Grid Kinetic Callout + Zoomed Live Video
- Beat 5 (11.20-14.92s): 2-Frame Up/Down -> Dark Tech Keynote '8GB VRAM' + Live Video
- Beat 6 (14.92-16.82s): Speaker Cut-In -> rembg Background Text Reveal #2 ('NO API / FEES')
- Beat 7 (16.82-19.20s): 2-Frame Up/Down -> Terminal Lock-On Toggle + Live Video
- Beat 8 (19.20-21.46s): 2-Frame Up/Down -> Data Story Cost Comparison + Live Video
- Beat 9 (21.46-25.70s): Speaker Outro -> Rounded Live Speaker + Popup CTA Card
All rendered at strict 30fps CFR with -14 LUFS vocal mastering.
"""

from __future__ import annotations

import base64
import math
import subprocess
from pathlib import Path
from typing import List

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
from rembg import new_session, remove

from src.config import FFMPEG_BIN, OUTPUT_DIR
from src.universal_studio.effects_engine import easing_value

PRO_FX_HTML = (
    Path(__file__).resolve().parents[1]
    / "animation_studio"
    / "hybrid_renderer"
    / "pro_reel_fx.html"
)


def _spring(t: float) -> float:
    return easing_value("spring", t)


def _ease_out(t: float) -> float:
    return easing_value("ease_out", t)


def _refine_subject_matte(fg_rgba: Image.Image) -> Image.Image:
    """
    Use morphological closing + external contour hole-filling + 1px edge erode + soft feather
    so background text NEVER bleeds or leaves a dark halo around hair, face, or clothes.
    """
    arr = np.array(fg_rgba, dtype=np.uint8)
    alpha = arr[:, :, 3]
    binary = (alpha > 95).astype(np.uint8) * 255
    binary = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    filled = np.zeros_like(binary)
    if contours:
        cv2.drawContours(filled, contours, -1, 255, thickness=cv2.FILLED)
    # Trim 1px outer halo before soft feather
    filled = cv2.erode(filled, np.ones((3, 3), np.uint8), iterations=1)
    arr[:, :, 3] = cv2.GaussianBlur(filled, (5, 5), 0)
    return Image.fromarray(arr, mode="RGBA")


def _draw_bg_text_reveal(
    w: int,
    h: int,
    top_word: str,
    bot_word: str,
    t: float,
    subject_cx: float = 0.5,
    subject_cy: float = 0.4,
) -> Image.Image:
    """Subject-relative 2.5D parallax + breathing scale reveal behind speaker."""
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px_shift = int(-(subject_cx - 0.5) * 110)
    py_shift = int(-(subject_cy - 0.4) * 65)
    breathe = 1.0 + 0.035 * math.sin(t * 2.6)
    try:
        f_big = ImageFont.truetype("C:/Windows/Fonts/impact.ttf", int(185 * breathe))
    except Exception:
        f_big = ImageFont.load_default()

    for word, base_y, col, delay in (
        (top_word, 285, (255, 255, 255, 250), 0.0),
        (bot_word, 465, (250, 204, 21, 250), 0.12),
    ):
        p = _spring((t - delay) / 0.45)
        if p <= 0.01:
            continue
        y_pos = int(base_y + py_shift + (1.0 - p) * 55)
        x_pos = int(w // 2 + px_shift)
        alpha_scale = min(1.0, p * 1.4)
        fill = (col[0], col[1], col[2], int(col[3] * alpha_scale))
        tmp = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        ImageDraw.Draw(tmp).text((x_pos, y_pos), word, font=f_big, fill=fill, anchor="mm")
        layer = Image.alpha_composite(layer, tmp)
    return layer


def _draw_brand_caption(rgb: np.ndarray, text: str, highlight: str, y_pos: int = 1520) -> np.ndarray:
    """Draw Brand-Sheet social caption (1-3 words, #FFFFFF + #FACC15 highlight, thick #000 stroke)."""
    if not text:
        return rgb
    pil = Image.fromarray(rgb).convert("RGBA")
    d = ImageDraw.Draw(pil)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/impact.ttf", 64)
    except Exception:
        font = ImageFont.load_default()
    words = text.split()
    widths = [d.textlength(w + " ", font=font) for w in words]
    total_w = sum(widths)
    x = 540.0 - total_w / 2.0
    for w, ww in zip(words, widths):
        is_hi = w.strip(".,!?").lower() == highlight.strip(".,!?").lower()
        col = (250, 204, 21, 255) if is_hi else (255, 255, 255, 255)
        d.text((x, y_pos), w, font=font, fill=col, stroke_width=8, stroke_fill=(0, 0, 0, 255), anchor="lm")
        x += ww
    return np.array(pil.convert("RGB"))


def _paste_rounded_card(
    bg_rgb: np.ndarray,
    fg_rgb: np.ndarray,
    x: int,
    y: int,
    w: int,
    h: int,
    radius: int = 34,
    border_rgba=(255, 255, 255, 55),
) -> np.ndarray:
    bg_pil = Image.fromarray(bg_rgb).convert("RGBA")
    fg_resized = cv2.resize(fg_rgb, (w, h), interpolation=cv2.INTER_AREA)
    fg_pil = Image.fromarray(fg_resized).convert("RGBA")
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w, h], radius=radius, fill=255)
    bg_pil.paste(fg_pil, (x, y), mask)
    if border_rgba:
        ImageDraw.Draw(bg_pil).rounded_rectangle([x, y, x + w, y + h], radius=radius, outline=border_rgba, width=3)
    return np.array(bg_pil.convert("RGB"))


def _composite_full_916_shrink(bg_rgb: np.ndarray, fg_rgb: np.ndarray, t: float) -> np.ndarray:
    """Smoothly shrink full 9:16 frame (1080x1920 -> 518x920) with rounded corners."""
    p = _spring(t / 0.7)
    w = int(1080 - (1080 - 518) * p)
    h = int(1920 - (1920 - 920) * p)
    return _paste_rounded_card(bg_rgb, fg_rgb, (1080 - w) // 2, int(100 * p), w, h, radius=int(36 * p))


def _draw_outro_frame(fg_rgb: np.ndarray, t: float) -> np.ndarray:
    bg = np.full((1920, 1080, 3), (11, 15, 23), dtype=np.uint8)
    out = _paste_rounded_card(bg, fg_rgb[120:1320, :], 90, 90, 900, 1040, radius=34)
    pil = Image.fromarray(out).convert("RGBA")
    d = ImageDraw.Draw(pil)
    p = _spring(t / 0.65)
    cy = int(1470 + (1.0 - p) * 60)
    d.rounded_rectangle([90, cy - 260, 990, cy + 260], radius=34, fill=(17, 24, 39, 255), outline=(56, 189, 248, 220), width=4)
    try:
        f_tag = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 30)
        f_title = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 64)
        f_sub = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 36)
    except Exception:
        f_tag = f_title = f_sub = ImageFont.load_default()
    d.text((540, cy - 135), "OPEN SOURCE • APACHE-2.0", font=f_tag, fill=(56, 189, 248, 255), anchor="mm")
    d.text((540, cy - 35), "FreeVideo Local AI", font=f_title, fill=(255, 255, 255, 255), anchor="mm")
    d.text((540, cy + 65), "Comment 'LINK' for GitHub Repo", font=f_sub, fill=(250, 204, 21, 255), anchor="mm")
    d.rounded_rectangle([320, cy + 125, 760, cy + 195], radius=18, fill=(250, 204, 21, 255))
    d.text((540, cy + 160), "RUNS ON 8GB VRAM", font=f_tag, fill=(15, 23, 42, 255), anchor="mm")
    return np.array(pil.convert("RGB"))


def _render_canvas_shot(page, scene_name: str, n_frames: int, fps: int) -> List[np.ndarray]:
    out: List[np.ndarray] = []
    dur = n_frames / float(fps)
    for idx in range(n_frames):
        durl = page.evaluate("([n, t, d]) => window.renderProMotionFrame(n, t, d)", [scene_name, idx / float(fps), dur])
        raw = base64.b64decode(durl.split(",", 1)[1])
        arr = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
        out.append(cv2.cvtColor(arr, cv2.COLOR_BGR2RGB))
    return out


def render_pro_edited_reel(raw_mp4: Path, out_mp4: Path) -> Path:
    W, H, FPS = 1080, 1920, 30
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    wav_master = out_mp4.with_suffix(".master.wav")

    subprocess.run(
        [
            str(FFMPEG_BIN), "-y", "-i", str(raw_mp4), "-vn",
            "-af", "highpass=f=80,equalizer=f=3200:t=q:w=1.5:g=3.0,acompressor=threshold=-18dB:ratio=3:attack=5:release=60,loudnorm=I=-14:TP=-1.5:LRA=11",
            "-ar", "48000", "-ac", "2", str(wav_master),
        ],
        capture_output=True, check=True,
    )

    # Exact frame boundaries aligned to detected camera cuts (63, 447, 504, 643)
    b1, b2, b3, b4, b5, b6, b7, b8 = 63, 144, 234, 336, 447, 504, 576, 643

    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        pg = b.new_page(viewport={"width": W, "height": H})
        pg.goto(PRO_FX_HTML.resolve().as_uri())
        pg.evaluate("async () => { await document.fonts.ready; }")
        s2_bg = _render_canvas_shot(pg, "motion_graph_bg", b2 - b1, FPS)
        s3_bg = _render_canvas_shot(pg, "popup_draw_top", b3 - b2, FPS)
        s4_bg = _render_canvas_shot(pg, "swiss_callout_top", b4 - b3, FPS)
        s5_bg = _render_canvas_shot(pg, "keynote_metric_top", b5 - b4, FPS)
        s7_bg = _render_canvas_shot(pg, "terminal_toggle_top", b7 - b6, FPS)
        s8_bg = _render_canvas_shot(pg, "data_bars_top", b8 - b7, FPS)
        b.close()

    seg_session = new_session("u2net")
    cap = cv2.VideoCapture(str(raw_mp4))
    proc = subprocess.Popen(
        [
            str(FFMPEG_BIN), "-y",
            "-f", "rawvideo", "-vcodec", "rawvideo", "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-r", str(FPS), "-i", "-",
            "-i", str(wav_master),
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS),
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", str(out_mp4),
        ],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    idx = 0
    try:
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            if bgr.shape[1] != W or bgr.shape[0] != H:
                bgr = cv2.resize(bgr, (W, H), interpolation=cv2.INTER_LANCZOS4)
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)

            if idx < b1:
                pil_rgb = Image.fromarray(rgb)
                fg_rgba = _refine_subject_matte(remove(pil_rgb, session=seg_session).convert("RGBA"))
                bg_dim = Image.eval(pil_rgb, lambda v: int(v * 0.78)).convert("RGBA")
                behind = _draw_bg_text_reveal(W, H, "FREE LOCAL", "AI VIDEO", idx / float(FPS))
                out_rgb = np.array(Image.alpha_composite(Image.alpha_composite(bg_dim, behind), fg_rgba).convert("RGB"))
            elif idx < b2:
                si = idx - b1
                out_rgb = _composite_full_916_shrink(s2_bg[min(si, len(s2_bg) - 1)], rgb, si / float(FPS))
            elif idx < b3:
                si = idx - b2
                out_rgb = _paste_rounded_card(s3_bg[min(si, len(s3_bg) - 1)], rgb[220:1520, :], 60, 950, 960, 880, radius=34)
            elif idx < b4:
                si = idx - b3
                out_rgb = _paste_rounded_card(s4_bg[min(si, len(s4_bg) - 1)], rgb[260:1480, :], 60, 950, 960, 880, radius=34)
            elif idx < b5:
                si = idx - b4
                out_rgb = _paste_rounded_card(s5_bg[min(si, len(s5_bg) - 1)], rgb[220:1520, :], 60, 950, 960, 880, radius=34)
            elif idx < b6:
                si = idx - b5
                pil_rgb = Image.fromarray(rgb)
                fg_rgba = _refine_subject_matte(remove(pil_rgb, session=seg_session).convert("RGBA"))
                bg_dim = Image.eval(pil_rgb, lambda v: int(v * 0.78)).convert("RGBA")
                behind = _draw_bg_text_reveal(W, H, "NO API", "FEES", si / float(FPS))
                out_rgb = np.array(Image.alpha_composite(Image.alpha_composite(bg_dim, behind), fg_rgba).convert("RGB"))
            elif idx < b7:
                si = idx - b6
                out_rgb = _paste_rounded_card(s7_bg[min(si, len(s7_bg) - 1)], rgb[220:1520, :], 60, 950, 960, 880, radius=34)
            elif idx < b8:
                si = idx - b7
                out_rgb = _paste_rounded_card(s8_bg[min(si, len(s8_bg) - 1)], rgb[220:1520, :], 60, 950, 960, 880, radius=34)
            else:
                out_rgb = _draw_outro_frame(rgb, (idx - b8) / float(FPS))

            proc.stdin.write(out_rgb.tobytes())
            idx += 1
    finally:
        cap.release()
        if proc.stdin:
            proc.stdin.close()
        proc.wait()
        wav_master.unlink(missing_ok=True)
    return out_mp4


if __name__ == "__main__":
    raw = Path(r"D:\Video-genartor\workspace\raw\drive_1Y7s5Fw56.mp4")
    out = Path(r"D:\Video-genartor\export\FreeVideo_Brand_Final.mp4")
    res = render_pro_edited_reel(raw, out)
    print("BRAND_EXPORT:", res, "SIZE_MB:", round(res.stat().st_size / (1024 * 1024), 2))
