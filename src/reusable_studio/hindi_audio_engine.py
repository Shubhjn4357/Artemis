"""Devanagari Hindi Male/Female Audio with Dynamic Pitch/Loudness & Voice-Ducked Context SFX."""
from __future__ import annotations

import asyncio
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np
import soundfile as sf

from src.animation_studio.handdrawn_renderer import _tts_pcm
from src.config import FFMPEG_BIN
from src.universal_studio.emotion_voice_library import compute_voice_prosody, parse_emotion_script

SR = 24000

HINDI_VOICES: Dict[str, Dict[str, Any]] = {
    "rohan":    {"id": "hi-IN-MadhurNeural", "lang": "hindi", "gender": "male",   "style": "hinglish_host",    "base_pitch": "+2Hz", "base_rate": "+18%"},
    "bunty":    {"id": "hi-IN-MadhurNeural", "lang": "hindi", "gender": "male",   "style": "hinglish_host",    "base_pitch": "+6Hz", "base_rate": "+20%"},
    "papa":     {"id": "hi-IN-MadhurNeural", "lang": "hindi", "gender": "male",   "style": "deep_story_hindi", "base_pitch": "-5Hz", "base_rate": "+15%"},
    "sharmaji": {"id": "hi-IN-MadhurNeural", "lang": "hindi", "gender": "male",   "style": "deep_story_hindi", "base_pitch": "-2Hz", "base_rate": "+16%"},
    "mummy":    {"id": "hi-IN-SwaraNeural",  "lang": "hindi", "gender": "female", "style": "hinglish_creator", "base_pitch": "+0Hz", "base_rate": "+18%"},
    "priya":    {"id": "hi-IN-SwaraNeural",  "lang": "hindi", "gender": "female", "style": "hinglish_creator", "base_pitch": "+4Hz", "base_rate": "+19%"},
    "chintu":   {"id": "hi-IN-SwaraNeural",  "lang": "hindi", "gender": "female", "style": "hinglish_creator", "base_pitch": "+7Hz", "base_rate": "+21%"},
    "dadi":     {"id": "hi-IN-SwaraNeural",  "lang": "hindi", "gender": "female", "style": "dramatic_hindi",   "base_pitch": "-4Hz", "base_rate": "+14%"},
}

# Context-aware pitch/rate/loudness adjustments (pitch up/down, loud/low/smooth)
CONTEXT_DYNAMICS: Dict[str, Dict[str, Any]] = {
    "hook_loud":     {"pitch_delta": +5, "rate_delta": +4, "gain": 1.38, "gap": 0.04},
    "calm_smooth":   {"pitch_delta": -1, "rate_delta": -2, "gain": 1.15, "gap": 0.06},
    "question_rise": {"pitch_delta": +6, "rate_delta": +2, "gain": 1.28, "gap": 0.05},
    "whisper_low":   {"pitch_delta": -6, "rate_delta": -6, "gain": 0.94, "gap": 0.07},
    "intense_drop":  {"pitch_delta": -4, "rate_delta": +3, "gain": 1.34, "gap": 0.04},
    "urgent_cta":    {"pitch_delta": +4, "rate_delta": +6, "gain": 1.36, "gap": 0.03},
}


def _shift_hz(base_hz: str, delta: int) -> str:
    val = int(base_hz.replace("Hz", "").replace("+", "")) if "Hz" in base_hz else 0
    nv = max(-15, min(15, val + delta))
    return f"{nv:+d}Hz"


def _shift_pct(base_pct: str, delta: int) -> str:
    val = int(base_pct.replace("%", "").replace("+", "")) if "%" in base_pct else 0
    nv = max(-10, min(32, val + delta))
    return f"{nv:+d}%"


def trim_silence(pcm: np.ndarray, thresh: float = 0.015, pad: int = 160) -> np.ndarray:
    """Trim Edge-TTS leading/trailing silence for tight, natural storytelling cadence."""
    amp = np.max(np.abs(pcm), axis=1)
    idx = np.where(amp > thresh)[0]
    if len(idx) == 0:
        return pcm
    return pcm[max(0, int(idx[0]) - pad) : min(len(pcm), int(idx[-1]) + pad)]


def synthesize_sfx(kind: str, seed: int = 1) -> np.ndarray:
    """Generate clean, studio-grade context SFX (no harsh buzzing)."""
    rng = np.random.default_rng(seed)
    if kind in ("whoosh_fast", "whoosh_paper", "whoosh_clean"):
        n = int(0.20 * SR)
        t = np.arange(n, dtype=np.float32) / float(SR)
        noise = rng.normal(0.0, 1.0, n).astype(np.float32)
        kernel = np.ones(19, dtype=np.float32) / 19.0
        shaped = np.convolve(noise, kernel, mode="same")
        env = (np.sin(np.pi * t / 0.20) ** 1.6) * np.exp(-t * 4.5)
        sig = shaped * env * 0.42
    elif kind == "whoosh_deep":
        n = int(0.28 * SR)
        t = np.arange(n, dtype=np.float32) / float(SR)
        sig = np.sin(2.0 * np.pi * (140.0 * np.exp(-t * 5.0) + 42.0) * t) * np.sin(np.pi * t / 0.28) * 0.28
    elif kind == "riser_tension":
        n = int(0.45 * SR)
        t = np.arange(n, dtype=np.float32) / float(SR)
        noise = rng.normal(0.0, 1.0, n).astype(np.float32)
        smooth = np.convolve(noise, np.ones(11, dtype=np.float32) / 11.0, mode="same")
        sig = smooth * ((t / 0.45) ** 2) * 0.26
    elif kind == "slow_mo_warp":
        n = int(0.42 * SR)
        t = np.arange(n, dtype=np.float32) / float(SR)
        sig = np.sin(2.0 * np.pi * (240.0 * np.exp(-t * 5.8) + 38.0) * t) * np.exp(-t * 4.2) * 0.34
    elif kind in ("pop_ui", "shutter_click", "tick_beat"):
        n = int(0.08 * SR)
        t = np.arange(n, dtype=np.float32) / float(SR)
        f0 = 880.0 if kind == "pop_ui" else 1320.0 if kind == "shutter_click" else 1050.0
        sig = np.sin(2.0 * np.pi * f0 * np.exp(-t * 24.0) * t) * np.exp(-t * 42.0) * 0.22
    elif kind == "boing_comic":
        n = int(0.22 * SR)
        t = np.arange(n, dtype=np.float32) / float(SR)
        sig = np.sin(2.0 * np.pi * (220.0 + 180.0 * np.sin(t * 22.0)) * t) * np.exp(-t * 10.0) * 0.18
    elif kind == "scratch_record":
        n = int(0.18 * SR)
        t = np.arange(n, dtype=np.float32) / float(SR)
        sig = np.sin(2.0 * np.pi * (520.0 - 320.0 * np.sin(t * 38.0)) * t) * np.exp(-t * 9.0) * 0.18
    elif kind == "chime_reveal":
        n = int(0.38 * SR)
        t = np.arange(n, dtype=np.float32) / float(SR)
        sig = (np.sin(2.0 * np.pi * 880.0 * t) + 0.5 * np.sin(2.0 * np.pi * 1318.5 * t)) * np.exp(-t * 6.5) * 0.14
    else:  # boom_sub
        n = int(0.26 * SR)
        t = np.arange(n, dtype=np.float32) / float(SR)
        sig = np.sin(2.0 * np.pi * (58.0 * np.exp(-t * 3.5) + 34.0) * t) * np.exp(-t * 7.0) * 0.36
    return np.column_stack([sig, sig]).astype(np.float32)


def build_hindi_context_audio(
    lines: List[Dict[str, Any]],
    out_wav: Path,
    out_mp3: Path | None = None,
) -> Tuple[Path, List[Dict[str, Any]], float]:
    """
    Synthesize Devanagari Hindi dialogue with per-line context pitch/loudness dynamics,
    voice-ducked rhythmic beat + room tone, and crisp transition SFX.
    """
    segments: List[Tuple[np.ndarray, float]] = []
    timeline: List[Dict[str, Any]] = []
    cursor = 0.0

    for item in lines:
        spk = item.get("speaker", "rohan")
        ctx_mode = item.get("context", "calm_smooth")
        dyn = CONTEXT_DYNAMICS.get(ctx_mode, CONTEXT_DYNAMICS["calm_smooth"])
        clean_txt, emo_key, emo_spec = parse_emotion_script(item["text"])
        v_cfg = HINDI_VOICES.get(spk, HINDI_VOICES["rohan"])
        v_pros = compute_voice_prosody(v_cfg, emo_spec)
        pitch = _shift_hz(v_pros["pitch"], dyn["pitch_delta"])
        rate = _shift_pct(v_pros["rate"], dyn["rate_delta"])

        pcm = asyncio.run(_tts_pcm(clean_txt, v_pros["id"], pitch, rate))
        pcm = trim_silence(pcm) * dyn["gain"]
        gap_samples = int(dyn["gap"] * SR)
        padded = np.vstack([pcm, np.zeros((gap_samples, 2), dtype=np.float32)])
        dur = len(padded) / float(SR)
        segments.append((padded, len(pcm) / float(SR)))
        timeline.append({
            **item,
            "clean_text": clean_txt,
            "words": clean_txt.split(),
            "emo": emo_key,
            "voice_id": v_pros["id"],
            "pitch": pitch,
            "rate": rate,
            "start": cursor,
            "dur": dur,
        })
        cursor += dur

    voice_track = np.vstack([s[0] for s in segments]) if segments else np.zeros((SR, 2), dtype=np.float32)
    total_samples = len(voice_track)
    t_arr = np.arange(total_samples, dtype=np.float32) / float(SR)

    # Voice-ducked subtle beat bed + natural studio room tone
    speech_env = np.convolve(np.max(np.abs(voice_track), axis=1), np.ones(2400, dtype=np.float32) / 2400.0, mode="same")
    duck = np.clip(1.0 - speech_env * 2.2, 0.32, 1.0)[:, None]

    phase = t_arr % (60.0 / 124.0)
    kick = np.sin(2.0 * np.pi * (56.0 + 58.0 * np.exp(-phase * 38.0)) * phase) * np.exp(-phase * 20.0) * 0.085
    rng_amb = np.random.default_rng(2026)
    room_hum = np.convolve(rng_amb.normal(0.0, 1.0, total_samples).astype(np.float32), np.ones(19, dtype=np.float32) / 19.0, mode="same") * 0.012
    bed = np.column_stack([kick + room_hum, kick + room_hum]) * duck
    full = voice_track + bed

    # Context-aware transition & reaction SFX
    for i, entry in enumerate(timeline):
        pos = int(entry["start"] * SR)
        sfx_list = list(entry.get("sfx", []))
        if not sfx_list:
            if entry.get("slow_mo"):
                sfx_list = ["slow_mo_warp"]
            elif entry.get("context") == "hook_loud":
                sfx_list = ["whoosh_clean", "boom_sub"]
            elif entry.get("context") == "question_rise":
                sfx_list = ["pop_ui"]
            elif entry.get("context") == "intense_drop":
                sfx_list = ["whoosh_deep", "boom_sub"]
            else:
                sfx_list = ["whoosh_clean"]

        for s_idx, sfx_name in enumerate(sfx_list):
            sfx_pcm = synthesize_sfx(sfx_name, seed=100 + i * 7 + s_idx)
            offset = max(0, pos - int(0.03 * SR) + int(s_idx * 0.05 * SR))
            n = min(len(sfx_pcm), max(0, total_samples - offset))
            if n > 10:
                full[offset : offset + n] += sfx_pcm[:n]

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out_wav), np.clip(full, -0.95, 0.95), SR, subtype="PCM_16")
    if out_mp3 is not None:
        subprocess.run(
            [str(FFMPEG_BIN), "-y", "-i", str(out_wav), "-c:a", "libmp3lame", "-b:a", "192k", str(out_mp3)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
    return out_wav, timeline, total_samples / float(SR)
