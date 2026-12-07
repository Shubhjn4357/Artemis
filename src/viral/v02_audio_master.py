"""
Stage 2: Broadcast Vocal Mastering & Denoise.
Applies neural/spectral noise suppression blended 80% wet + 20% dry for vocal warmth.
Chains broadcast vocal mastering: 80Hz rumble cut, 3.2kHz presence EQ, compressor, and EBU R128 loudnorm.
Enforces memory cleanup via gc.collect().
"""

import gc
import subprocess
from pathlib import Path
import numpy as np
import soundfile as sf
import noisereduce as nr
from src.config import FFMPEG_BIN, WORKSPACE_DIR


def denoise_audio_80_20(input_wav: Path, output_wav: Path) -> Path:
    """
    Applies noise suppression with an 80% wet / 20% dry blend for natural vocal warmth.
    
    Args:
        input_wav: Path to dry input WAV.
        output_wav: Path to destination denoised WAV.
        
    Returns:
        Path: Denoised WAV file.
    """
    data, sr = sf.read(str(input_wav))
    dry = data.copy()

    # Channel-safe spectral gating to keep memory minimal (<50MB)
    if data.ndim == 2:
        denoised = np.zeros_like(data)
        for ch in range(data.shape[1]):
            denoised[:, ch] = nr.reduce_noise(
                y=data[:, ch],
                sr=sr,
                prop_decrease=0.85,
                stationary=False
            )
    else:
        denoised = nr.reduce_noise(
            y=data,
            sr=sr,
            prop_decrease=0.85,
            stationary=False
        )

    # 80% wet / 20% dry blend
    blended = 0.80 * denoised + 0.20 * dry
    peak = np.max(np.abs(blended))
    if peak > 0:
        blended = (blended / peak) * 0.95

    sf.write(str(output_wav), blended.astype(np.float32), sr, subtype="PCM_16")
    del data, dry, denoised, blended
    gc.collect()
    return output_wav


def master_vocal_chain(
    video_path: Path,
    wav_path: Path,
    enable_denoise: bool = True
) -> tuple[Path, Path]:
    """
    Executes full vocal mastering chain and muxes with video.
    
    Args:
        video_path: Input normalized video.
        wav_path: Input normalized WAV audio.
        enable_denoise: Whether to run noise suppression.
        
    Returns:
        tuple[Path, Path]: (mastered_video_path, mastered_wav_path)
    """
    print("[Stage 2 - Vocal Master] Processing audio chain (80/20 warmth blend + EBU R128)...")
    temp_wav = WORKSPACE_DIR / "temp_denoised.wav"

    if enable_denoise:
        denoised_wav = denoise_audio_80_20(wav_path, temp_wav)
    else:
        denoised_wav = wav_path

    mastered_wav = WORKSPACE_DIR / "mastered_vocal.wav"
    mastered_video = WORKSPACE_DIR / "mastered_video.mp4"

    # FFmpeg broadcast filter graph
    audio_filters = (
        "highpass=f=80,"
        "equalizer=f=3200:t=q:w=1.5:g=3.5,"
        "acompressor=threshold=-18dB:ratio=3.5:attack=15:release=120:makeup=2dB,"
        "loudnorm=I=-16:TP=-1.5:LRA=11"
    )

    # 1. Export mastered WAV
    cmd_wav = [
        str(FFMPEG_BIN), "-y",
        "-i", str(denoised_wav),
        "-af", audio_filters,
        "-ar", "48000",
        "-c:a", "pcm_s16le",
        str(mastered_wav)
    ]
    res_w = subprocess.run(cmd_wav, capture_output=True, text=True)
    if res_w.returncode != 0:
        raise RuntimeError(f"FFmpeg vocal filter chain failed:\n{res_w.stderr}")

    # 2. Mux mastered audio into video
    cmd_mux = [
        str(FFMPEG_BIN), "-y",
        "-i", str(video_path),
        "-i", str(mastered_wav),
        "-map", "0:v:0",
        "-map", "1:a?",
        "-c:v", "copy",
        "-c:a", "aac",
        "-b:a", "192k",
        "-shortest",
        str(mastered_video)
    ]
    res_m = subprocess.run(cmd_mux, capture_output=True, text=True)
    if res_m.returncode != 0:
        raise RuntimeError(f"FFmpeg mastered video mux failed:\n{res_m.stderr}")

    if temp_wav.exists() and temp_wav != wav_path:
        temp_wav.unlink(missing_ok=True)

    gc.collect()
    print(f"[Stage 2 - Vocal Master] Mastered video ready: {mastered_video.name}")
    return mastered_video, mastered_wav
