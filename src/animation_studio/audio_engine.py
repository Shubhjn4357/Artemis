"""
Neural Multi-Voice Dialogue Engine + Audio Mastering Mixer.
Synthesizes distinct locked neural voices (ARI, YOUNG_ARI, MIRA, LEENA, ARI_VO)
via edge-tts, computes frame-level lip-sync envelopes, and mixes stereo scene audio.
"""

from __future__ import annotations

import asyncio
import hashlib
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np
import soundfile as sf

from src.animation_studio import ANIMATION_WORKSPACE_DIR
from src.animation_studio.sfx_synth import SR, synth_piano_score, synth_sfx_event
from src.config import FFMPEG_BIN

AUDIO_CACHE_DIR = ANIMATION_WORKSPACE_DIR / "audio_cache"
SCENE_AUDIO_DIR = ANIMATION_WORKSPACE_DIR / "scene_audio"
AUDIO_CACHE_DIR.mkdir(parents=True, exist_ok=True)
SCENE_AUDIO_DIR.mkdir(parents=True, exist_ok=True)


async def _synthesize_line_mp3(text: str, voice_cfg: Dict[str, str], out_mp3: Path) -> Path:
    import edge_tts

    comm = edge_tts.Communicate(
        text=text,
        voice=voice_cfg.get("id", "en-US-AndrewNeural"),
        rate=voice_cfg.get("rate", "+0%"),
        pitch=voice_cfg.get("pitch", "+0Hz"),
    )
    await comm.save(str(out_mp3))
    return out_mp3


def _ensure_dialogue_wav(char_id: str, text: str, bible: Dict[str, Any]) -> Tuple[np.ndarray, float]:
    """Synthesizes and caches a dialogue line as 48kHz mono PCM array + duration."""
    key = hashlib.sha256(f"{char_id}:{text}".encode("utf-8")).hexdigest()[:14]
    mp3_path = AUDIO_CACHE_DIR / f"dlg_{char_id}_{key}.mp3"
    wav_path = AUDIO_CACHE_DIR / f"dlg_{char_id}_{key}.wav"

    if not wav_path.exists():
        char_lookup = "ARI" if char_id == "ARI_VO" else char_id
        spec = bible["characters"].get(char_lookup) or next(iter(bible["characters"].values()))
        vcfg = spec.get("ari_vo_voice") if char_id == "ARI_VO" else spec["voice"]

        if not mp3_path.exists() or mp3_path.stat().st_size < 200:
            try:
                spoken = "Mhm?" if text.strip().lower().startswith("hmm") else text
                asyncio.run(_synthesize_line_mp3(spoken, vcfg, mp3_path))
            except Exception as exc:
                print(f"[AudioEngine] edge-tts notice ({char_id}): {exc}")

        if mp3_path.exists() and mp3_path.stat().st_size > 200:
            subprocess.run(
                [str(FFMPEG_BIN), "-y", "-i", str(mp3_path), "-ar", str(SR), "-ac", "1", str(wav_path)],
                capture_output=True,
                check=True,
            )
        else:
            # Clean gentle tone placeholder only if offline completely
            dur_fb = max(1.0, len(text.split()) * 0.35)
            fb = np.zeros(int(dur_fb * SR), dtype=np.float32)
            sf.write(str(wav_path), fb, SR)

    data, file_sr = sf.read(str(wav_path), dtype="float32")
    if data.ndim > 1:
        data = data.mean(axis=1)
    return data, len(data) / float(file_sr)


def build_scene_audio_and_lipsync(
    scene: Dict[str, Any],
    bible: Dict[str, Any],
    fps: int = 24,
) -> Dict[str, Any]:
    """
    Mixes felt-piano score, dialogue lines, and foley SFX for one screenplay scene.
    Returns wav_path + frame-indexed dialogue cue table and speech amplitude envelopes.
    """
    sid = scene["scene_id"]
    dur = float(scene["duration_sec"])
    n_samples = int(dur * SR)

    # Mood-matched underscore
    score_mood = "warm" if sid in ("scene_10", "scene_11", "scene_12") else "mystery"
    mix = np.zeros((n_samples, 2), dtype=np.float32)

    # Prologue/title stay sparse; narrative scenes get atmospheric felt-piano score
    if sid != "scene_01":
        mix += synth_piano_score(dur, mood=score_mood) * 0.55

    # Continuous light rain bed for exterior rainy scenes
    if sid in ("scene_01", "scene_04", "scene_07", "scene_08"):
        mix += synth_sfx_event("rain_steady", dur=dur, seed=hash(sid) & 0xFFFF) * 0.65

    dialogue_timeline: List[Dict[str, Any]] = []
    speech_envelope = np.zeros(int(dur * fps) + 4, dtype=np.float32)
    scene_start = float(scene["start_sec"])

    for shot in scene["shots"]:
        shot_offset = float(shot["start_sec"]) - scene_start

        # Overlay SFX
        for idx, sfx in enumerate(shot.get("sfx", [])):
            at = shot_offset + float(sfx.get("at", 0.0))
            sdur = float(sfx.get("dur", 2.2))
            arr = synth_sfx_event(sfx["type"], dur=sdur, seed=(idx + 17) * 31)
            i0 = max(0, int(at * SR))
            end = min(n_samples, i0 + len(arr))
            if end > i0:
                mix[i0:end] += arr[: end - i0]

        # Overlay Neural Voice Dialogue & extract 24fps lip-sync RMS envelope
        for dlg in shot.get("dialogue", []):
            pcm, line_dur = _ensure_dialogue_wav(dlg["char"], dlg["text"], bible)
            at_scene = shot_offset + float(dlg.get("at", 0.0))
            i0 = max(0, int(at_scene * SR))
            end = min(n_samples, i0 + len(pcm))
            if end > i0:
                seg = pcm[: end - i0] * 1.15
                # Slight stereo gentle center duck of background score during speech
                mix[i0:end] *= 0.45
                mix[i0:end, 0] += seg
                mix[i0:end, 1] += seg

            # Populate 24fps mouth-open envelope
            f0 = int(at_scene * fps)
            samples_per_frame = SR // fps
            n_frames = max(1, int(line_dur * fps))
            for k in range(n_frames):
                s_start = k * samples_per_frame
                s_end = min(len(pcm), s_start + samples_per_frame)
                if s_end > s_start and (f0 + k) < len(speech_envelope):
                    rms = float(np.sqrt(np.mean(pcm[s_start:s_end] ** 2)))
                    speech_envelope[f0 + k] = min(1.0, rms * 8.5)

            dialogue_timeline.append({
                "shot_id": shot["id"],
                "char": dlg["char"],
                "text": dlg["text"],
                "face": dlg.get("face", "neutral"),
                "start_in_shot": float(dlg.get("at", 0.0)),
                "end_in_shot": float(dlg.get("at", 0.0)) + line_dur + 0.35,
            })

    # Soft limiter to eliminate clipping
    peak = float(np.max(np.abs(mix))) if n_samples > 0 else 1.0
    if peak > 0.92:
        mix = mix * (0.90 / peak)

    out_wav = SCENE_AUDIO_DIR / f"{sid}.wav"
    sf.write(str(out_wav), mix, SR, subtype="PCM_16")
    return {
        "scene_id": sid,
        "wav_path": str(out_wav),
        "duration_sec": dur,
        "dialogue_timeline": dialogue_timeline,
        "speech_envelope": [round(float(v), 3) for v in speech_envelope],
    }
