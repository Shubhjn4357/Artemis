"""
Audio-Synced Procedural Comedy / Map / Documentary Canvas Renderer.
Uses Playwright Chromium + story_canvas_renderer.html to animate continuous Chibi/Map characters
lip-synced to voiceover WAV loudness, piped directly to FFmpeg H.264.
"""

from __future__ import annotations

import base64
import struct
import subprocess
import wave
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import get_ffmpeg_paths

STORY_CANVAS_HTML = (
    Path(__file__).resolve().parents[1]
    / "animation_studio"
    / "hybrid_renderer"
    / "story_canvas_renderer.html"
)


def _wav_envelope(wav_path: Path, fps: int = 24) -> List[float]:
    """Computes normalized per-frame RMS amplitude envelope from a PCM16 WAV file without heavy dependencies."""
    if not wav_path.exists():
        return []
    try:
        with wave.open(str(wav_path), "rb") as wf:
            sr = wf.getframerate() or 24000
            n_ch = wf.getnchannels() or 1
            samp_w = wf.getsampwidth()
            if samp_w != 2:
                return []
            raw = wf.readframes(wf.getnframes())
        step = max(1, (sr // fps) * n_ch)
        samples = struct.unpack(f"<{len(raw) // 2}h", raw)
        env: List[float] = []
        for i in range(0, len(samples), step):
            chunk = samples[i : i + step]
            if not chunk:
                break
            peak = max(abs(x) for x in chunk) / 32768.0
            env.append(min(1.0, peak * 2.2))
        return env
    except Exception:
        return []


def render_canvas_story_track(
    scenes: List[Dict[str, Any]],
    voice_wav: Path,
    out_mp4: Path,
    target_w: int,
    target_h: int,
    recipe: Dict[str, Any],
    fps: int = 24,
) -> Optional[Path]:
    """Renders animated Paper Billions / GeoGlobe / HistoryChapter scenes synced to voice audio."""
    if not scenes or not STORY_CANVAS_HTML.exists():
        return None
    ffmpeg_cmd, _ = get_ffmpeg_paths()
    fx = recipe.get("ffmpeg_fx", {})
    canvas_mode = str(fx.get("canvas_mode") or "").strip()
    if not canvas_mode:
        return None

    env = _wav_envelope(voice_wav, fps=fps)
    cfg_payload = {
        "canvas_mode": canvas_mode,
        "palette": recipe.get("palette", ["#1A1D2E", "#312E81", "#22C55E", "#FACC15"]),
    }

    try:
        from playwright.sync_api import sync_playwright
    except Exception:
        return None

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    proc = None
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": target_w, "height": target_h})
            page.goto(STORY_CANVAS_HTML.resolve().as_uri())
            page.evaluate("([w, h]) => window.setCanvasSize(w, h)", [target_w, target_h])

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

            global_frame = 0
            for idx, sc in enumerate(scenes, start=1):
                dur = max(1.5, float(sc.get("duration_sec", sc.get("duration", 4.0)) or 4.0))
                n_frames = max(1, int(round(dur * fps)))
                scene_payload = {
                    "scene_index": sc.get("scene_index", idx),
                    "duration_sec": dur,
                    "purpose": sc.get("purpose", "beat"),
                    "narration": sc.get("narration", sc.get("caption_text", "")),
                    "action": sc.get("action", ""),
                    "location": sc.get("location", ""),
                    "props": sc.get("props", []),
                    "emotion": sc.get("emotion", "curious"),
                    "visual_direction": sc.get("visual_direction", ""),
                    "motion_plan": sc.get("motion_plan", {}),
                    "camera": sc.get("camera", {}),
                }
                for f_idx in range(n_frames):
                    lt = f_idx / float(fps)
                    sp = env[global_frame] if global_frame < len(env) else (0.45 if f_idx % 4 != 0 else 0.1)
                    durl = page.evaluate(
                        "([s, t, sp, cfg]) => window.renderStoryFrame(s, t, sp, cfg)",
                        [scene_payload, lt, sp, cfg_payload],
                    )
                    if proc.stdin:
                        proc.stdin.write(base64.b64decode(durl.split(",", 1)[1]))
                    global_frame += 1

            if proc.stdin:
                proc.stdin.close()
            proc.wait(timeout=180)
            browser.close()

        if proc and proc.returncode == 0 and out_mp4.exists() and out_mp4.stat().st_size > 4096:
            return out_mp4
    except Exception:
        if proc and proc.stdin:
            try:
                proc.stdin.close()
            except Exception:
                pass
        return None
    return None


def render_character_anchor_png(
    out_png: Path,
    target_w: int,
    target_h: int,
    recipe: Dict[str, Any],
    caption: str = "",
) -> Optional[Path]:
    """Renders Frame 0 character keyframe PNG to anchor Wan 2.2 I2V / ComfyUI GGUF character consistency."""
    if not STORY_CANVAS_HTML.exists():
        return None
    try:
        from playwright.sync_api import sync_playwright
    except Exception:
        return None
    fx = recipe.get("ffmpeg_fx", {})
    cfg_payload = {
        "canvas_mode": fx.get("canvas_mode") or "paper_billions",
        "palette": recipe.get("palette", ["#1A1D2E", "#312E81", "#22C55E", "#FACC15"]),
    }
    try:
        out_png.parent.mkdir(parents=True, exist_ok=True)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": target_w, "height": target_h})
            page.goto(STORY_CANVAS_HTML.resolve().as_uri())
            page.evaluate("([w, h]) => window.setCanvasSize(w, h)", [target_w, target_h])
            durl = page.evaluate(
                "([s, t, sp, cfg]) => window.renderStoryFrame(s, t, sp, cfg)",
                [{"scene_index": 1, "duration_sec": 4.0, "purpose": "hook", "narration": caption}, 0.5, 0.4, cfg_payload],
            )
            browser.close()
        out_png.write_bytes(base64.b64decode(durl.split(",", 1)[1]))
        return out_png if out_png.exists() else None
    except Exception:
        return None
