"""
Meme Audio & Sound Design Enhancer for YouTube Shorts.
Injects viral sound effects (bass drops, punches, whooshes, meme laughs)
at chat velocity climax timestamps and masters audio to -14 LUFS.
"""

import subprocess
from pathlib import Path
from typing import List, Optional
from src.config import ASSETS_DIR, FFMPEG_BIN


def get_sfx_path(sfx_name: str) -> Optional[Path]:
    """Finds matching sound effect file in assets/sfx directory."""
    sfx_dir = ASSETS_DIR / "sfx"
    candidates = [
        sfx_dir / f"{sfx_name}.wav",
        sfx_dir / f"{sfx_name}.mp3",
    ]
    for c in candidates:
        if c.exists():
            return c
    return None


def enhance_audio_with_meme_sfx(
    input_video: Path,
    output_video: Path,
    spike_keywords: List[str],
    sfx_timestamps: Optional[List[float]] = None
) -> Path:
    """
    Masters audio with warmth EQ and overlays context-aware meme SFX.

    Args:
        input_video: Input video with original stream audio.
        output_video: Destination MP4.
        spike_keywords: Chat spike triggers to determine SFX type.
        sfx_timestamps: Timestamps (seconds) where SFX should trigger.

    Returns:
        Path to audio-enhanced video.
    """
    output_video.parent.mkdir(parents=True, exist_ok=True)
    text_corpus = " ".join([k.lower() for k in spike_keywords])

    # Select appropriate SFX based on emotional triggers in chat
    if any(k in text_corpus for k in ["lmao", "lol", "haha", "xd"]):
        chosen_sfx = get_sfx_path("laughter")
    elif any(k in text_corpus for k in ["wtf", "omg", "hacker", "clutch", "insane"]):
        chosen_sfx = get_sfx_path("bass_drop")
    elif any(k in text_corpus for k in ["punch", "hit", "dead", "rip", "wasted"]):
        chosen_sfx = get_sfx_path("punch")
    else:
        chosen_sfx = get_sfx_path("whoosh")

    # If no timestamps provided, place one at t=1.0s (hook transition)
    timestamps = sfx_timestamps if sfx_timestamps else [1.2]

    # If no SFX file exists, fallback to standard warmth mastering
    if not chosen_sfx or not chosen_sfx.exists():
        af_master = (
            "acompressor=threshold=-18dB:ratio=3:attack=5:release=50,"
            "equalizer=f=120:width_type=o:width=1:g=2.5,"
            "loudnorm=I=-14:TP=-1.5:LRA=11"
        )
        cmd = [
            str(FFMPEG_BIN), "-y",
            "-i", str(input_video),
            "-c:v", "copy",
            "-af", af_master,
            "-c:a", "aac", "-b:a", "192k",
            str(output_video)
        ]
        try:
            subprocess.run(cmd, capture_output=True, timeout=60)
        except Exception:
            pass
        return output_video if output_video.exists() else input_video

    # Build audio filter with delayed SFX overlay
    sfx_delay_ms = int(timestamps[0] * 1000)
    filter_complex = (
        f"[1:a]adelay={sfx_delay_ms}|{sfx_delay_ms},volume=0.85[sfx];"
        f"[0:a][sfx]amix=inputs=2:duration=first:dropout_transition=2,"
        f"acompressor=threshold=-18dB:ratio=3:attack=5:release=50,"
        f"loudnorm=I=-14:TP=-1.5:LRA=11[aout]"
    )

    cmd = [
        str(FFMPEG_BIN), "-y",
        "-i", str(input_video),
        "-i", str(chosen_sfx),
        "-map", "0:v",
        "-map", "[aout]",
        "-c:v", "copy",
        "-filter_complex", filter_complex,
        "-c:a", "aac",
        "-b:a", "192k",
        str(output_video)
    ]

    try:
        res = subprocess.run(cmd, capture_output=True, timeout=90)
        if res.returncode != 0:
            print(f"[!] Audio enhance notice: {res.stderr.decode('utf-8', errors='ignore')[-200:]}")
    except Exception as e:
        print(f"[!] Audio enhance error: {e}")

    return output_video if output_video.exists() else input_video
