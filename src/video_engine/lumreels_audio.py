"""
LumReels Audio & -14 LUFS Mixing Pipeline.
Supports layered suspense/lo-fi beds, ambient room tone, footsteps, bass-drop cues,
and audio-only swaps without re-rendering video frames.
"""

from __future__ import annotations

import shutil
import subprocess
import wave
from pathlib import Path
from typing import Any, Dict, Optional

MUSIC_STYLES = ("ambient", "cinematic", "lofi", "tech", "upbeat", "tension", "suspense")


def synthesize_layered_soundtrack(
    output_wav: Path,
    duration_sec: float = 20.0,
    mood: str = "suspense",
    hook_sec: float = 2.9,
    twist_sec: float = 11.2,
    include_footsteps: bool = True,
) -> Dict[str, Any]:
    """Generate 48kHz stereo layered bed: ambient room tone, footsteps, felt-piano/lo-fi suspense, and bass drops."""
    try:
        import numpy as np
        from src.animation_studio.sfx_synth import SR, _bp_filter, _lp_filter, synth_piano_score, synth_sfx_event

        dur = max(4.0, float(duration_sec))
        n = int(dur * SR)
        mix = np.zeros((n, 2), dtype=np.float32)
        rng = np.random.default_rng(49)

        # 1. Low ambient night room tone / distant air (80-420Hz)
        noise = rng.standard_normal((n, 2)).astype(np.float32)
        room = np.stack([_bp_filter(noise[:, 0], 65.0, 380.0), _bp_filter(noise[:, 1], 65.0, 380.0)], axis=1)
        mix += room * 0.085

        # 2. Moody felt-piano / lo-fi suspense bed with tension silence duck before twist
        score = synth_piano_score(dur, mood="mystery" if mood in ("suspense", "tension", "cinematic") else "warm")
        t_arr = np.linspace(0.0, dur, n, endpoint=False, dtype=np.float32)
        # Subtle pulsing dark bass drone (D1 = 55Hz + octave 110Hz) kept light for clean voice clarity
        pulse_lfo = 0.55 + 0.45 * np.sin(2.0 * np.pi * 0.5 * t_arr)
        drone = (0.65 * np.sin(2.0 * np.pi * 55.0 * t_arr) + 0.35 * np.sin(2.0 * np.pi * 110.0 * t_arr)) * pulse_lfo * 0.025
        bed = score[:n] * 0.58 + np.stack([drone, drone], axis=1)

        # Hold / suck-out silence right before twist (1.2s tension vacuum)
        gap_start = max(0.5, twist_sec - 1.25)
        gap_end = max(gap_start + 0.2, twist_sec - 0.05)
        tension_env = np.ones(n, dtype=np.float32)
        in_gap = (t_arr >= gap_start) & (t_arr <= gap_end)
        tension_env[in_gap] = 0.12
        # Fade back seamlessly at tail for clean loop
        tail_fade = np.minimum(1.0, np.maximum(0.25, (dur - t_arr) / 0.6))
        head_fade = np.minimum(1.0, np.maximum(0.25, t_arr / 0.35))
        bed *= (tension_env * tail_fade * head_fade)[:, None]
        mix += bed

        # 3. Soft synced footsteps & eerie knock/tick cues during town setup
        if include_footsteps:
            steps = synth_sfx_event("footsteps_puddle", dur=min(dur, 7.2), seed=17)
            s_i0 = int(min(dur - 1.0, max(0.2, hook_sec + 0.2)) * SR)
            s_end = min(n, s_i0 + len(steps))
            if s_end > s_i0:
                mix[s_i0:s_end] += steps[: s_end - s_i0] * 0.38

            tick = synth_sfx_event("clock_tick", dur=min(dur, 6.5), seed=23)
            c_i0 = int(min(dur - 1.0, 3.2) * SR)
            c_end = min(n, c_i0 + len(tick))
            if c_end > c_i0:
                mix[c_i0:c_end] += tick[: c_end - c_i0] * 0.42

        # 4. Crisp 808 sub-bass drops + shift impact calibrated to reference (~44 at hook/twist, ~24 at payoff)
        payoff_hit = max(twist_sec + 2.0, dur - 2.0)
        for hit_sec, gain in ((hook_sec, 0.38), (twist_sec, 0.55), (payoff_hit, 0.30)):
            if 0.3 <= hit_sec < dur - 0.4:
                dn = int(1.15 * SR)
                dt = np.linspace(0.0, 1.15, dn, endpoint=False, dtype=np.float32)
                sweep_freq = 40.0 + 115.0 * np.exp(-dt * 9.5)
                phase = 2.0 * np.pi * np.cumsum(sweep_freq) / SR
                sub_drop = np.sin(phase) * np.exp(-dt * 3.1) * gain
                thump = _lp_filter(rng.standard_normal(dn).astype(np.float32), 260.0) * np.exp(-dt * 14.0) * (gain * 0.45)
                impact = np.stack([sub_drop + thump, sub_drop + thump * 0.94], axis=1)
                i0 = int(hit_sec * SR)
                end = min(n, i0 + dn)
                mix[i0:end] += impact[: end - i0]

        if 0.3 <= twist_sec < dur - 0.8:
            chime = synth_sfx_event("chime_eerie", dur=2.2, seed=91)
            i0 = int(twist_sec * SR)
            end = min(n, i0 + len(chime))
            mix[i0:end] += chime[: end - i0] * 0.45

        peak = float(np.max(np.abs(mix)))
        if peak > 0.92:
            mix *= 0.92 / peak

        output_wav.parent.mkdir(parents=True, exist_ok=True)
        pcm = np.clip(mix * 32767.0, -32768.0, 32767.0).astype(np.int16)
        with wave.open(str(output_wav), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(pcm.tobytes())
        return {"ok": True, "path": str(output_wav), "duration_sec": dur}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def swap_video_audio(
    video_path: Path,
    output_path: Path,
    voice_path: Optional[Path] = None,
    music_path: Optional[Path] = None,
    music_gain: float = 0.24,
    target_lufs: float = -14.0,
) -> Dict[str, Any]:
    """Remux video stream copy with mixed voice/music normalized to target_lufs."""
    from src.config import get_ffmpeg_paths
    ffmpeg_bin, _ = get_ffmpeg_paths()
    if not ffmpeg_bin:
        return {"ok": False, "error": "ffmpeg is not installed"}
    if not video_path.exists():
        return {"ok": False, "error": f"Video not found: {video_path}"}

    output_path.parent.mkdir(parents=True, exist_ok=True)
    has_voice = bool(voice_path and voice_path.exists())
    has_music = bool(music_path and music_path.exists())
    if not has_voice and not has_music:
        shutil.copy2(video_path, output_path)
        return {"ok": True, "output_path": str(output_path), "mode": "copy"}

    cmd = [ffmpeg_bin, "-y", "-i", str(video_path)]
    if has_voice:
        cmd.extend(["-i", str(voice_path)])
    if has_music:
        cmd.extend(["-stream_loop", "-1", "-i", str(music_path)])

    if has_voice and has_music:
        filter_complex = (
            f"[1:a]aresample=48000,highpass=f=85,acompressor=threshold=-18dB:ratio=3:attack=8:release=120[v];"
            f"[2:a]aresample=48000,volume={music_gain}[m];"
            f"[v][m]amix=inputs=2:duration=longest:dropout_transition=1.5,"
            f"loudnorm=I={target_lufs}:TP=-1.5:LRA=9[aout]"
        )
        cmd.extend(["-filter_complex", filter_complex, "-map", "0:v:0", "-map", "[aout]"])
    else:
        cmd.extend([
            "-filter:a", f"aresample=48000,loudnorm=I={target_lufs}:TP=-1.5:LRA=9",
            "-map", "0:v:0", "-map", "1:a:0",
        ])

    cmd.extend(["-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", str(output_path)])
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    return {
        "ok": proc.returncode == 0 and output_path.exists(),
        "output_path": str(output_path) if output_path.exists() else "",
        "error": proc.stderr[-800:] if proc.returncode != 0 else "",
    }
