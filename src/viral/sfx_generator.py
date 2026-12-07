"""
Procedural Audio & SFX Synthesizer.
Generates broadcast-quality 48kHz 16-bit WAV SFX and loopable lo-fi background music:
- whoosh.wav: Dynamic scene transition sweep
- pop.wav: Snappy kinetic sticker/stat pop
- riser.wav: Cold-open viral hook crescendo
- bass_drop.wav: Deep 808 sub-impact on teaser drops
- ding.wav: Accent bell chime for key points
- camera_shutter.wav: Snappy snapshot sound for thumbnail/cards
- lofi_beat.wav: Rhythmic warm lo-fi background bed
"""

from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt


def save_wav(path: Path, data: np.ndarray, sample_rate: int = 48000) -> Path:
    """Saves normalized floating point audio data as 16-bit PCM WAV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    # Peak normalize to -1.0 dBFS
    peak = np.max(np.abs(data))
    if peak > 0:
        data = (data / peak) * 0.89
    sf.write(str(path), data.astype(np.float32), sample_rate, subtype="PCM_16")
    return path


def synthesize_whoosh(sample_rate: int = 48000) -> np.ndarray:
    """Synthesizes an airy dynamic whoosh transition (0.35s)."""
    duration = 0.35
    t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
    # Bandpass filtered white noise swept from 300Hz to 2800Hz to 200Hz
    noise = np.random.normal(0, 1.0, len(t))
    # Gaussian-like amplitude envelope peaked at 65% duration
    env = np.exp(-((t - 0.22) ** 2) / (2 * (0.07 ** 2)))
    # Downward pitch modulated sine layer
    f_sine = 600 * np.exp(-t * 6.0) + 120
    phase = 2 * np.pi * np.cumsum(f_sine) / sample_rate
    sine = np.sin(phase) * 0.35
    # Butterworth bandpass filter
    sos = butter(4, [250, 3200], btype="bandpass", fs=sample_rate, output="sos")
    filtered_noise = sosfilt(sos, noise)
    return (filtered_noise * 0.7 + sine) * env


def synthesize_pop(sample_rate: int = 48000) -> np.ndarray:
    """Synthesizes a short snappy pop for kinetic callout cards (0.08s)."""
    duration = 0.08
    t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
    # Rapid frequency drop: 950Hz down to 140Hz
    freq = 950 * np.exp(-t * 35.0) + 140
    phase = 2 * np.pi * np.cumsum(freq) / sample_rate
    env = np.exp(-t * 45.0)
    return np.sin(phase) * env


def synthesize_riser(sample_rate: int = 48000) -> np.ndarray:
    """Synthesizes a tension-building riser for hook cold-opens (1.8s)."""
    duration = 1.8
    t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
    # Exponential frequency rise from 80Hz to 880Hz
    freq = 80.0 * (11.0 ** (t / duration))
    phase = 2 * np.pi * np.cumsum(freq) / sample_rate
    # Dual detuned oscillators for thickness
    osc1 = np.sin(phase)
    osc2 = np.sin(phase * 1.01) * 0.6
    # Subtle filtered noise building up
    noise = np.random.normal(0, 0.4, len(t))
    sos = butter(2, [300, 4000], btype="bandpass", fs=sample_rate, output="sos")
    filt_noise = sosfilt(sos, noise)
    # Exponential crescendo
    env = (t / duration) ** 2.2
    return (osc1 + osc2 + filt_noise * (t / duration)) * env


def synthesize_bass_drop(sample_rate: int = 48000) -> np.ndarray:
    """Synthesizes a heavy 808 sub-bass drop impact (1.2s)."""
    duration = 1.2
    t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
    # Pitch drop from 135Hz to 40Hz
    freq = 135.0 * np.exp(-t * 4.0) + 38.0
    phase = 2 * np.pi * np.cumsum(freq) / sample_rate
    sine = np.sin(phase)
    # Soft saturation curve
    saturated = np.tanh(sine * 2.2) * 0.7
    env = np.exp(-t * 2.5)
    return saturated * env


def synthesize_ding(sample_rate: int = 48000) -> np.ndarray:
    """Synthesizes a bright sparkling bell chime for key points (1.0s)."""
    duration = 1.0
    t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
    # Bell harmonics: fundamental 1760Hz (A6), 3520Hz, 5280Hz
    h1 = np.sin(2 * np.pi * 1760 * t) * np.exp(-t * 4.0)
    h2 = np.sin(2 * np.pi * 3520 * t) * 0.4 * np.exp(-t * 6.5)
    h3 = np.sin(2 * np.pi * 5280 * t) * 0.2 * np.exp(-t * 9.0)
    return h1 + h2 + h3


def synthesize_camera_shutter(sample_rate: int = 48000) -> np.ndarray:
    """Synthesizes a quick mechanical camera shutter snapshot (0.18s)."""
    duration = 0.18
    t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
    sig = np.zeros_like(t)
    idx1 = int(0.01 * sample_rate)
    len1 = int(0.025 * sample_rate)
    t1 = np.linspace(0, 0.025, len1, endpoint=False)
    sig[idx1:idx1+len1] += np.random.normal(0, 1.0, len1) * np.exp(-t1 * 120.0)
    idx2 = int(0.075 * sample_rate)
    len2 = int(0.04 * sample_rate)
    t2 = np.linspace(0, 0.04, len2, endpoint=False)
    sig[idx2:idx2+len2] += (
        np.random.normal(0, 1.2, len2) * np.exp(-t2 * 80.0) +
        np.sin(2 * np.pi * 420 * t2) * np.exp(-t2 * 60.0) * 0.5
    )
    return sig


def synthesize_laughter(sample_rate: int = 48000) -> np.ndarray:
    """Synthesizes a subtle, warm chuckle burst for comedic cues (0.6s)."""
    duration = 0.6
    t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
    sig = np.zeros_like(t)
    # 3 chuckles at 0.05, 0.22, 0.40
    for burst_t, pitch in [(0.05, 340), (0.22, 380), (0.40, 310)]:
        idx = int(burst_t * sample_rate)
        blen = int(0.12 * sample_rate)
        bt = np.linspace(0, 0.12, blen, endpoint=False)
        voice = (np.sin(2 * np.pi * pitch * bt) + 0.3 * np.sin(2 * np.pi * pitch * 2 * bt)) * np.sin(np.pi * bt / 0.12)
        sig[idx:idx+blen] += voice * 0.6
    return sig


def synthesize_applause_clap(sample_rate: int = 48000) -> np.ndarray:
    """Synthesizes a crisp celebratory hand clap impact (0.35s)."""
    duration = 0.35
    t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
    noise = np.random.normal(0, 1.0, len(t))
    sos = butter(4, [800, 4200], btype="bandpass", fs=sample_rate, output="sos")
    filtered = sosfilt(sos, noise)
    env = np.exp(-t * 22.0)
    return filtered * env * 0.8


def synthesize_punch_impact(sample_rate: int = 48000) -> np.ndarray:
    """Synthesizes a punchy cinematic impact for punchline memes (0.4s)."""
    duration = 0.4
    t = np.linspace(0, duration, int(sample_rate * duration), endpoint=False)
    freq = 180 * np.exp(-t * 18.0) + 45
    phase = 2 * np.pi * np.cumsum(freq) / sample_rate
    sub = np.sin(phase) * np.exp(-t * 9.0)
    transient = np.random.normal(0, 0.5, len(t)) * np.exp(-t * 50.0)
    return (sub * 0.8 + transient * 0.4)


def synthesize_lofi_beat(sample_rate: int = 48000, duration_seconds: float = 8.0) -> np.ndarray:
    """
    Synthesizes a warm, rhythmic 8-second loopable lo-fi background bed (Stereo).
    
    Args:
        sample_rate: Audio sampling frequency (48000).
        duration_seconds: Loop duration in seconds (default 8.0s at 75 BPM).
        
    Returns:
        np.ndarray: Stereo float audio array [samples, 2].
    """
    bpm = 75.0
    beat_dur = 60.0 / bpm  # 0.8s per beat
    total_samples = int(sample_rate * duration_seconds)
    t = np.linspace(0, duration_seconds, total_samples, endpoint=False)

    left = np.zeros(total_samples, dtype=np.float32)
    right = np.zeros(total_samples, dtype=np.float32)

    # 1. Warm Rhodes-style chord progression: Dmaj7 (D4, F#4, A4, C#5), Bm7, Em7, A7
    chords = [
        [293.66, 369.99, 440.00, 554.37],  # Dmaj7
        [246.94, 293.66, 369.99, 440.00],  # Bm7
        [329.63, 392.00, 493.88, 587.33],  # Em7
        [220.00, 277.18, 329.63, 392.00],  # A7
    ]
    chord_dur = duration_seconds / len(chords)

    for i, chord in enumerate(chords):
        t_start = i * chord_dur
        t_end = (i + 1) * chord_dur
        mask = (t >= t_start) & (t < t_end)
        t_local = t[mask] - t_start
        env = np.exp(-t_local * 0.75) * (1.0 - np.exp(-t_local * 40.0))

        chord_tone_l = np.zeros(len(t_local))
        chord_tone_r = np.zeros(len(t_local))
        for note_idx, freq in enumerate(chord):
            # Soft sine with gentle vibrato (4.5Hz)
            vibrato = np.sin(2 * np.pi * 4.5 * t_local) * 1.5
            p_l = 2 * np.pi * (freq + vibrato) * t_local
            p_r = 2 * np.pi * (freq + vibrato + 0.3) * t_local
            chord_tone_l += (np.sin(p_l) + 0.25 * np.sin(2 * p_l)) / len(chord)
            chord_tone_r += (np.sin(p_r) + 0.25 * np.sin(2 * p_r)) / len(chord)

        left[mask] += chord_tone_l * env * 0.45
        right[mask] += chord_tone_r * env * 0.45

    # 2. Rhythmic Lofi Drums (Kick on 1 & 3, Snare on 2 & 4)
    total_beats = int(duration_seconds / beat_dur)
    for b in range(total_beats):
        beat_t = b * beat_dur
        idx = int(beat_t * sample_rate)

        if b % 2 == 0:
            # Soft Kick (60Hz sine sweep)
            kick_len = int(0.18 * sample_rate)
            if idx + kick_len < total_samples:
                tk = np.linspace(0, 0.18, kick_len, endpoint=False)
                k_freq = 110.0 * np.exp(-tk * 28.0) + 42.0
                k_phase = 2 * np.pi * np.cumsum(k_freq) / sample_rate
                kick = np.sin(k_phase) * np.exp(-tk * 16.0) * 0.55
                left[idx:idx+kick_len] += kick
                right[idx:idx+kick_len] += kick
        else:
            # Soft Lo-fi Snare / Rim
            snare_len = int(0.15 * sample_rate)
            if idx + snare_len < total_samples:
                ts = np.linspace(0, 0.15, snare_len, endpoint=False)
                snare_noise = np.random.normal(0, 0.3, snare_len) * np.exp(-ts * 22.0)
                snare_body = np.sin(2 * np.pi * 180 * ts) * np.exp(-ts * 30.0) * 0.35
                left[idx:idx+snare_len] += snare_noise + snare_body
                right[idx:idx+snare_len] += snare_noise + snare_body

    # Combine into stereo
    stereo = np.column_stack((left, right))
    # Soft vinyl texture layer
    vinyl = np.random.normal(0, 0.015, (total_samples, 2))
    stereo += vinyl
    return stereo


def ensure_all_sfx(assets_sfx_dir: Path, assets_music_dir: Path) -> dict[str, Path]:
    """
    Generates and verifies all required starter SFX and background music files.
    
    Args:
        assets_sfx_dir: Directory to save SFX WAV files.
        assets_music_dir: Directory to save background music WAV files.
        
    Returns:
        dict[str, Path]: Mapping of asset keys to file paths.
    """
    assets_sfx_dir.mkdir(parents=True, exist_ok=True)
    assets_music_dir.mkdir(parents=True, exist_ok=True)

    sfx_generators = {
        "whoosh": synthesize_whoosh,
        "pop": synthesize_pop,
        "riser": synthesize_riser,
        "bass_drop": synthesize_bass_drop,
        "ding": synthesize_ding,
        "camera_shutter": synthesize_camera_shutter,
        "laughter": synthesize_laughter,
        "applause_clap": synthesize_applause_clap,
        "punch": synthesize_punch_impact,
    }

    generated_paths = {}

    for name, gen_fn in sfx_generators.items():
        sfx_file = assets_sfx_dir / f"{name}.wav"
        if not sfx_file.exists():
            print(f"[SFXGenerator] Synthesizing '{name}.wav'...")
            data = gen_fn()
            save_wav(sfx_file, data)
        generated_paths[name] = sfx_file

    music_file = assets_music_dir / "lofi_beat.wav"
    if not music_file.exists():
        print("[SFXGenerator] Synthesizing loopable 'lofi_beat.wav'...")
        lofi_data = synthesize_lofi_beat()
        save_wav(music_file, lofi_data)
    generated_paths["music_lofi"] = music_file

    return generated_paths


if __name__ == "__main__":
    sfx_d = Path("assets/sfx")
    mus_d = Path("assets/music")
    res = ensure_all_sfx(sfx_d, mus_d)
    print("All SFX and Music assets generated successfully:")
    for k, v in res.items():
        print(f"  - {k}: {v.resolve()}")
