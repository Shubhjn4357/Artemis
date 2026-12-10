"""Reusable multi-engine production & editing router for NEXUS Autopilot."""
from __future__ import annotations

import shutil
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any, Dict, List


@dataclass(frozen=True)
class EngineCapability:
    stage: str
    primary: str
    alternatives: List[str]
    available: bool
    notes: str


def _has_cmd(cmd: str) -> bool:
    return shutil.which(cmd) is not None


def _has_pkg(pkg: str) -> bool:
    try:
        __import__(pkg)
        return True
    except ImportError:
        return False


def get_pipeline_engine_map() -> Dict[str, Any]:
    """Return a reusable stage-to-engine map across rendering, editing, speech, cutout, and AI video."""
    remotion_exists = Path("remotion-studio/package.json").exists()
    capabilities = [
        EngineCapability(
            stage="editing_and_encoding",
            primary="ffmpeg",
            alternatives=["auto-editor", "lossless-cut"],
            available=_has_cmd("ffmpeg"),
            notes="FFmpeg core muxing, 9:16 zoompan, ASS burn-in, and MP4 SEO metadata tags.",
        ),
        EngineCapability(
            stage="motion_graphics_2d",
            primary="raea" if _has_cmd("raea") else ("remotion" if remotion_exists else "hyperframes_canvas"),
            alternatives=["remotion", "gsap", "motion", "lottie-web", "motion-canvas", "manim"],
            available=_has_cmd("raea") or remotion_exists or Path("src/universal_studio/engines/canvas_engine.py").exists(),
            notes="Deterministic 2D/UI motion graphics (RAEA Bevy/React or Remotion/Canvas) without diffusion.",
        ),
        EngineCapability(
            stage="scene_3d",
            primary="raea" if _has_cmd("raea") else "threejs",
            alternatives=["threejs", "react-three-fiber", "blender"],
            available=_has_cmd("raea") or Path("src/universal_studio/engines/threejs_engine.py").exists(),
            notes="3D camera movement, lighting, glTF props, and local audio foley (RAEA / Three.js).",
        ),
        EngineCapability(
            stage="speech_and_subtitles",
            primary="faster-whisper",
            alternatives=["openai-whisper", "whisperX"],
            available=_has_pkg("faster_whisper") or _has_pkg("whisper"),
            notes="Word-level timestamps for Hinglish/English subtitles.",
        ),
        EngineCapability(
            stage="subject_cutout",
            primary="rembg",
            alternatives=["mediapipe"],
            available=_has_pkg("rembg"),
            notes="Background removal for subject-behind-text occlusion.",
        ),
        EngineCapability(
            stage="ai_video_generation",
            primary="sand-ai/MAGI-2-preview",
            alternatives=["Wan-AI/Wan2.1-T2V-1.3B-Diffusers", "video-use"],
            available=True,
            notes="114B/6B MoE audio-video T2V/I2V via /data/hf_cache runtime.",
        ),
    ]
    return {
        "ok": True,
        "stages": {c.stage: asdict(c) for c in capabilities},
    }
