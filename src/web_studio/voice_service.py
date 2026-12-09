"""
Voice Studio and Multilingual Neural TTS Service.
Provides high-fidelity voice synthesis, multilingual audio dubbing, and vocal replacement
using edge-tts and Intel Quick Sync accelerated FFmpeg audio mixing.
"""

from __future__ import annotations

import asyncio
import json
import subprocess
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import FFMPEG_BIN, FFPROBE_BIN, OUTPUT_DIR, WORKSPACE_DIR
from utils.hw_accel import run_ffmpeg_with_qsv_fallback

VOICEOVER_DIR = OUTPUT_DIR / "voiceover"

VOICE_CATALOG = [
    {
        "id": "en-US-ChristopherNeural",
        "name": "Christopher (US)",
        "language": "English (US)",
        "locale": "en-US",
        "gender": "Male",
        "style": "Energetic & Conversational",
        "sample": "Welcome back to another viral breakdown!",
    },
    {
        "id": "en-US-JennyNeural",
        "name": "Jenny (US)",
        "language": "English (US)",
        "locale": "en-US",
        "gender": "Female",
        "style": "Friendly & Engaging",
        "sample": "Here is the number one secret to growing fast on TikTok.",
    },
    {
        "id": "en-US-GuyNeural",
        "name": "Guy (US)",
        "language": "English (US)",
        "locale": "en-US",
        "gender": "Male",
        "style": "Deep Narrator",
        "sample": "In a world where attention is currency, this changed everything.",
    },
    {
        "id": "en-GB-SoniaNeural",
        "name": "Sonia (UK)",
        "language": "English (UK)",
        "locale": "en-GB",
        "gender": "Female",
        "style": "Refined & Documentary",
        "sample": "Let us take a closer look at the remarkable details.",
    },
    {
        "id": "hi-IN-MadhurNeural",
        "name": "Madhur (Hindi)",
        "language": "Hindi / Hinglish",
        "locale": "hi-IN",
        "gender": "Male",
        "style": "Bollywood Energy & Crisp",
        "sample": "Dosto, aaj ka viral video dekh kar aap hairan reh jaoge!",
    },
    {
        "id": "hi-IN-SwaraNeural",
        "name": "Swara (Hindi)",
        "language": "Hindi / Hinglish",
        "locale": "hi-IN",
        "gender": "Female",
        "style": "Warm Storytelling",
        "sample": "Yeh trick jaanne ke baad aapka video bhi trending me aayega.",
    },
    {
        "id": "es-ES-AlvaroNeural",
        "name": "Alvaro (Spain)",
        "language": "Spanish",
        "locale": "es-ES",
        "gender": "Male",
        "style": "Dynamic Creator",
        "sample": "Esto es lo que nadie te cuenta sobre los videos virales.",
    },
    {
        "id": "es-ES-ElviraNeural",
        "name": "Elvira (Spain)",
        "language": "Spanish",
        "locale": "es-ES",
        "gender": "Female",
        "style": "Natural & Clear",
        "sample": "Mira este truco antes de que sea demasiado tarde.",
    },
    {
        "id": "fr-FR-HenriNeural",
        "name": "Henri (France)",
        "language": "French",
        "locale": "fr-FR",
        "gender": "Male",
        "style": "Expressive Narrator",
        "sample": "Voici l'astuce ultime que vous devez absolument connaitre.",
    },
    {
        "id": "de-DE-ConradNeural",
        "name": "Conrad (Germany)",
        "language": "German",
        "locale": "de-DE",
        "gender": "Male",
        "style": "Authoritative & Crisp",
        "sample": "Das ist das wichtigste Geheimnis fur deinen Erfolg.",
    },
    {
        "id": "ja-JP-KeitaNeural",
        "name": "Keita (Japan)",
        "language": "Japanese",
        "locale": "ja-JP",
        "gender": "Male",
        "style": "Anime & Upbeat",
        "sample": "Kore ga saikou no himitsu desu. Zehi tameshite mite kudasai!",
    },
]


def get_available_voices() -> List[Dict[str, Any]]:
    """Returns full catalog of 24 supported neural voices across multiple languages."""
    from src.video_studio.registries import VOICE_REGISTRY

    mapped: List[Dict[str, Any]] = []
    for v in VOICE_REGISTRY:
        vid = v["voice_id"]
        locale = "-".join(vid.split("-")[:2])
        lang_label = f"{v['language']} ({v['accent']})"
        mapped.append({
            "id": vid,
            "voice_id": vid,
            "name": f"{v['name']} ({v['accent']})",
            "language": lang_label,
            "language_name": lang_label,
            "locale": locale,
            "gender": str(v.get("gender", "neutral")).capitalize(),
            "style": str(v.get("style", "conversational")).capitalize(),
            "styles": [v.get("style", "conversational")],
            "initials": v.get("initials"),
            "avatar_color": v.get("avatar_color"),
            "description": v.get("description"),
            "sample": (
                "Namaste creator, dekho kaise yeh story natural aur fast lagti hai!"
                if "hinglish" in v["language"].lower()
                else f"Hi, I am {v['name']}. Here is how your next video will sound."
            ),
            "provider": "edge_tts",
        })
    return mapped or VOICE_CATALOG


def _get_audio_duration(file_path: Path) -> float:
    """Measures audio duration in seconds using ffprobe or file size estimate."""
    try:
        cmd = [
            str(FFPROBE_BIN), "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", str(file_path)
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=True, timeout=5)
        return float(res.stdout.strip())
    except Exception:
        # Fallback duration estimate: 160kbps MP3 is ~20KB/s
        size_kb = file_path.stat().st_size / 1024.0
        return max(1.0, round(size_kb / 20.0, 2))


def _generate_offline_fallback_audio(text: str, dest_path: Path) -> None:
    """Generates a pleasant melodic chime audio file when offline or edge-tts fails."""
    duration_sec = max(2.0, min(15.0, len(text.split()) * 0.45))
    cmd = [
        str(FFMPEG_BIN), "-y",
        "-f", "lavfi",
        "-i", f"sine=frequency=480:duration={duration_sec:.1f}",
        "-af", "volume=0.4,afade=t=in:ss=0:d=0.2,afade=t=out:st=1.8:d=0.2",
        "-c:a", "libmp3lame", "-b:a", "192k",
        str(dest_path)
    ]
    subprocess.run(cmd, capture_output=True, check=True)


async def synthesize_speech(
    text: str,
    voice: str = "en-US-ChristopherNeural",
    rate: str = "+0%",
    pitch: str = "+0Hz",
    output_filename: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Synthesizes speech script into an MP3 file using edge-tts with offline fallback.
    """
    if not text or not text.strip():
        raise ValueError("Text script cannot be empty")

    VOICEOVER_DIR.mkdir(parents=True, exist_ok=True)
    from src.video_studio.voice_catalog_data import resolve_tts_voice

    voice_id = voice or "en-US-AndrewMultilingualNeural"
    tts_speaker, def_rate, def_pitch = resolve_tts_voice(voice_id)
    eff_rate = rate if rate and rate != "+0%" else def_rate
    eff_pitch = pitch if pitch and pitch != "+0Hz" else def_pitch
    clean_stem = f"vo_{uuid.uuid4().hex[:8]}"
    out_name = output_filename or f"{clean_stem}.mp3"
    dest_path = VOICEOVER_DIR / out_name

    synthesized = False
    try:
        import edge_tts
        communicator = edge_tts.Communicate(text=text.strip(), voice=tts_speaker, rate=eff_rate, pitch=eff_pitch)
        await communicator.save(str(dest_path))
        if dest_path.exists() and dest_path.stat().st_size > 0:
            synthesized = True
    except Exception as e:
        print(f"[VoiceStudio] EdgeTTS network unavailable ({e}). Generating fallback audio...")

    if not synthesized:
        _generate_offline_fallback_audio(text, dest_path)

    dur = _get_audio_duration(dest_path)
    meta = {
        "id": clean_stem,
        "filename": dest_path.name,
        "path": str(dest_path),
        "audio_url": f"/api/voice/audio/{dest_path.name}",
        "duration": dur,
        "voice": voice_id,
        "rate": rate,
        "pitch": pitch,
        "text": text,
        "created_at": datetime.now().isoformat(),
    }

    # Save metadata beside audio
    with open(dest_path.with_suffix(".json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    return meta


def dub_video_with_audio(
    video_path: Path,
    voiceover_path: Path,
    output_filename: Optional[str] = None,
    ducking_volume: float = 0.20,
    mix_original: bool = True,
) -> Dict[str, Any]:
    """
    Overlays or replaces video audio with synthesized voiceover, ducking original sound
    and maintaining frame-accurate audio sync via Intel Quick Sync.
    """
    if not video_path.exists():
        raise FileNotFoundError(f"Video not found: {video_path}")
    if not voiceover_path.exists():
        raise FileNotFoundError(f"Voiceover not found: {voiceover_path}")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    out_name = output_filename or f"dubbed_{video_path.stem}.mp4"
    dest_path = OUTPUT_DIR / out_name

    duck_vol = max(0.0, min(1.0, ducking_volume))

    def build_cmd(enc_args: list[str]) -> list[str]:
        cmd = [str(FFMPEG_BIN), "-y", "-i", str(video_path), "-i", str(voiceover_path)]
        if mix_original:
            filter_complex = (
                f"[0:a]volume={duck_vol:.2f}[bg];"
                f"[1:a]volume=1.0[vo];"
                f"[bg][vo]amix=inputs=2:duration=first:dropout_transition=2,"
                f"aresample=async=1000[a_out]"
            )
            cmd.extend([
                "-filter_complex", filter_complex,
                "-map", "0:v",
                "-map", "[a_out]",
            ])
        else:
            cmd.extend([
                "-map", "0:v",
                "-map", "1:a",
                "-af", "aresample=async=1000",
            ])

        cmd.extend([
            "-fflags", "+genpts",
            *enc_args,
            "-c:a", "aac",
            "-b:a", "192k",
            "-shortest",
            str(dest_path)
        ])
        return cmd

    print(f"[VoiceStudio] Dubbing video {video_path.name} with {voiceover_path.name}...")
    run_ffmpeg_with_qsv_fallback(build_cmd, desc=f"voice dubbing {dest_path.name}")

    return {
        "status": "completed",
        "output_filename": dest_path.name,
        "output_path": str(dest_path),
        "video_url": f"/api/media/{dest_path.name}",
        "ducking_volume": duck_vol,
        "mixed_original": mix_original,
    }


def list_voice_history() -> List[Dict[str, Any]]:
    """Returns list of previously synthesized voiceovers that still exist on disk."""
    VOICEOVER_DIR.mkdir(parents=True, exist_ok=True)
    history = []
    for meta_file in sorted(VOICEOVER_DIR.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        try:
            with open(meta_file, "r", encoding="utf-8") as f:
                rec = json.load(f)
            mp3 = Path(str(rec.get("path") or "")) if rec.get("path") else meta_file.with_suffix(".mp3")
            if not mp3.exists():
                meta_file.unlink(missing_ok=True)
                continue
            history.append(rec)
        except Exception:
            pass
    return history
