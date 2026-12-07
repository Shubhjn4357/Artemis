"""
Mixed 3D Story + Canvas 2D Technical Schematic Renderer.
Combines Smooth 3D Stylized Three.js scenes (actors + 3D vehicles + dusk lighting)
with Pure Canvas 2D Technical Schematics (X-ray chips, server flows, toll diagrams)
in a single FFmpeg pipe with Edge-TTS narration and -14 LUFS mastering.
"""

from __future__ import annotations

import asyncio
import base64
import io
import subprocess
from pathlib import Path
from typing import Any, Dict

import edge_tts
import numpy as np
import soundfile as sf
from playwright.sync_api import sync_playwright

from src.animation_studio import ANIMATION_WORKSPACE_DIR
from src.animation_studio.blocktoon_dna import load_character_dna_library
from src.animation_studio.blocktoon_story_gen import EPISODES_DIR, VIEWER_HTML
from src.config import FFMPEG_BIN

CANVAS_ENGINE_HTML = Path(__file__).resolve().parent / "hybrid_renderer" / "canvas_scene_engine.html"


async def _tts_pcm(text: str, voice_id: str, pitch: str, rate: str) -> np.ndarray:
    last_err: Exception | None = None
    for vid in (voice_id, "en-US-GuyNeural", "hi-IN-MadhurNeural"):
        for _ in range(2):
            try:
                buf = io.BytesIO()
                comm = edge_tts.Communicate(text=text, voice=vid, pitch=pitch, rate=rate)
                async for chunk in comm.stream():
                    if chunk["type"] == "audio":
                        buf.write(chunk["data"])
                buf.seek(0)
                if buf.getbuffer().nbytes == 0:
                    continue
                data, _ = sf.read(buf, dtype="float32")
                if data.ndim == 1:
                    data = np.column_stack([data, data])
                return data
            except Exception as exc:
                last_err = exc
                await asyncio.sleep(1.0)
    raise RuntimeError(f"TTS failed for all fallback voices: {last_err}")


def render_handdrawn_hinglish_episode(ep: Dict[str, Any], width: int = 1080, height: int = 1920, fps: int = 24) -> Path:
    ep_id = ep["episode_id"]
    out_mp4 = EPISODES_DIR / f"{ep_id}.mp4"
    wav_path = ANIMATION_WORKSPACE_DIR / f"{ep_id}.wav"
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    wav_path.parent.mkdir(parents=True, exist_ok=True)

    SR = 24000
    mix = np.zeros((SR * 30, 2), dtype=np.float32)
    cursor = 0.0
    cues = []

    for sc in ep["scenes"]:
        dlg = sc["dialogue"][0]
        v = sc.get("voice", {"id": "hi-IN-MadhurNeural", "pitch": "+2Hz", "rate": "+8%"})
        pcm = asyncio.run(_tts_pcm(dlg["text"], v["id"], v.get("pitch", "+0Hz"), v.get("rate", "+0%")))
        ldur = len(pcm) / float(SR)
        sc["dur"] = max(sc["dur"], ldur + 0.18)
        i0 = int((cursor + dlg["at"]) * SR)
        if i0 + len(pcm) + SR > len(mix):
            mix = np.vstack([mix, np.zeros((i0 + len(pcm) + SR - len(mix), 2), dtype=np.float32)])
        mix[i0 : i0 + len(pcm)] += pcm * 1.15
        cues.append({"char": dlg.get("char", "pip"), "text": dlg["text"], "at": dlg["at"], "ldur": ldur, "pcm": pcm})
        cursor += sc["dur"]

    sf.write(str(wav_path), np.clip(mix[: int(cursor * SR)], -0.95, 0.95), SR, subtype="PCM_16")

    cast = load_character_dna_library()
    p = sync_playwright().start()
    b = p.chromium.launch(headless=True, args=["--use-gl=angle", "--use-angle=d3d11", "--enable-webgl", "--ignore-gpu-blocklist"])

    pg3d = b.new_page(viewport={"width": width, "height": height})
    pg3d.goto(VIEWER_HTML.resolve().as_uri())
    pg3d.evaluate("([cast, w, h]) => window.bootstrapRenderer(cast, w, h, false, 'blocktoon')", [cast, width, height])

    pg2d = b.new_page(viewport={"width": width, "height": height})
    pg2d.goto(CANVAS_ENGINE_HTML.resolve().as_uri())
    pg2d.evaluate("([w, h]) => window.setCanvasSize(w, h)", [width, height])

    proc = subprocess.Popen(
        [str(FFMPEG_BIN), "-y", "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
         "-i", str(wav_path), "-map", "0:v:0", "-map", "1:a:0", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", str(out_mp4)],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    viseme_seq = ["A", "E", "O", "MBP", "L", "I", "U"]
    try:
        for sc, cue in zip(ep["scenes"], cues):
            n_frames = max(1, int(round(sc["dur"] * fps)))
            pcm = cue["pcm"]
            use_3d = bool(sc.get("use_3d"))
            for f_idx in range(n_frames):
                lt = f_idx / float(fps)
                talking = cue["at"] <= lt <= (cue["at"] + cue["ldur"])
                s0 = max(0, int((lt - cue["at"]) * SR))
                s1 = min(len(pcm), s0 + SR // fps)
                sp = min(1.0, float(np.sqrt(np.mean(pcm[s0:s1] ** 2))) * 8.0) if (talking and s1 > s0) else 0.0
                if use_3d:
                    vis = viseme_seq[(f_idx // 3) % len(viseme_seq)] if talking else "Neutral"
                    durl = pg3d.evaluate(
                        "([s, t, d, e, v]) => window.stepShotFrame(s, t, d, e, v)",
                        [sc, lt, {"char": cue["char"], "text": cue["text"], "start_in_shot": cue["at"], "end_in_shot": cue["at"] + cue["ldur"]}, sp, vis],
                    )
                else:
                    durl = pg2d.evaluate("([s, t, d, e]) => window.renderHandDrawnFrame(s, t, d, e)", [sc, lt, {"text": cue["text"]}, sp])
                proc.stdin.write(base64.b64decode(durl.split(",", 1)[1]))
        proc.stdin.close()
        proc.wait(timeout=600)
    finally:
        b.close()
        p.stop()
    return out_mp4
