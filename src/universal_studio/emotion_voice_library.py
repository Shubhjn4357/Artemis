"""
Multi-Voice Pool (12 EN/HI Male & Female) & Full [emotion] Animation/Camera Library.
Parses inline script tags like "he is crying[cry]" to drive TTS prosody,
3D/2D character facial expressions, skeletal clips, camera views, and motion FX.
"""

from __future__ import annotations

import random
import re
from typing import Any, Dict, List, Tuple

VOICE_POOL: List[Dict[str, str]] = [
    # English Male (3)
    {"id": "en-US-GuyNeural", "lang": "en", "gender": "male", "style": "energetic_narrator", "base_pitch": "+0Hz", "base_rate": "+6%"},
    {"id": "en-US-AndrewNeural", "lang": "en", "gender": "male", "style": "deep_cinematic", "base_pitch": "-3Hz", "base_rate": "+2%"},
    {"id": "en-GB-RyanNeural", "lang": "en", "gender": "male", "style": "british_documentary", "base_pitch": "-1Hz", "base_rate": "+4%"},
    # English Female (3)
    {"id": "en-US-JennyNeural", "lang": "en", "gender": "female", "style": "bright_explainer", "base_pitch": "+1Hz", "base_rate": "+6%"},
    {"id": "en-US-AriaNeural", "lang": "en", "gender": "female", "style": "dramatic_story", "base_pitch": "+0Hz", "base_rate": "+5%"},
    {"id": "en-GB-SoniaNeural", "lang": "en", "gender": "female", "style": "crisp_analyst", "base_pitch": "+1Hz", "base_rate": "+4%"},
    # Hindi / Hinglish Male (3)
    {"id": "hi-IN-MadhurNeural", "lang": "hinglish", "gender": "male", "style": "hinglish_host", "base_pitch": "+2Hz", "base_rate": "+8%"},
    {"id": "en-IN-PrabhatNeural", "lang": "hinglish", "gender": "male", "style": "indian_tech_pro", "base_pitch": "+0Hz", "base_rate": "+6%"},
    {"id": "hi-IN-MadhurNeural", "lang": "hinglish", "gender": "male", "style": "deep_story_hindi", "base_pitch": "-4Hz", "base_rate": "+3%"},
    # Hindi / Hinglish Female (3)
    {"id": "hi-IN-SwaraNeural", "lang": "hinglish", "gender": "female", "style": "hinglish_creator", "base_pitch": "+2Hz", "base_rate": "+8%"},
    {"id": "en-IN-NeerjaNeural", "lang": "hinglish", "gender": "female", "style": "indian_explainer", "base_pitch": "+1Hz", "base_rate": "+6%"},
    {"id": "hi-IN-SwaraNeural", "lang": "hinglish", "gender": "female", "style": "dramatic_hindi", "base_pitch": "-2Hz", "base_rate": "+4%"},
]

EMOTION_LIBRARY: Dict[str, Dict[str, Any]] = {
    "cry": {
        "actor_emotion": "sad", "clip": "cry_slump", "pose": "sad",
        "pitch_delta_hz": -4, "rate_delta_pct": -10,
        "camera_preset": "hero_close", "camera_motion": "slow_push_in", "fx": "vignette_pulse",
    },
    "shock": {
        "actor_emotion": "surprised", "clip": "shock_recoil", "pose": "surprised",
        "pitch_delta_hz": 6, "rate_delta_pct": 12,
        "camera_preset": "hero_close", "camera_motion": "whip_zoom_in", "fx": "flash_shake",
    },
    "excited": {
        "actor_emotion": "happy", "clip": "jump_cheer", "pose": "wave",
        "pitch_delta_hz": 5, "rate_delta_pct": 14,
        "camera_preset": "medium", "camera_motion": "dynamic_orbit", "fx": "punch_in",
    },
    "happy": {
        "actor_emotion": "happy", "clip": "wave", "pose": "happy",
        "pitch_delta_hz": 3, "rate_delta_pct": 8,
        "camera_preset": "medium", "camera_motion": "smooth_pan", "fx": "none",
    },
    "laugh": {
        "actor_emotion": "happy", "clip": "laugh_bounce", "pose": "happy",
        "pitch_delta_hz": 4, "rate_delta_pct": 10,
        "camera_preset": "medium", "camera_motion": "bounce_track", "fx": "punch_in",
    },
    "angry": {
        "actor_emotion": "angry", "clip": "angry_point", "pose": "point",
        "pitch_delta_hz": -3, "rate_delta_pct": 14,
        "camera_preset": "low_angle", "camera_motion": "fast_dolly_in", "fx": "shake_impact",
    },
    "fear": {
        "actor_emotion": "surprised", "clip": "cower_shake", "pose": "confused",
        "pitch_delta_hz": 4, "rate_delta_pct": 10,
        "camera_preset": "dutch_tilt", "camera_motion": "nervous_handheld", "fx": "flash_shake",
    },
    "curious": {
        "actor_emotion": "curious", "clip": "think_chin", "pose": "confused",
        "pitch_delta_hz": 2, "rate_delta_pct": 4,
        "camera_preset": "over_shoulder", "camera_motion": "orbital_pan", "fx": "none",
    },
    "sad": {
        "actor_emotion": "sad", "clip": "cry_slump", "pose": "sad",
        "pitch_delta_hz": -3, "rate_delta_pct": -8,
        "camera_preset": "wide", "camera_motion": "slow_pull_back", "fx": "none",
    },
    "whisper": {
        "actor_emotion": "curious", "clip": "lean_in", "pose": "idle",
        "pitch_delta_hz": -6, "rate_delta_pct": -12,
        "camera_preset": "extreme_close", "camera_motion": "creep_push_in", "fx": "vignette_pulse",
    },
    "heroic": {
        "actor_emotion": "happy", "clip": "hero_stance", "pose": "point",
        "pitch_delta_hz": -2, "rate_delta_pct": 6,
        "camera_preset": "low_angle", "camera_motion": "hero_orbit", "fx": "punch_in",
    },
    "confused": {
        "actor_emotion": "curious", "clip": "confused", "pose": "confused",
        "pitch_delta_hz": 2, "rate_delta_pct": 0,
        "camera_preset": "overhead_90", "camera_motion": "tilt_reveal", "fx": "none",
    },
    "neutral": {
        "actor_emotion": "curious", "clip": "explain", "pose": "explain",
        "pitch_delta_hz": 0, "rate_delta_pct": 4,
        "camera_preset": "medium", "camera_motion": "smooth_pan", "fx": "none",
    },
}

_EMOTION_TAG_RE = re.compile(r"\[([a-zA-Z_]+)\]")


def pick_random_voice(language: str = "en", gender: str = "any") -> Dict[str, str]:
    """Select a random male/female voice from the 12-voice EN/HI pool."""
    lang_norm = "hinglish" if language.lower() in ("hi", "hindi", "hinglish") else "en"
    candidates = [v for v in VOICE_POOL if v["lang"] == lang_norm]
    if gender in ("male", "female"):
        g_filtered = [v for v in candidates if v["gender"] == gender]
        if g_filtered:
            candidates = g_filtered
    return dict(random.choice(candidates or VOICE_POOL))


def _parse_signed_int(val: str, suffix: str) -> int:
    try:
        return int(val.replace(suffix, "").replace("+", "").strip())
    except Exception:
        return 0


def parse_emotion_script(raw_text: str) -> Tuple[str, str, Dict[str, Any]]:
    """
    Parse inline '[emotion]' markers from script text (e.g., 'he is crying[cry]').
    Returns (clean_spoken_text, emotion_key, emotion_spec).
    """
    tags = [m.group(1).lower() for m in _EMOTION_TAG_RE.finditer(raw_text)]
    primary = next((t for t in tags if t in EMOTION_LIBRARY), "neutral")
    clean = re.sub(r"\s+", " ", _EMOTION_TAG_RE.sub("", raw_text)).strip()
    return clean, primary, dict(EMOTION_LIBRARY[primary])


def compute_voice_prosody(voice: Dict[str, str], emotion_spec: Dict[str, Any]) -> Dict[str, str]:
    """Combine base voice settings with emotion pitch/rate deltas for Edge-TTS."""
    base_p = _parse_signed_int(voice.get("base_pitch", "+0Hz"), "Hz")
    base_r = _parse_signed_int(voice.get("base_rate", "+0%"), "%")
    p = max(-15, min(15, base_p + int(emotion_spec.get("pitch_delta_hz", 0))))
    r = max(-20, min(25, base_r + int(emotion_spec.get("rate_delta_pct", 0))))
    return {
        "id": voice["id"],
        "pitch": f"{p:+d}Hz",
        "rate": f"{r:+d}%",
    }
