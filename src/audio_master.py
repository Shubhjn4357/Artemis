"""
Audio Denoising & Vocal Mastering module.
Blends 80% neural/spectral denoised signal with 20% dry signal to keep warmth,
followed by an FFmpeg broadcast vocal chain (80Hz high-pass, 3kHz presence EQ,
dynamic compressor, and EBU R128 loudnorm).
"""

import os
import subprocess
from pathlib import Path
import numpy as np
import soundfile as sf

from src.config import WORKSPACE_DIR, get_ffmpeg_paths


def extract_wav(video_path: Path, output_wav: Path, sample_rate: int = 48000) -> Path:
    """
    Extracts raw WAV audio from video file at specified sample rate.
    
    Args:
        video_path: Input video file path.
        output_wav: Path for the extracted WAV audio.
        sample_rate: Target sample rate in Hz (default: 48000).
        
    Returns:
        Path: Path to extracted WAV file.
    """
    ffmpeg_bin, _ = get_ffmpeg_paths()
    cmd = [
        ffmpeg_bin,
        "-y",
        "-i", str(video_path),
        "-vn",
        "-acodec", "pcm_s16le",
        "-ar", str(sample_rate),
        "-ac", "2",
        str(output_wav),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"WAV extraction failed:\n{res.stderr[-400:]}")
    return output_wav


def denoise_audio_blend(wav_path: Path, output_wav: Path, denoise_blend: float = 0.8) -> Path:
    """
    Denoises audio using neural or spectral suppression and blends with dry signal.
    Formula: output = denoise_blend * wet + (1.0 - denoise_blend) * dry.
    Preserves vocal warmth and prevents robotic artifacts.
    
    Args:
        wav_path: Input WAV file.
        output_wav: Destination for blended WAV.
        denoise_blend: Ratio of denoised signal (0.8 = 80% wet, 20% dry).
        
    Returns:
        Path: Path to blended denoised audio file.
    """
    audio_data, sample_rate = sf.read(str(wav_path))
    dry = audio_data.copy()

    # Attempt DeepFilterNet first
    denoised = None
    try:
        from df.enhance import enhance, init_df
        print("[AudioMaster] Running DeepFilterNet neural denoiser...")
        model, df_state, _ = init_df()
        # DeepFilterNet expects float32 tensor
        import torch
        audio_tensor = torch.from_numpy(audio_data.T if audio_data.ndim > 1 else audio_data).float()
        enhanced_tensor = enhance(model, df_state, audio_tensor)
        denoised = enhanced_tensor.cpu().numpy()
        if denoised.ndim > 1:
            denoised = denoised.T
    except Exception:
        # High quality spectral gating via noisereduce
        print("[AudioMaster] Running spectral suppression denoiser...")
        import noisereduce as nr
        if audio_data.ndim == 2:
            denoised = np.zeros_like(audio_data)
            for ch in range(audio_data.shape[1]):
                denoised[:, ch] = nr.reduce_noise(
                    y=audio_data[:, ch],
                    sr=sample_rate,
                    prop_decrease=0.85,
                    stationary=False
                )
        else:
            denoised = nr.reduce_noise(
                y=audio_data,
                sr=sample_rate,
                prop_decrease=0.85,
                stationary=False
            )

    # 80% wet / 20% dry blend
    blended = (denoise_blend * denoised) + ((1.0 - denoise_blend) * dry)
    # Clip to avoid digital clipping
    blended = np.clip(blended, -1.0, 1.0)
    sf.write(str(output_wav), blended, sample_rate, subtype="PCM_16")
    return output_wav


def apply_broadcast_vocal_chain(input_wav: Path, output_wav: Path) -> Path:
    """
    Applies FFmpeg broadcast vocal mastering filters:
    1. 80Hz high-pass filter (cuts air conditioner / fan / room rumble)
    2. 3kHz presence EQ boost (clarity and vocal bite)
    3. acompressor (dynamic speech leveling)
    4. EBU R128 loudness normalization (I=-16, TP=-1.5, LRA=11)
    
    Args:
        input_wav: Path to source WAV.
        output_wav: Path to mastered output WAV.
        
    Returns:
        Path: Path to mastered WAV file.
    """
    ffmpeg_bin, _ = get_ffmpeg_paths()
    vocal_filter = (
        "highpass=f=80,"
        "equalizer=f=3000:t=q:w=1.5:g=3.0,"
        "acompressor=threshold=-18dB:ratio=3:attack=20:release=250:makeup=2dB,"
        "loudnorm=I=-16:TP=-1.5:LRA=11"
    )

    cmd = [
        ffmpeg_bin,
        "-y",
        "-i", str(input_wav),
        "-af", vocal_filter,
        "-ar", "48000",
        str(output_wav),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Vocal mastering filter failed:\n{res.stderr[-400:]}")
    return output_wav


def master_audio(video_path: Path, enable_denoise: bool = True) -> tuple[Path, Path]:
    """
    Master pipeline: extracts audio, optionally denoises with 80/20 warmth blend,
    runs broadcast mastering chain, and muxes into a mastered video.
    
    Args:
        video_path: Source MP4 video.
        enable_denoise: Whether to run noise suppression.
        
    Returns:
        tuple[Path, Path]: (mastered_video_path, mastered_wav_path)
    """
    ffmpeg_bin, _ = get_ffmpeg_paths()
    raw_wav = WORKSPACE_DIR / "temp_raw_audio.wav"
    denoised_wav = WORKSPACE_DIR / "temp_denoised_audio.wav"
    mastered_wav = WORKSPACE_DIR / "temp_mastered_audio.wav"
    mastered_video = WORKSPACE_DIR / "temp_audio_mastered.mp4"

    print("[AudioMaster] Extracting audio stream...")
    extract_wav(video_path, raw_wav)

    if enable_denoise:
        print("[AudioMaster] Applying 80/20 denoising blend...")
        denoise_audio_blend(raw_wav, denoised_wav, denoise_blend=0.8)
        intermediate_wav = denoised_wav
    else:
        intermediate_wav = raw_wav

    print("[AudioMaster] Chaining broadcast vocal mastering (80Hz highpass, 3kHz EQ, compressor, R128)...")
    apply_broadcast_vocal_chain(intermediate_wav, mastered_wav)

    # Mux mastered audio with original video stream
    print("[AudioMaster] Muxing mastered audio back to video...")
    cmd = [
        ffmpeg_bin,
        "-y",
        "-i", str(video_path),
        "-i", str(mastered_wav),
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-c:v", "copy",
        "-c:a", "aac",
        "-b:a", "192k",
        "-shortest",
        str(mastered_video),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Muxing mastered audio failed:\n{res.stderr[-400:]}")

    return mastered_video, mastered_wav
