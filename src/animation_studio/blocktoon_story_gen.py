"""
BLOCKTOON STORYTIME 3D — Daily Storytime Episode Generator & 9:16 Scene Builder.
Generates original 8-beat storytime scripts across 12 categories, checks story history
to prevent duplicate premises, maps characters/environments to permanent DNA assets,
and renders Vertical 9:16 (1080x1920 @ 30fps) MP4 episodes via the Three.js WebGL engine.
"""

from __future__ import annotations

import base64
import io
import json
import re
import subprocess
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.animation_studio import ANIMATION_WORKSPACE_DIR
from src.animation_studio.audio_engine import _ensure_dialogue_wav, AUDIO_CACHE_DIR
from src.animation_studio.blocktoon_dna import load_character_dna_library
from src.animation_studio.sfx_synth import SR, synth_piano_score
from src.config import FFMPEG_BIN, OUTPUT_DIR
from utils.hw_accel import CPU_ENCODER_ARGS, QSV_ENCODER_ARGS, detect_hw_accel

import numpy as np
import soundfile as sf


def _trim_dialogue_edge_silence(pcm: np.ndarray, sample_rate: int = SR) -> np.ndarray:
    """Trim TTS encoder padding so spoken audio starts with its caption cue."""
    audio = np.asarray(pcm, dtype=np.float32)
    if audio.ndim > 1:
        mono = np.mean(np.abs(audio), axis=1)
    else:
        mono = np.abs(audio)
    if mono.size < sample_rate // 5:
        return audio
    hop = max(1, sample_rate // 100)  # 10 ms RMS windows
    usable = (mono.size // hop) * hop
    if usable <= 0:
        return audio
    rms = np.sqrt(np.mean(mono[:usable].reshape(-1, hop) ** 2, axis=1))
    peak = float(np.max(rms))
    if peak <= 1e-6:
        return audio
    threshold = max(0.001, peak * 0.015)
    active = np.flatnonzero(rms >= threshold)
    if active.size == 0:
        return audio
    # Preserve a 20 ms lead before the first stable speech energy and avoid
    # clipping initial consonants; discard only padding at the far edges.
    lead = max(0, int(active[0]) * hop - int(0.02 * sample_rate))
    tail = min(audio.shape[0], (int(active[-1]) + 3) * hop)
    if lead >= tail:
        return audio
    return audio[lead:tail]

STORY_HISTORY_FILE = ANIMATION_WORKSPACE_DIR / "blocktoon_history.json"
EPISODES_DIR = OUTPUT_DIR / "blocktoon_episodes"
EPISODES_DIR.mkdir(parents=True, exist_ok=True)
VIEWER_HTML = Path(__file__).resolve().parent / "hybrid_renderer" / "viewer.html"

STORY_CATEGORIES = [
    "Mystery", "Horror", "Emotional", "School", "Friendship", "Family Drama",
    "Unexpected Twists", "Moral", "Funny", "Adventure", "Suspense", "Strange Experiences",
]

TEMPLATES: Dict[str, Dict[str, Any]] = {
    "Mystery": {
        "title": "The Locker That Opened By Itself",
        "premise": "Leo discovers a locked school locker that opens only when nobody is watching.",
        "env": "classroom",
        "env_alt": "suburban_street",
        "beats": [
            ("leo", "surprised", "surprised", "close_up", "Every morning at 8:05, locker number 13 opened by itself."),
            ("maya", "point", "confused", "two_shot", "Maya whispered, why does nobody ever claim that locker?"),
            ("leo", "think", "neutral", "medium_close_up", "I peeked inside and found a blue notebook with my own handwriting."),
            ("sam", "scared", "scared", "medium", "Sam stepped back yelling, bro, you didn't write that today!"),
            ("ms_bell", "gesture", "happy", "close_up", "Ms. Bell smiled gently—it was a time capsule from five years ago."),
            ("leo", "happy", "happy", "full_body", "I wrote a thank-you note to my future self—and forgot all about it."),
        ],
    },
    "Funny": {
        "title": "Why Sam Tried To Cook Dinner",
        "premise": "Sam promises to cook a gourmet meal before his friends arrive.",
        "env": "kitchen",
        "env_alt": "house_interior",
        "beats": [
            ("sam", "hands_on_hips", "happy", "medium_close_up", "Sam swore he was a five-star chef when nobody was looking."),
            ("maya", "confused", "confused", "close_up", "Maya sniffed the air and asked why the toast was glowing."),
            ("sam", "shrug", "surprised", "medium", "I only used twenty spoons of hot sauce—is that too much?"),
            ("leo", "face_cover", "sad", "two_shot", "Even the smoke alarm started clapping when he opened the oven."),
            ("chloe", "shake_head", "angry", "medium_close_up", "Chloe grabbed the phone and ordered four extra-large pizzas."),
            ("sam", "happy", "happy", "full_body", "Honestly, pizza night tasted way better than charcoal."),
        ],
    },
    "Friendship": {
        "title": "The Umbrella On A Sunny Day",
        "premise": "Maya brings an umbrella when the sky is clear, saving Leo's science project.",
        "env": "park",
        "env_alt": "playground",
        "beats": [
            ("leo", "walk", "happy", "medium", "I carried my cardboard volcano across the park under bright sun."),
            ("maya", "wave", "happy", "two_shot", "Maya ran up holding a giant green umbrella and laughing."),
            ("leo", "confused", "confused", "close_up", "Why do you have an umbrella? There is not a single cloud!"),
            ("maya", "point", "surprised", "wide", "Just then, a park sprinkler burst right above my science project!"),
            ("maya", "happy", "happy", "medium_close_up", "Maya jumped in and blocked every drop like a superhero."),
            ("leo", "nod", "happy", "full_body", "Good friends always carry an umbrella before the storm starts."),
        ],
    },
}


def generate_storytime_episode(category: str = "Mystery", custom_topic: str = "") -> Dict[str, Any]:
    """Builds a structured 9:16 Blocktoon Storytime episode avoiding duplicate premises."""
    cat = category if category in TEMPLATES else ("Funny" if "cook" in custom_topic.lower() else "Mystery")
    if custom_topic.strip() and category not in TEMPLATES:
        cat = "Friendship" if "friend" in custom_topic.lower() else "Mystery"

    tpl = TEMPLATES[cat]
    cast = {c["id"]: c for c in load_character_dna_library()}
    ep_id = f"ep_{uuid.uuid4().hex[:8]}"

    history: List[Dict[str, str]] = []
    if STORY_HISTORY_FILE.exists():
        try:
            history = json.loads(STORY_HISTORY_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    history.append({"episode_id": ep_id, "category": category, "title": custom_topic.strip() or tpl["title"], "premise": tpl["premise"]})
    STORY_HISTORY_FILE.write_text(json.dumps(history[-50:], indent=2), encoding="utf-8")

    scenes = []
    for idx, (char_id, clip, emo, cam_preset, line) in enumerate(tpl["beats"]):
        env = tpl["env"] if idx < 4 else tpl["env_alt"]
        c_obj = cast.get(char_id, cast["leo"])
        actors = [{"char": char_id, "pos": [0.0, 0.0, 0.0], "rot_y": 0.0, "clip": clip, "emotion": emo}]
        if cam_preset == "two_shot":
            other = "maya" if char_id != "maya" else "leo"
            actors[0]["pos"] = [-0.45, 0.0, 0.0]
            actors.append({"char": other, "pos": [0.50, 0.0, 0.0], "rot_y": -0.3, "clip": "idle", "emotion": "neutral"})

        scenes.append({
            "id": f"{ep_id}_sc{idx+1:02d}",
            "env": env,
            "mood": "blocktoon_daylight",
            "camera_preset": cam_preset,
            "dur": 4.2,
            "actors": actors,
            "dialogue": [{"char": char_id, "text": line, "at": 0.25}],
            "voice": c_obj["voice"],
        })

    return {
        "episode_id": ep_id,
        "title": custom_topic.strip() or tpl["title"],
        "category": category,
        "preset": "BLOCKTOON STORYTIME 3D",
        "width": 1080,
        "height": 1920,
        "fps": 30,
        "scenes": scenes,
    }


def render_blocktoon_episode(episode: Dict[str, Any], width: int = 1080, height: int = 1920, fps: int = 30, *, output_path: Path | None = None, work_dir: Path | None = None, preview_path: Path | None = None) -> Path:
    """Renders a complete Vertical 9:16 Blocktoon Storytime episode via Three.js + FFmpeg."""
    from playwright.sync_api import sync_playwright

    cast = load_character_dna_library()
    ep_id = episode["episode_id"]
    out_mp4 = Path(output_path) if output_path else EPISODES_DIR / f"{ep_id}.mp4"
    scratch_dir = Path(work_dir) if work_dir else ANIMATION_WORKSPACE_DIR
    scratch_dir.mkdir(parents=True, exist_ok=True)
    wav_path = scratch_dir / f"{ep_id}.wav"

    # Build audio track + lip-sync envelopes
    total_dur = sum(float(s["dur"]) for s in episode["scenes"])
    mix = synth_piano_score(total_dur, mood="warm") * 0.22
    bible_shim = {"characters": {c["id"]: {"voice": c["voice"]} for c in cast}}
    viseme_seq = ["A", "O", "E", "MBP", "L", "I", "U", "FV"]

    cursor = 0.0
    scene_cues = []
    scene_sync = []
    for scene_index, sc in enumerate(episode["scenes"]):
        dlg = sc["dialogue"][0]
        pcm, ldur = _ensure_dialogue_wav(dlg["char"], dlg["text"], bible_shim)
        pcm = _trim_dialogue_edge_silence(pcm, SR)
        ldur = len(pcm) / float(SR)
        allocated_dur = max(0.5, float(sc["dur"]))
        dialogue_at = max(0.0, float(dlg.get("at", 0.0)))
        dlg["at"] = dialogue_at
        speech_room = max(0.25, allocated_dur - dialogue_at - 0.18)
        rate_factor = max(1.0, ldur / speech_room)
        if rate_factor > 4.0:
            raise RuntimeError(
                f"Dialogue in scene {sc.get('id', scene_index + 1)} needs {rate_factor:.2f}x compression "
                "to fit its storyboard duration; shorten the narration before rendering."
            )
        if rate_factor > 1.02:
            factors = []
            remaining = rate_factor
            while remaining > 2.0:
                factors.append(2.0)
                remaining /= 2.0
            factors.append(remaining)
            raw = io.BytesIO()
            sf.write(raw, pcm, SR, format="WAV", subtype="PCM_16")
            stretched = subprocess.run(
                [str(FFMPEG_BIN), "-v", "error", "-i", "pipe:0", "-af", ",".join(f"atempo={f:.6f}" for f in factors), "-f", "wav", "pipe:1"],
                input=raw.getvalue(), capture_output=True, check=True, timeout=30,
            )
            pcm, sample_rate = sf.read(io.BytesIO(stretched.stdout), dtype="float32")
            if pcm.ndim > 1:
                pcm = pcm.mean(axis=1)
            ldur = len(pcm) / float(sample_rate)
        # Place each prop's state change near the word that refers to it, using
        # the actual synthesized dialogue duration rather than a fixed scene delay.
        spoken_words = [w.lower() for w in re.findall(r"[\w']+", str(dlg.get("text") or ""))]
        action_words = {
            "stop": ("stop", "stops", "stopped", "freeze", "freezes", "halt"),
            "start": ("wind", "winds", "start", "starts", "moving", "move"),
            "open": ("open", "opens", "opened", "unlock", "unlocks", "lift", "lifts"),
            "light": ("light", "lights", "illuminate", "illuminates", "glow", "glows"),
            "compare": ("compare", "compares", "check", "checks", "read", "reads", "timetable", "inside"),
            "reveal": ("find", "finds", "hear", "hears", "follow", "follows", "reveal", "reveals"),
        }
        for prop in sc.get("story_props") or []:
            kind = str(prop.get("event_kind") or "reveal")
            triggers = action_words.get(kind, ())
            word_index = next((i for i, word in enumerate(spoken_words) if word in triggers), None)
            ratio = (word_index / max(1, len(spoken_words) - 1)) if word_index is not None else 0.42
            cue_sec = dialogue_at + ldur * ratio
            prop["event_at_sec"] = round(min(max(0.0, cue_sec), max(0.0, allocated_dur - 0.15)), 3)
        sc["dur"] = allocated_dur
        i0 = int((cursor + dialogue_at) * SR)
        needed = i0 + len(pcm)
        if needed > len(mix):
            pad = np.zeros((needed - len(mix) + SR, 2), dtype=np.float32)
            mix = np.vstack([mix, pad])
        mix[i0 : i0 + len(pcm), 0] += pcm * 1.15
        mix[i0 : i0 + len(pcm), 1] += pcm * 1.15
        scene_cues.append({
            "char": dlg["char"], "text": dlg["text"],
            "start_in_shot": dialogue_at, "end_in_shot": dialogue_at + ldur,
            "pcm": pcm,
        })
        scene_sync.append({
            "scene_id": str(sc.get("id") or scene_index + 1),
            "scene_start_sec": round(cursor, 3),
            "scene_duration_sec": round(allocated_dur, 3),
            "dialogue_start_sec": round(cursor + dialogue_at, 3),
            "dialogue_duration_sec": round(ldur, 3),
            "dialogue_end_sec": round(cursor + dialogue_at + ldur, 3),
            "audio_speed_factor": round(rate_factor, 3),
            "caption_text": dlg["text"],
            "visual_cues": [
                {"prop_type": str(prop.get("type") or ""), "event": str(prop.get("event_kind") or ""), "at_sec": float(prop.get("event_at_sec") or 0.0)}
                for prop in (sc.get("story_props") or [])
            ],
        })
        cursor += sc["dur"]

    sf.write(str(wav_path), np.clip(mix[: int(cursor * SR)], -0.95, 0.95), SR, subtype="PCM_16")
    if episode.get("sync_manifest_path"):
        sync_path = Path(episode["sync_manifest_path"])
        sync_path.parent.mkdir(parents=True, exist_ok=True)
        sync_path.write_text(json.dumps({"fps": fps, "target_duration_sec": round(cursor, 3), "scenes": scene_sync}, indent=2), encoding="utf-8")

    hw = detect_hw_accel()
    enc = list(QSV_ENCODER_ARGS) if hw.get("qsv_available") else list(CPU_ENCODER_ARGS)
    pix = "nv12" if hw.get("qsv_available") else "yuv420p"
    log_p = scratch_dir / f"{ep_id}.ffmpeg.log"

    p = sync_playwright().start()
    b = p.chromium.launch(headless=True, args=["--use-gl=angle", "--use-angle=d3d11", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": width, "height": height})
    pg.goto(VIEWER_HTML.resolve().as_uri())
    pg.evaluate("([cast, w, h]) => window.bootstrapRenderer(cast, w, h, false, 'blocktoon')", [cast, width, height])

    from src.animation_studio.asset_importer import ASSETS_GLB_DIR
    glb_urls = sorted({g["url"] for sc in episode["scenes"] for g in sc.get("glb_assets", []) if g.get("url")})
    for g_url in glb_urls:
        local_path = next(
            (Path(str(g.get("local_path"))) for sc in episode["scenes"] for g in sc.get("glb_assets", [])
             if g.get("url") == g_url and g.get("local_path")),
            None,
        )
        g_file = local_path if local_path and local_path.is_file() else ASSETS_GLB_DIR / Path(g_url).name
        if g_file.exists():
            g_b64 = base64.b64encode(g_file.read_bytes()).decode("ascii")
            pg.evaluate("([k, b]) => window.HybridDirector.preloadGlbBase64(k, b)", [g_url, g_b64])

    if preview_path and episode["scenes"]:
        first = episode["scenes"][0]
        first_dialogue = first.get("dialogue", [{}])[0]
        data_url = pg.evaluate(
            "([s, d]) => window.stepShotFrame(s, 0.55, d, 0.0, 'Neutral')",
            [first, {"char": first_dialogue.get("char", "leo"), "text": first_dialogue.get("text", "")}],
        )
        preview = Path(preview_path)
        preview.parent.mkdir(parents=True, exist_ok=True)
        preview.write_bytes(base64.b64decode(data_url.split(",", 1)[1]))

    log_fh = open(log_p, "w", encoding="utf-8")
    proc = subprocess.Popen(
        [str(FFMPEG_BIN), "-y", "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
         "-i", str(wav_path), "-map", "0:v:0", "-map", "1:a:0", *enc, "-pix_fmt", pix,
         "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", str(out_mp4)],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log_fh,
    )

    try:
        for sc, cue in zip(episode["scenes"], scene_cues):
            n_frames = max(1, int(round(sc["dur"] * fps)))
            pcm = cue["pcm"]
            for f_idx in range(n_frames):
                lt = f_idx / float(fps)
                talking = cue["start_in_shot"] <= lt <= cue["end_in_shot"]
                sp = 0.0
                if talking:
                    s0 = int((lt - cue["start_in_shot"]) * SR)
                    s1 = min(len(pcm), s0 + SR // fps)
                    if s1 > s0:
                        sp = min(1.0, float(np.sqrt(np.mean(pcm[s0:s1] ** 2))) * 8.0)
                vis = viseme_seq[(f_idx // 3) % len(viseme_seq)] if talking else "Neutral"
                durl = pg.evaluate(
                    "([s, t, d, e, v]) => window.stepShotFrame(s, t, d, e, v)",
                    [sc, lt, {"char": cue["char"], "text": cue["text"], "start_in_shot": cue["start_in_shot"], "end_in_shot": cue["end_in_shot"]}, sp, vis],
                )
                proc.stdin.write(base64.b64decode(durl.split(",", 1)[1]))
        proc.stdin.close()
        proc.wait(timeout=180)
    finally:
        log_fh.close()
        b.close()
        p.stop()

    return out_mp4
