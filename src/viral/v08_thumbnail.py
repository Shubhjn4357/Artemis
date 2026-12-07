"""
Stage 8: High-CTR Viral Thumbnail Generator.
Scans video frames for highest facial expression energy and sharpness.
Extracts speaker with rembg (u2netp lightweight CPU model).
Composites rim-light glow + drop shadow + high-contrast backdrop + bold curiosity headline.
Exports both 16:9 (1280x720) and 9:16 (1080x1920) thumbnail variants.
"""

import gc
import cv2
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from src.config import ASSETS_DIR, OUTPUT_DIR, WORKSPACE_DIR
from utils.resource_guard import ResourceGuard


def extract_best_keyframe(video_path: Path) -> np.ndarray:
    """
    Scans video frames to find the frame with the highest sharpness and expression energy.
    
    Args:
        video_path: Input video file.
        
    Returns:
        np.ndarray: Best BGR frame image.
    """
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video for thumbnail extraction: {video_path}")

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    # Sample every 15th frame across first 20 seconds
    max_scan_frames = min(total_frames, 600)
    best_frame = None
    best_score = -1.0

    for idx in range(0, max_scan_frames, 15):
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ret, frame = cap.read()
        if not ret:
            break

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        # Laplacian variance measures edge sharpness (higher = crisper, less blur)
        lap_var = cv2.Laplacian(gray, cv2.CV_64F).var()

        # Simple facial/contrast energy
        h, w = gray.shape
        center_crop = gray[int(h * 0.15) : int(h * 0.75), int(w * 0.2) : int(w * 0.8)]
        contrast = float(np.std(center_crop))

        score = lap_var * 0.6 + contrast * 0.4
        if score > best_score:
            best_score = score
            best_frame = frame.copy()

    cap.release()
    gc.collect()

    if best_frame is None:
        # Fallback to black frame
        best_frame = np.zeros((720, 1280, 3), dtype=np.uint8)
    return best_frame


def cutout_speaker(bgr_frame: np.ndarray) -> tuple[Image.Image, Image.Image]:
    """
    Isolates speaker silhouette using rembg u2netp lightweight CPU model.
    
    Returns:
        tuple[Image.Image, Image.Image]: (cutout_rgba, alpha_mask)
    """
    import rembg
    rgb_frame = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(rgb_frame)

    try:
        from utils.hw_accel import detect_hw_accel
        hw_info = detect_hw_accel()
        providers = ["DmlExecutionProvider", "CPUExecutionProvider"] if hw_info["directml_available"] else ["CPUExecutionProvider"]
        session = rembg.new_session("u2netp", providers=providers)
        cutout = rembg.remove(pil_img, session=session)
        alpha = cutout.split()[3]
    except Exception as e:
        print(f"[Stage 8 - Thumbnail] Warning: rembg fallback: {e}")
        cutout = pil_img.convert("RGBA")
        alpha = Image.new("L", pil_img.size, 255)

    gc.collect()
    return cutout, alpha


def render_bold_headline(
    draw: ImageDraw.ImageDraw,
    text: str,
    target_width: int,
    target_height: int,
    is_vertical: bool = False
):
    """Draws a high-impact viral headline with dual-tone text and sleek glass banner."""
    words = text.upper().split()[:4] or ["MUST", "WATCH", "NOW"]
    font_size = int(target_height * (0.072 if is_vertical else 0.088))
    font_path = ASSETS_DIR / "fonts" / "THEBOLDFONT.ttf"
    try:
        font = ImageFont.truetype(str(font_path) if font_path.exists() else "arialbd.ttf", font_size)
    except Exception:
        font = ImageFont.load_default()

    headline = " ".join(words)
    bbox = draw.textbbox((0, 0), headline, font=font)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]

    # Auto-shrink font if headline exceeds 9:16 safe width bounds
    while font_size > 26 and text_w > (target_width - 140):
        font_size -= 4
        try:
            font = ImageFont.truetype(str(font_path) if font_path.exists() else "arialbd.ttf", font_size)
        except Exception:
            font = ImageFont.load_default()
        bbox = draw.textbbox((0, 0), headline, font=font)
        text_w = bbox[2] - bbox[0]
        text_h = bbox[3] - bbox[1]

    cx = target_width // 2
    y = int(target_height * (0.13 if is_vertical else 0.10))

    px, py = 32, 16
    x1, y1 = cx - text_w // 2 - px, y - py
    x2, y2 = cx + text_w // 2 + px, y + text_h + py

    draw.rounded_rectangle([x1 + 4, y1 + 4, x2 + 4, y2 + 4], radius=20, fill=(0, 0, 0))
    draw.rounded_rectangle([x1, y1, x2, y2], radius=20, fill=(10, 14, 26), outline=(255, 221, 0), width=3)

    curr_x = cx - text_w // 2
    for idx, w in enumerate(words):
        w_bbox = draw.textbbox((0, 0), w + " ", font=font)
        w_len = w_bbox[2] - w_bbox[0]
        color = (255, 221, 0) if idx == len(words) - 1 else (255, 255, 255)
        draw.text((curr_x + 3, y + 3), w, fill=(0, 0, 0), font=font)
        draw.text((curr_x, y), w, fill=color, font=font)
        curr_x += w_len


@ResourceGuard.guard_stage("08_thumbnail")
def generate_viral_thumbnails(
    video_path: Path,
    base_name: str,
    viral_headline: str = "SECRET TRICK EXPOSED"
) -> tuple[Path, Path]:
    """
    Builds both 16:9 (1280x720) and 9:16 (1080x1920) viral thumbnails.
    
    Returns:
        tuple[Path, Path]: (thumb_16_9_path, thumb_9_16_path)
    """
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"[Stage 8 - Thumbnail] Generating high-CTR thumbnails for '{base_name}'...")

    # 1. Grab highest quality expression keyframe
    best_frame = extract_best_keyframe(video_path)
    frame_rgb = cv2.cvtColor(best_frame, cv2.COLOR_BGR2RGB)
    pil_frame = Image.fromarray(frame_rgb)

    # 2. Extract speaker cutout
    cutout, alpha_mask = cutout_speaker(best_frame)

    # 3. Build 16:9 Thumbnail (1280x720)
    w_h, h_h = 1280, 720
    bg_16_9 = pil_frame.resize((w_h, h_h), Image.Resampling.LANCZOS)
    bg_16_9_blurred = bg_16_9.filter(ImageFilter.GaussianBlur(radius=20))
    # Darken background slightly
    bg_16_9_final = Image.blend(bg_16_9_blurred, Image.new("RGB", (w_h, h_h), "#0A0A14"), 0.35)

    # Scale speaker cutout to fit right side of thumbnail
    scale_factor = (h_h * 0.95) / cutout.height
    new_w = int(cutout.width * scale_factor)
    new_h = int(cutout.height * scale_factor)
    speaker_scaled = cutout.resize((new_w, new_h), Image.Resampling.LANCZOS)

    # Rim light glow behind speaker
    glow_alpha = speaker_scaled.split()[3].filter(ImageFilter.GaussianBlur(radius=14))
    glow_img = Image.new("RGBA", (new_w, new_h), "#00E5FF")  # Cyan rim glow
    glow_img.putalpha(glow_alpha)

    # Composite speaker onto 16:9 background
    sp_x = w_h - new_w - 40
    sp_y = h_h - new_h
    bg_16_9_final.paste(glow_img, (sp_x, sp_y), glow_img)
    bg_16_9_final.paste(speaker_scaled, (sp_x, sp_y), speaker_scaled)

    # Draw headline
    draw_16_9 = ImageDraw.Draw(bg_16_9_final)
    render_bold_headline(draw_16_9, viral_headline, w_h, h_h, is_vertical=False)

    thumb_16_9_path = OUTPUT_DIR / f"{base_name}_thumbnail.jpg"
    bg_16_9_final.save(str(thumb_16_9_path), "JPEG", quality=95)

    # 4. Build 9:16 Shorts/Reels Cover (1080x1920)
    w_v, h_v = 1080, 1920
    bg_9_16 = pil_frame.resize((w_v, h_v), Image.Resampling.LANCZOS)
    bg_9_16_blurred = bg_9_16.filter(ImageFilter.GaussianBlur(radius=24))
    bg_9_16_final = Image.blend(bg_9_16_blurred, Image.new("RGB", (w_v, h_v), "#050510"), 0.30)

    scale_v = (h_v * 0.75) / cutout.height
    v_w = int(cutout.width * scale_v)
    v_h = int(cutout.height * scale_v)
    sp_v = cutout.resize((v_w, v_h), Image.Resampling.LANCZOS)

    v_glow_alpha = sp_v.split()[3].filter(ImageFilter.GaussianBlur(radius=16))
    v_glow = Image.new("RGBA", (v_w, v_h), "#FFDD00")
    v_glow.putalpha(v_glow_alpha)

    v_x = (w_v - v_w) // 2
    v_y = h_v - v_h
    bg_9_16_final.paste(v_glow, (v_x, v_y), v_glow)
    bg_9_16_final.paste(sp_v, (v_x, v_y), sp_v)

    draw_9_16 = ImageDraw.Draw(bg_9_16_final)
    render_bold_headline(draw_9_16, viral_headline, w_v, h_v, is_vertical=True)

    thumb_9_16_path = OUTPUT_DIR / f"{base_name}_thumbnail_vertical.jpg"
    bg_9_16_final.save(str(thumb_9_16_path), "JPEG", quality=95)

    del best_frame, pil_frame, cutout, alpha_mask
    gc.collect()

    print(f"[Stage 8 - Thumbnail] Thumbnails exported: {thumb_16_9_path.name} & {thumb_9_16_path.name}")
    return thumb_16_9_path, thumb_9_16_path
