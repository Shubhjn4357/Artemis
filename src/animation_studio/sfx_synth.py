"""
Procedural Felt-Piano Score & Cinematic Foley Synthesizer.
Generates 48kHz stereo audio beds for rain, knocks, footsteps, cinema projectors,
lightning thunder, water floods, eerie/warm chimes, and emotional piano leitmotifs.
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, lfilter

SR = 48000


def _lp_filter(sig: np.ndarray, cutoff_hz: float) -> np.ndarray:
    b, a = butter(2, min(0.95, cutoff_hz / (SR * 0.5)), btype="low")
    return lfilter(b, a, sig).astype(np.float32)


def _bp_filter(sig: np.ndarray, lo: float, hi: float) -> np.ndarray:
    b, a = butter(2, [max(0.001, lo / (SR * 0.5)), min(0.98, hi / (SR * 0.5))], btype="band")
    return lfilter(b, a, sig).astype(np.float32)


def synth_felt_piano_note(freq: float, dur: float, amp: float = 0.22) -> np.ndarray:
    """Synthesizes a warm felt-piano note with soft hammer attack and natural decay."""
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False, dtype=np.float32)
    env = np.minimum(1.0, t / 0.018) * np.exp(-t * 1.9)
    wave = (
        1.00 * np.sin(2 * np.pi * freq * t)
        + 0.36 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 3.0)
        + 0.12 * np.sin(2 * np.pi * freq * 3.0 * t) * np.exp(-t * 5.0)
    )
    return _lp_filter(wave * env * amp, 1850.0)


def synth_piano_score(dur: float, mood: str = "mystery") -> np.ndarray:
    """Renders an emotional 48kHz stereo felt-piano progression for a scene."""
    n = int(dur * SR)
    buf = np.zeros(n, dtype=np.float32)
    # Frequencies in Hz
    if mood in ("warm", "sunrise", "credits"):
        chords = [
            [293.66, 369.99, 440.00, 587.33],  # D major
            [246.94, 293.66, 369.99, 440.00],  # Bm7
            [196.00, 246.94, 293.66, 440.00],  # Gmaj9
            [220.00, 277.18, 329.63, 440.00],  # A major
        ]
    else:
        chords = [
            [293.66, 349.23, 440.00, 523.25],  # Dm7
            [233.08, 293.66, 349.23, 440.00],  # Bbmaj7
            [261.63, 329.63, 392.00, 493.88],  # Cmaj7
            [220.00, 277.18, 329.63, 440.00],  # A
        ]

    step_sec = 1.65
    pos = 0.0
    step_idx = 0
    while pos < dur - 0.5:
        chord = chords[(step_idx // 4) % len(chords)]
        freq = chord[step_idx % len(chord)]
        note = synth_felt_piano_note(freq, min(3.8, dur - pos), amp=0.14)
        idx = int(pos * SR)
        end = min(n, idx + len(note))
        buf[idx:end] += note[: end - idx]
        # Bass root every 4 notes
        if step_idx % 4 == 0:
            bass = synth_felt_piano_note(chord[0] * 0.5, min(4.2, dur - pos), amp=0.16)
            bend = min(n, idx + len(bass))
            buf[idx:bend] += bass[: bend - idx]
        pos += step_sec
        step_idx += 1

    # Add gentle stereo tail reverb via offset channels
    delay = int(0.18 * SR)
    left = buf.copy()
    right = np.zeros_like(buf)
    right[delay:] = buf[:-delay] * 0.85
    left[delay:] += buf[:-delay] * 0.25
    return np.stack([left, right], axis=1)


def synth_sfx_event(sfx_type: str, dur: float = 2.0, seed: int = 42) -> np.ndarray:
    """Synthesizes named film foley effects cleanly into stereo 48kHz audio."""
    rng = np.random.default_rng(seed)

    if sfx_type == "three_knocks":
        out = np.zeros((int(2.6 * SR), 2), dtype=np.float32)
        for k_at in (0.15, 0.85, 1.55):
            kn = int(0.24 * SR)
            t = np.linspace(0, 0.24, kn, endpoint=False, dtype=np.float32)
            body = np.sin(2 * np.pi * 165 * t * np.exp(-t * 4)) * np.exp(-t * 28)
            click = _bp_filter(rng.standard_normal(kn).astype(np.float32), 600, 2400) * np.exp(-t * 80)
            knock = (body * 0.75 + click * 0.35) * 0.85
            i0 = int(k_at * SR)
            out[i0 : i0 + kn, 0] += knock
            out[i0 : i0 + kn, 1] += knock * 0.92
        return out

    n = max(int(0.5 * SR), int(dur * SR))
    t = np.linspace(0, n / SR, n, endpoint=False, dtype=np.float32)

    if sfx_type in ("rain_steady", "rain_heavy", "rain_fade_in", "water_rush"):
        white = rng.standard_normal((n, 2)).astype(np.float32)
        lo, hi = (280, 3200) if "water" in sfx_type else (550, 6500)
        l = _bp_filter(white[:, 0], lo, hi)
        r = _bp_filter(white[:, 1], lo, hi)
        vol = 0.22 if "heavy" in sfx_type or "rush" in sfx_type else 0.13
        env = np.minimum(1.0, t / 1.5) * np.minimum(1.0, (n / SR - t) / 0.5 + 0.01)
        return np.stack([l * vol * env, r * vol * env], axis=1)

    if sfx_type in ("footsteps_puddle", "footsteps_run"):
        out = np.zeros((n, 2), dtype=np.float32)
        cadence = 0.36 if "run" in sfx_type else 0.62
        p = 0.2
        while p < dur - 0.3:
            sn = int(0.18 * SR)
            st = np.linspace(0, 0.18, sn, endpoint=False, dtype=np.float32)
            splash = _bp_filter(rng.standard_normal(sn).astype(np.float32), 700, 5000) * np.exp(-st * 26) * 0.35
            i0 = int(p * SR)
            end = min(n, i0 + sn)
            out[i0:end, 0] += splash[: end - i0]
            out[i0:end, 1] += splash[: end - i0]
            p += cadence
        return out

    if sfx_type == "thunder_boom":
        tn = int(3.8 * SR)
        tt = np.linspace(0, 3.8, tn, endpoint=False, dtype=np.float32)
        rumble = _lp_filter(rng.standard_normal((tn, 2)).astype(np.float32)[:, 0], 180.0)
        crack = _bp_filter(rng.standard_normal(tn).astype(np.float32), 300, 3500) * np.exp(-tt * 9.0) * 0.7
        boom = (rumble * np.exp(-tt * 1.1) * 1.4 + crack) * 0.75
        return np.stack([boom, boom * 0.95], axis=1)

    if sfx_type in ("projector_whir", "clock_tick"):
        out = np.zeros((n, 2), dtype=np.float32)
        tick_step = 0.0833 if "projector" in sfx_type else 1.0
        p = 0.05
        while p < dur - 0.1:
            kn = int(0.04 * SR)
            kt = np.linspace(0, 0.04, kn, endpoint=False, dtype=np.float32)
            pulse = np.sin(2 * np.pi * (420 if "projector" in sfx_type else 950) * kt) * np.exp(-kt * 110) * 0.14
            i0 = int(p * SR)
            end = min(n, i0 + kn)
            out[i0:end, 0] += pulse[: end - i0]
            out[i0:end, 1] += pulse[: end - i0]
            p += tick_step
        return out

    if sfx_type == "giggle_squeaky":
        # Lighthearted rhythmic child-laugh bell/flute glissando bursts
        gn = int(1.6 * SR)
        out = np.zeros((gn, 2), dtype=np.float32)
        for idx, offset in enumerate((0.1, 0.34, 0.58, 0.85)):
            bn = int(0.18 * SR)
            bt = np.linspace(0, 0.18, bn, endpoint=False, dtype=np.float32)
            freq = 680 + (idx % 2) * 140 - bt * 300
            tone = (np.sin(2 * np.pi * freq * bt) + 0.35 * np.sin(4 * np.pi * freq * bt)) * np.exp(-bt * 16) * 0.25
            i0 = int(offset * SR)
            out[i0 : i0 + bn, 0] += tone
            out[i0 : i0 + bn, 1] += tone
        return out

    if sfx_type in ("chime_eerie", "chime_warm", "piano_soft_note", "piano_sad_chord"):
        freq = 587.33 if "warm" in sfx_type else 440.0 if "eerie" in sfx_type else 293.66
        note = synth_felt_piano_note(freq, 2.5, amp=0.28)
        return np.stack([note, note], axis=1)

    # Default subtle click/drip/creak transient
    dn = int(0.35 * SR)
    dt = np.linspace(0, 0.35, dn, endpoint=False, dtype=np.float32)
    f0 = 1100.0 if "drip" in sfx_type else 220.0
    sig = np.sin(2 * np.pi * f0 * dt * (1.0 + 0.4 * dt)) * np.exp(-dt * 18) * 0.28
    return np.stack([sig, sig], axis=1)
