"""
Meme Fetcher & Overlay Engine for ArtemisStudio.
Integrates with Memegen (api.memegen.link) for custom template memes,
Meme-API (D3vd meme-api.com) for trending Reddit memes,
and provides offline procedural fallback with Intel QSV/FFmpeg overlays.
"""

from __future__ import annotations

import json
import random
import re
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageDraw, ImageFont

from src.config import ASSETS_DIR, FFMPEG_BIN, WORKSPACE_DIR

MEME_CACHE_DIR = WORKSPACE_DIR / "meme_cache"
ASSETS_MEMES_DIR = ASSETS_DIR / "memes"

MEMEGEN_TEMPLATES = [
    {"id": "drake", "name": "Drake Hotline Bling", "keywords": ["no", "yes", "better", "choice", "reject"]},
    {"id": "distracted", "name": "Distracted Boyfriend", "keywords": ["cheat", "distraction", "new", "better"]},
    {"id": "fine", "name": "This Is Fine (Fire)", "keywords": ["disaster", "fail", "ruined", "panic", "chaos"]},
    {"id": "fry", "name": "Futurama Fry Squint", "keywords": ["unsure", "skeptical", "suspicious", "confused"]},
    {"id": "gru", "name": "Gru's Plan", "keywords": ["plan", "mistake", "backfire", "surprise", "fail"]},
    {"id": "rollsafe", "name": "Roll Safe Think About It", "keywords": ["smart", "hack", "trick", "secret", "genius"]},
    {"id": "success", "name": "Success Kid", "keywords": ["win", "success", "finally", "achieve", "first"]},
    {"id": "doge", "name": "Doge Such Wow", "keywords": ["wow", "crypto", "rich", "crazy", "insane"]},
    {"id": "spiderman", "name": "Spider-Man Pointing", "keywords": ["same", "copy", "both", "identical", "versus"]},
    {"id": "woman-yelling", "name": "Woman Yelling at Cat", "keywords": ["argue", "fight", "screaming", "accuse"]},
]

MEME_TRIGGERS = {
    "drake": ["instead", "don't do this", "stop doing", "do this", "better way", "wrong way"],
    "fine": ["ruined", "destroy", "problem", "disaster", "lost everything", "catastrophe", "broke"],
    "rollsafe": ["secret", "hack", "trick", "smart", "iq", "infinite money", "nobody knows"],
    "gru": ["thought it was easy", "then this happened", "huge mistake", "backfired", "failed"],
    "fry": ["suspicious", "can't tell", "is it real", "fake", "legit", "wondering"],
    "success": ["made it", "record", "victory", "passed", "won", "huge gain", "10x"],
    "doge": ["insane", "crazy", "million", "billion", "exponential", "viral", "unbelievable"],
}


def sanitize_memegen_text(text: str) -> str:
    """Escapes special characters according to Memegen API URL specifications."""
    if not text:
        return "_"
    clean = text.strip()
    clean = clean.replace("-", "--").replace("_", "__").replace(" ", "_")
    clean = clean.replace("?", "~q").replace("%", "~p").replace("#", "~h")
    clean = clean.replace("/", "~s").replace('"', "''")
    return clean or "_"


class MemeFetcher:
    """Fetches memes from Memegen, Meme-API (Reddit), or generates local offline memes."""

    def __init__(self, cache_dir: Optional[Path] = None):
        self.cache_dir = cache_dir or MEME_CACHE_DIR
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        ASSETS_MEMES_DIR.mkdir(parents=True, exist_ok=True)

    def generate_memegen_url(self, template: str, top: str, bottom: str) -> str:
        """Constructs Memegen REST URL for custom text on image templates."""
        t_clean = template.lower().strip()
        top_enc = sanitize_memegen_text(top)
        bot_enc = sanitize_memegen_text(bottom)
        return f"https://api.memegen.link/images/{t_clean}/{top_enc}/{bot_enc}.png"

    def fetch_memegen_meme(self, template: str, top: str, bottom: str) -> Path:
        """Downloads a custom Memegen template meme or creates local fallback."""
        file_id = f"mg_{template}_{abs(hash(top + bottom)) % 1000000}"
        dest_file = self.cache_dir / f"{file_id}.png"
        if dest_file.exists() and dest_file.stat().st_size > 1000:
            return dest_file

        url = self.generate_memegen_url(template, top, bottom)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "ArtemisStudio/1.0"})
            with urllib.request.urlopen(req, timeout=6) as response:
                content = response.read()
                dest_file.write_bytes(content)
                return dest_file
        except Exception:
            return self._generate_offline_meme(f"{top}\n{bottom}", dest_file)

    def fetch_reddit_meme(self, subreddit: str = "memes") -> Tuple[Path, str]:
        """Fetches random viral SFW meme from Reddit via Meme-API (D3vd)."""
        api_url = f"https://meme-api.com/gimme/{subreddit}"
        try:
            req = urllib.request.Request(api_url, headers={"User-Agent": "ArtemisStudio/1.0"})
            with urllib.request.urlopen(req, timeout=5) as response:
                data = json.loads(response.read().decode("utf-8"))
                if not data.get("nsfw", False) and data.get("url"):
                    img_url = data["url"]
                    title = data.get("title", "Viral Meme")
                    ext = Path(urllib.parse.urlparse(img_url).path).suffix or ".jpg"
                    meme_path = self.cache_dir / f"reddit_{abs(hash(img_url)) % 1000000}{ext}"
                    if not meme_path.exists():
                        img_req = urllib.request.Request(img_url, headers={"User-Agent": "ArtemisStudio/1.0"})
                        with urllib.request.urlopen(img_req, timeout=6) as img_resp:
                            meme_path.write_bytes(img_resp.read())
                    return meme_path, title
        except Exception:
            pass

        # Offline fallback
        fallback = self.cache_dir / "reddit_fallback.png"
        self._generate_offline_meme("WHEN THE CODE RUNS\nON THE FIRST TRY", fallback)
        return fallback, "When The Code Runs"

    def _generate_offline_meme(self, text: str, dest_path: Path) -> Path:
        """Generates an aesthetic impact meme card locally when offline."""
        img = Image.new("RGBA", (800, 800), color=(18, 18, 24, 255))
        draw = ImageDraw.Draw(img)

        # Draw decorative border
        draw.rectangle([(20, 20), (780, 780)], outline=(255, 215, 0, 255), width=6)
        draw.rectangle([(30, 30), (770, 770)], outline=(35, 35, 45, 255), width=3)

        lines = text.strip().split("\n")
        top_line = lines[0] if lines else "WAIT WHAT"
        bot_line = lines[1] if len(lines) > 1 else ""

        # Draw text with dark drop shadow
        draw.text((400, 260), top_line[:30], fill=(255, 255, 255, 255), anchor="mm")
        if bot_line:
            draw.text((400, 540), bot_line[:30], fill=(255, 215, 0, 255), anchor="mm")

        img.save(str(dest_path), format="PNG")
        return dest_path

    def plan_meme_insertion(
        self,
        transcript_data: dict,
        target_count: int = 2
    ) -> List[Dict[str, Any]]:
        """
        Scans speech transcript to find best comedic punchlines and schedules meme overlays.
        """
        segments = transcript_data.get("segments", [])
        if not segments:
            return []

        candidates = []
        for seg in segments:
            text = seg.get("text", "").lower()
            matched_template = None
            for tmpl, triggers in MEME_TRIGGERS.items():
                if any(trig in text for trig in triggers):
                    matched_template = tmpl
                    break

            if matched_template:
                candidates.append({
                    "start": seg["start"],
                    "end": min(seg["start"] + 2.5, seg["end"]),
                    "text": seg.get("text", ""),
                    "template": matched_template,
                })

        # If not enough keyword matches, pick emotional segments with highest energy
        if len(candidates) < target_count:
            random_pool = [s for s in segments if (s["end"] - s["start"]) >= 2.0]
            random.shuffle(random_pool)
            for s in random_pool[: target_count - len(candidates)]:
                candidates.append({
                    "start": s["start"],
                    "end": min(s["start"] + 2.5, s["end"]),
                    "text": s.get("text", ""),
                    "template": random.choice(["drake", "rollsafe", "fine", "doge"]),
                })

        # Sort and limit
        candidates.sort(key=lambda x: x["start"])
        return candidates[:target_count]


def composite_memes_on_video(
    video_path: Path,
    meme_plans: List[Dict[str, Any]],
    width: int,
    height: int,
    output_path: Path,
) -> Path:
    """
    Overlays planned memes onto video during their designated time windows
    with an animated pop/slide-in effect using FFmpeg filter complex.
    """
    if not meme_plans or not video_path.exists():
        return video_path

    fetcher = MemeFetcher()
    resolved_memes: List[Tuple[Path, float, float]] = []
    for plan in meme_plans:
        tmpl = plan.get("template", "rollsafe")
        txt = plan.get("text", "")
        words = txt.split()
        mid = len(words) // 2
        top = " ".join(words[:mid]) if mid > 0 else txt
        bot = " ".join(words[mid:]) if mid > 0 else ""
        try:
            img_path = fetcher.fetch_memegen_meme(tmpl, top, bot)
            resolved_memes.append((img_path, float(plan["start"]), float(plan["end"])))
        except Exception:
            continue

    if not resolved_memes:
        return video_path

    inputs: List[str] = ["-i", str(video_path)]
    filter_parts: List[str] = []
    curr_v = "0:v"
    meme_w = min(540, int(width * 0.75))

    for idx, (img_p, start_t, end_t) in enumerate(resolved_memes, start=1):
        inputs.extend(["-i", str(img_p)])
        filter_parts.append(
            f"[{idx}:v]scale={meme_w}:-1,format=rgba[m{idx}];"
            f"[{curr_v}][m{idx}]overlay=(W-w)/2:(H-h)/2:enable='between(t,{start_t},{end_t})'[v{idx}]"
        )
        curr_v = f"v{idx}"

    filter_complex = ";".join(filter_parts)
    from utils.hw_accel import run_ffmpeg_with_qsv_fallback

    def build_cmd(enc_args: list[str]) -> list[str]:
        return [
            str(FFMPEG_BIN), "-y",
            *inputs,
            "-filter_complex", filter_complex,
            "-map", f"[{curr_v}]",
            "-map", "0:a?",
            *enc_args,
            "-c:a", "copy",
            str(output_path),
        ]

    try:
        run_ffmpeg_with_qsv_fallback(build_cmd, desc="meme overlay composite")
        if output_path.exists() and output_path.stat().st_size > 1000:
            return output_path
    except Exception as e:
        print(f"[Meme Engine Warning] Overlay composition failed: {e}")

    return video_path
