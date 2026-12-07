"""
B-Roll Asset Acquisition & Caching Engine.
Fetches stock footage (Pexels, Pixabay) and cloud AI visuals (Pollinations.ai / Gemini).
Provides zero-config offline procedural generation via Pillow.
Caches assets using SHA256 hashes in ./workspace/broll_cache/.
"""

import gc
import hashlib
import json
import os
import re
import urllib.parse
from pathlib import Path
from typing import Optional
import requests
from PIL import Image, ImageDraw, ImageFont

from src.config import ASSETS_DIR, BROLL_CACHE_DIR


# Common Hindi/Hinglish to visual English keyword mapping
HINGLISH_VISUAL_MAP = {
    "paisa": "money luxury stack finance",
    "paise": "money wealth investment",
    "kaam": "working on laptop office modern",
    "business": "successful business entrepreneur tech",
    "dimag": "human brain ideas thinking lightbulb",
    "soch": "deep thinking reflection portrait",
    "galti": "mistake failure warning caution",
    "problem": "problem solving analytics charts",
    "secret": "mysterious vault secret unlock",
    "growth": "exponential stock chart growth rising",
    "life": "lifestyle success happiness modern",
    "time": "clock timelapse ticking hourglass",
    "focus": "laser focus productivity desk",
    "speed": "hyperspeed neon light trails fast",
    "future": "futuristic cyberpunk technology ai",
}


def translate_topic_to_visual_prompt(text: str) -> str:
    """Translates Hinglish or conversational speech into a clean visual search prompt."""
    cleaned = re.sub(r"[^\w\s]", " ", text.lower()).strip()
    words = cleaned.split()

    matched_keywords = []
    for w in words:
        if w in HINGLISH_VISUAL_MAP:
            matched_keywords.append(HINGLISH_VISUAL_MAP[w])

    if matched_keywords:
        return " ".join(matched_keywords[:2])

    # Filter out stopwords for English text
    stopwords = {"this", "that", "there", "these", "those", "have", "with", "from", "they", "will", "what", "when", "your", "about"}
    meaningful = [w for w in words if len(w) > 3 and w not in stopwords]
    prompt = " ".join(meaningful[:3])
    return prompt if prompt else "modern technology creative thinking"


def get_cached_asset_path(prompt: str, ext: str = ".jpg") -> Path:
    """Computes a deterministic SHA256 cache path for a visual prompt."""
    BROLL_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    hash_val = hashlib.sha256(prompt.strip().lower().encode("utf-8")).hexdigest()[:16]
    return BROLL_CACHE_DIR / f"broll_{hash_val}{ext}"


def fetch_pexels_asset(query: str, is_vertical: bool = False) -> Optional[Path]:
    """Fetches royalty-free stock video or photo from Pexels API."""
    api_key = os.environ.get("PEXELS_API_KEY", "").strip()
    if not api_key:
        return None

    headers = {"Authorization": api_key}
    orientation = "portrait" if is_vertical else "landscape"

    # 1. Try Video first
    try:
        vid_url = f"https://api.pexels.com/videos/search?query={urllib.parse.quote(query)}&orientation={orientation}&per_page=3"
        r = requests.get(vid_url, headers=headers, timeout=6)
        if r.status_code == 200:
            data = r.json()
            videos = data.get("videos", [])
            if videos:
                files = videos[0].get("video_files", [])
                hd_files = [f for f in files if f.get("quality") in ["hd", "sd"]]
                target = hd_files[0] if hd_files else (files[0] if files else None)
                if target and target.get("link"):
                    dest = get_cached_asset_path(query + "_vid", ext=".mp4")
                    vr = requests.get(target["link"], timeout=12, stream=True)
                    with open(dest, "wb") as f:
                        for chunk in vr.iter_content(chunk_size=65536):
                            f.write(chunk)
                    return dest
    except Exception as e:
        print(f"[BRollFetcher] Pexels video fetch notice: {e}")

    # 2. Fallback to Photo
    try:
        photo_url = f"https://api.pexels.com/v1/search?query={urllib.parse.quote(query)}&orientation={orientation}&per_page=3"
        r = requests.get(photo_url, headers=headers, timeout=6)
        if r.status_code == 200:
            photos = r.json().get("photos", [])
            if photos:
                src_link = photos[0]["src"].get("large2x") or photos[0]["src"].get("large")
                if src_link:
                    dest = get_cached_asset_path(query, ext=".jpg")
                    pr = requests.get(src_link, timeout=10)
                    dest.write_bytes(pr.content)
                    return dest
    except Exception as e:
        print(f"[BRollFetcher] Pexels photo fetch notice: {e}")

    return None


def fetch_pixabay_asset(query: str, is_vertical: bool = False) -> Optional[Path]:
    """Fetches royalty-free stock video or photo from Pixabay API."""
    api_key = os.environ.get("PIXABAY_API_KEY", "").strip()
    if not api_key:
        return None

    try:
        url = f"https://pixabay.com/api/videos/?key={api_key}&q={urllib.parse.quote(query)}&video_type=film&per_page=3"
        r = requests.get(url, timeout=6)
        if r.status_code == 200:
            hits = r.json().get("hits", [])
            if hits:
                vids = hits[0].get("videos", {})
                target = vids.get("medium") or vids.get("small") or vids.get("large")
                if target and target.get("url"):
                    dest = get_cached_asset_path(query + "_pixabay", ext=".mp4")
                    vr = requests.get(target["url"], timeout=12, stream=True)
                    with open(dest, "wb") as f:
                        for chunk in vr.iter_content(chunk_size=65536):
                            f.write(chunk)
                    return dest
    except Exception as e:
        print(f"[BRollFetcher] Pixabay fetch notice: {e}")

    return None


def fetch_wikimedia_asset(query: str, is_vertical: bool = False) -> Optional[Path]:
    """Fetches open-source, CC0/public domain visual assets from Wikimedia Commons."""
    dest = get_cached_asset_path(query + "_wiki", ext=".jpg")
    if dest.exists() and dest.stat().st_size > 4000:
        return dest
    try:
        url = (
            f"https://commons.wikimedia.org/w/api.php?action=query&generator=search"
            f"&gsrsearch={urllib.parse.quote(query)}&gsrnamespace=6&gsrlimit=3"
            f"&prop=imageinfo&iiprop=url|mime&format=json"
        )
        headers = {"User-Agent": "ViralVideoStudio/1.0 (opensource; video-pipeline)"}
        r = requests.get(url, headers=headers, timeout=6)
        if r.status_code == 200:
            pages = r.json().get("query", {}).get("pages", {})
            for pid, pdata in pages.items():
                imageinfo = pdata.get("imageinfo", [])
                if imageinfo:
                    img_url = imageinfo[0].get("url")
                    mime = imageinfo[0].get("mime", "")
                    if img_url and any(ext in mime for ext in ["jpeg", "png", "jpg"]):
                        ir = requests.get(img_url, headers=headers, timeout=8)
                        if ir.status_code == 200 and len(ir.content) > 3000:
                            dest.write_bytes(ir.content)
                            return dest
    except Exception as e:
        print(f"[BRollFetcher] Wikimedia Commons fetch notice: {e}")
    return None


def fetch_pollinations_ai_image(query: str, width: int = 1080, height: int = 1920) -> Optional[Path]:
    """Zero-config cloud AI image generation via Pollinations.ai (free, no key needed)."""
    if os.environ.get("POLLINATIONS_ENABLED", "1") == "0":
        return None

    dest = get_cached_asset_path(query + "_ai", ext=".jpg")
    if dest.exists() and dest.stat().st_size > 4000:
        return dest

    try:
        enhanced_prompt = f"{query}, cinematic 8k, photorealistic dramatic lighting, 35mm film aesthetic, professional photography"
        encoded = urllib.parse.quote(enhanced_prompt)
        url = f"https://image.pollinations.ai/prompt/{encoded}?width={min(width, 1080)}&height={min(height, 1920)}&nologo=true"
        r = requests.get(url, timeout=12)
        if r.status_code == 200 and len(r.content) > 3000:
            dest.write_bytes(r.content)
            return dest
    except Exception as e:
        print(f"[BRollFetcher] Cloud AI generation notice: {e}")

    return None


def generate_procedural_broll_card(topic_text: str, width: int = 1080, height: int = 1920) -> Path:
    """Generates an offline, premium editorial documentary card using Pillow."""
    dest = get_cached_asset_path(topic_text + "_procedural", ext=".jpg")
    if dest.exists():
        return dest

    img = Image.new("RGB", (width, height), (11, 15, 25))
    draw = ImageDraw.Draw(img)

    for y in range(0, height, 8):
        v = int(14 + (y / height) * 22)
        draw.line([(0, y), (width, y)], fill=(v, v + 4, v + 14), width=8)

    card_w, card_h = int(width * 0.88), int(height * 0.44)
    cx, cy = width // 2, height // 2
    x1, y1 = (width - card_w) // 2, cy - card_h // 2
    x2, y2 = x1 + card_w, y1 + card_h

    draw.rounded_rectangle([x1, y1, x2, y2], radius=28, fill=(18, 24, 38), outline=(56, 189, 248), width=2)
    draw.rounded_rectangle([x1 + 4, y1 + 4, x2 - 4, y2 - 4], radius=24, outline=(30, 41, 59), width=1)

    badge_text = "● KEY TAKEAWAY"
    font_path = ASSETS_DIR / "fonts" / "THEBOLDFONT.ttf"
    try:
        badge_font = ImageFont.truetype(str(font_path) if font_path.exists() else "arialbd.ttf", 26)
        main_font = ImageFont.truetype(str(font_path) if font_path.exists() else "arialbd.ttf", int(height * 0.048))
    except Exception:
        badge_font = ImageFont.load_default()
        main_font = ImageFont.load_default()

    badge_bbox = draw.textbbox((0, 0), badge_text, font=badge_font)
    bw = badge_bbox[2] - badge_bbox[0]
    draw.text((cx - bw // 2, y1 + 40), badge_text, fill=(56, 189, 248), font=badge_font)
    draw.line([(cx - 80, y1 + 84), (cx + 80, y1 + 84)], fill=(56, 189, 248), width=3)

    words = topic_text.upper().split()[:6] or ["CORE", "CONCEPT", "INSIGHT"]
    mid = len(words) // 2 if len(words) > 3 else len(words)
    line1 = " ".join(words[:mid])
    line2 = " ".join(words[mid:]) if mid < len(words) else ""

    bbox1 = draw.textbbox((0, 0), line1, font=main_font)
    w1, h1 = bbox1[2] - bbox1[0], bbox1[3] - bbox1[1]
    y_start = cy - (h1 + 10 if line2 else h1 // 2)

    draw.text((cx - w1 // 2, y_start), line1, fill=(255, 255, 255), font=main_font)
    if line2:
        bbox2 = draw.textbbox((0, 0), line2, font=main_font)
        w2 = bbox2[2] - bbox2[0]
        draw.text((cx - w2 // 2, y_start + h1 + 16), line2, fill=(251, 191, 36), font=main_font)

    img.save(str(dest), "JPEG", quality=95)
    del img, draw
    gc.collect()
    return dest


def acquire_broll_asset(
    topic_text: str,
    mode: str = "hybrid",
    width: int = 1080,
    height: int = 1920
) -> Path:
    """
    Acquires visual asset matching topic using specified mode with automatic fallback.
    
    Modes:
        - 'stock': Pexels / Pixabay stock videos & photos
        - 'ai': Cloud AI image generation (Pollinations / Gemini)
        - 'hybrid': Stock first for concrete keywords, AI for concepts, procedural fallback
    """
    visual_query = translate_topic_to_visual_prompt(topic_text)
    is_vertical = (height > width)

    # Check cache first
    cached_img = get_cached_asset_path(visual_query, ext=".jpg")
    cached_vid = get_cached_asset_path(visual_query + "_vid", ext=".mp4")
    if cached_vid.exists() and cached_vid.stat().st_size > 10000:
        return cached_vid
    if cached_img.exists() and cached_img.stat().st_size > 3000:
        return cached_img

    asset_path = None

    if mode in ["stock", "hybrid"]:
        # Try stock video/photo
        asset_path = fetch_pexels_asset(visual_query, is_vertical=is_vertical)
        if not asset_path:
            asset_path = fetch_pixabay_asset(visual_query, is_vertical=is_vertical)
        if not asset_path:
            asset_path = fetch_wikimedia_asset(visual_query, is_vertical=is_vertical)

    if not asset_path and mode in ["ai", "hybrid"]:
        # Try Cloud AI visual generation
        asset_path = fetch_pollinations_ai_image(visual_query, width=width, height=height)

    # Guaranteed offline procedural fallback
    if not asset_path or not asset_path.exists():
        asset_path = generate_procedural_broll_card(visual_query, width=width, height=height)

    return asset_path
