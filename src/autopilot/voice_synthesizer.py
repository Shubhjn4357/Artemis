"""
Natural Human Neural Voiceover Synthesizer for NEXUS Viral Autopilot.
Supports English and Hinglish using free edge-tts neural voices with offline fallback.
"""

from __future__ import annotations

import asyncio
import re
import subprocess
import threading
import warnings
from pathlib import Path
from typing import Any, Dict, List

from src.config import get_ffmpeg_paths

_KOKORO_LOCK = threading.Lock()
_KOKORO_PIPELINES: Dict[str, Any] = {}

HINGLISH_MARKERS = {
    "kya", "hai", "hain", "nahi", "aur", "lekin", "kyunki", "bhai", "dost",
    "samjho", "dekho", "aaj", "hum", "kaise", "kyu", "matlab", "bhi", "toh",
}


def detect_narration_language(text: str, preferred_languages: List[str] | None = None) -> str:
    """Detects whether narration should use Hinglish or English neural voice based on actual script text."""
    words = set(re.findall(r"[a-zA-Z]+", text.lower()))
    if words & HINGLISH_MARKERS:
        return "hinglish"
    if preferred_languages and any("hinglish" in l.lower() or "hindi" in l.lower() for l in preferred_languages):
        return "en-in"
    return "english"


def select_neural_voice(language: str) -> str:
    if language == "hinglish":
        return "hi-IN-MadhurNeural"
    if language == "en-in":
        return "en-IN-NeerjaNeural"
    return "en-US-AndrewMultilingualNeural"


def _get_kokoro_pipeline(lang_code: str) -> Any:
    """Return a cached Kokoro KPipeline instance for the given language code."""
    with _KOKORO_LOCK:
        cached = _KOKORO_PIPELINES.get(lang_code)
        if cached is not None:
            return cached
        with warnings.catch_warnings():
            warnings.filterwarnings(
                "ignore",
                message=r".*dropout option adds dropout after all but last recurrent layer.*",
                category=UserWarning,
            )
            warnings.filterwarnings(
                "ignore",
                message=r".*torch\.nn\.utils\.weight_norm.*is deprecated.*",
                category=FutureWarning,
            )
            from kokoro import KPipeline

            try:
                pipeline = KPipeline(lang_code=lang_code, repo_id="hexgrad/Kokoro-82M")
            except TypeError:
                pipeline = KPipeline(lang_code=lang_code)
        _KOKORO_PIPELINES[lang_code] = pipeline
        return pipeline


def _synthesize_kokoro(text: str, language: str, out_audio_path: Path) -> bool:
    """Synthesize speech using Kokoro local neural TTS (default when installed)."""
    raw_wav = out_audio_path.with_suffix(".kokoro.wav")
    try:
        import numpy as np
        import soundfile as sf

        lang_code = "h" if language == "hinglish" else "a"
        voice = "hm_omega" if language == "hinglish" else "am_michael"
        pipeline = _get_kokoro_pipeline(lang_code)
        chunks = [audio for _, _, audio in pipeline(text, voice=voice, speed=1.18)]
        if not chunks:
            return False
        wav = np.concatenate(chunks)
        sf.write(str(raw_wav), wav, 24000)
        ffmpeg_cmd, _ = get_ffmpeg_paths()
        subprocess.run(
            [
                ffmpeg_cmd, "-y", "-i", str(raw_wav),
                "-af", "asetrate=24000*1.08,aresample=24000,atempo=0.9259",
                "-ac", "2", "-ar", "44100", str(out_audio_path),
            ],
            capture_output=True,
            check=True,
            timeout=30,
        )
        return out_audio_path.exists() and out_audio_path.stat().st_size > 1024
    except Exception:
        return False
    finally:
        raw_wav.unlink(missing_ok=True)


async def _synthesize_edge_tts(text: str, voice: str, out_mp3: Path) -> None:
    import edge_tts
    from src.video_studio.voice_catalog_data import resolve_tts_voice

    speaker, rate, pitch = resolve_tts_voice(voice)
    if rate in ("+0%", "+2%", "0%"):
        rate = "+16%"
    if pitch in ("+0Hz", "0Hz"):
        pitch = "+6Hz"
    communicate = edge_tts.Communicate(text=text, voice=speaker, rate=rate, pitch=pitch)
    await communicate.save(str(out_mp3))


def synthesize_story_voiceover(
    story_plan: Dict[str, Any],
    out_audio_path: Path,
    preferred_languages: List[str] | None = None,
) -> Dict[str, Any]:
    """Synthesizes a natural human voiceover track for the full StoryPlan."""
    scenes = story_plan.get("scenes", [])
    full_script = " ".join(str(s.get("narration", "")).strip() for s in scenes if s.get("narration")).strip()
    if not full_script:
        full_script = str(story_plan.get("winning_hook") or story_plan.get("topic") or "Welcome to Artemis Studio.")

    lang = detect_narration_language(full_script, preferred_languages)
    explicit_voice = str(story_plan.get("voice_id") or "").strip()
    voice = explicit_voice if (explicit_voice and explicit_voice.lower() != "auto") else select_neural_voice(lang)
    out_audio_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_mp3 = out_audio_path.with_suffix(".mp3")

    if _synthesize_kokoro(full_script, lang, out_audio_path):
        return {
            "ok": True,
            "voice": "kokoro:" + ("hm_omega" if lang == "hinglish" else "am_michael"),
            "language": lang,
            "audio_path": str(out_audio_path),
            "fallback": False,
        }

    if scenes and any(s.get("delivery") for s in scenes):
        try:
            from src.reference_engine.natural_narration import synthesize_natural_narration
            from src.reference_engine.schemas import DeliveryDirection

            beats = [
                {
                    "line": str(s.get("narration", "")).strip(),
                    "delivery": DeliveryDirection.model_validate(s["delivery"]),
                }
                for s in scenes
                if s.get("narration")
            ]
            if beats:
                nat_res = synthesize_natural_narration(
                    beats,
                    out_audio_path,
                    hinglish=(lang in ("hinglish", "en-in")),
                    voice_override=voice,
                )
                if nat_res.get("ok") and out_audio_path.exists():
                    return {
                        "ok": True,
                        "voice": nat_res.get("voice_id", voice),
                        "language": lang,
                        "audio_path": str(out_audio_path),
                        "fallback": False,
                        "natural_pacing": True,
                    }
        except Exception:
            pass

    try:
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            loop = None

        if loop and loop.is_running():
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
                pool.submit(lambda: asyncio.run(_synthesize_edge_tts(full_script, voice, tmp_mp3))).result(timeout=30)
        else:
            asyncio.run(_synthesize_edge_tts(full_script, voice, tmp_mp3))

        if tmp_mp3.exists() and tmp_mp3.stat().st_size > 1024:
            ffmpeg_cmd, _ = get_ffmpeg_paths()
            subprocess.run(
                [ffmpeg_cmd, "-y", "-i", str(tmp_mp3), "-ac", "2", "-ar", "44100", str(out_audio_path)],
                capture_output=True,
                check=True,
                timeout=30,
            )
            return {"ok": True, "voice": voice, "language": lang, "audio_path": str(out_audio_path), "fallback": False}
    except Exception:
        pass

    # Safe offline fallback (ambient bed)
    ffmpeg_cmd, _ = get_ffmpeg_paths()
    dur = max(5.0, float(story_plan.get("total_duration_sec", 30.0)))
    subprocess.run(
        [
            ffmpeg_cmd,
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"anullsrc=r=44100:cl=stereo:d={dur:.2f}",
            str(out_audio_path),
        ],
        capture_output=True,
        check=True,
        timeout=20,
    )
    return {"ok": True, "voice": voice, "language": lang, "audio_path": str(out_audio_path), "fallback": True}
