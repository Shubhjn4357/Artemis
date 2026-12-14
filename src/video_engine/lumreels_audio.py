"""
LumReels Audio & -14 LUFS Mixing Pipeline.
Supports music/voice mixing and audio-only swaps without re-rendering video frames.
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, Optional

MUSIC_STYLES = ("ambient", "cinematic", "lofi", "tech", "upbeat", "tension")


def swap_video_audio(
    video_path: Path,
    output_path: Path,
    voice_path: Optional[Path] = None,
    music_path: Optional[Path] = None,
    music_gain: float = 0.18,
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
            f"[1:a]aresample=44100[v];"
            f"[2:a]aresample=44100,volume={music_gain}[m];"
            f"[v][m]amix=inputs=2:duration=first:dropout_transition=2,"
            f"loudnorm=I={target_lufs}:TP=-1.5:LRA=11[aout]"
        )
        cmd.extend(["-filter_complex", filter_complex, "-map", "0:v:0", "-map", "[aout]"])
    else:
        cmd.extend([
            "-filter:a", f"loudnorm=I={target_lufs}:TP=-1.5:LRA=11",
            "-map", "0:v:0", "-map", "1:a:0",
        ])

    cmd.extend(["-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", str(output_path)])
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    return {
        "ok": proc.returncode == 0 and output_path.exists(),
        "output_path": str(output_path) if output_path.exists() else "",
        "error": proc.stderr[-800:] if proc.returncode != 0 else "",
    }
