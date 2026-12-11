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
    try:
        from src.web_studio.hf_gpu_service import HAS_ZEROGPU, inspect_cached_model
        from utils.hw_accel import fast_cuda_probe
        cuda_ready, _ = fast_cuda_probe()
        wan_cached = any(
            inspect_cached_model(model_id)["complete"]
            for model_id in (
                "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
                "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
            )
        )
        wan_local_ready = bool(wan_cached and (cuda_ready or HAS_ZEROGPU))
    except Exception:
        wan_local_ready = False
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
            primary="Wan 2.2 Diffusers (internal local runtime)",
            alternatives=["Wan-AI/Wan2.1-T2V-1.3B-Diffusers", "character_keyframe_animator"],
            available=wan_local_ready,
            notes="Uses a fully verified local Wan checkpoint inside this backend with its CUDA/ZeroGPU allocation. No ComfyUI, OpenUncensored key, or paid video API is used; local Wan mode is text-to-video and does not condition on a reference frame.",
        ),
    ]
    return {
        "ok": True,
        "stages": {c.stage: asdict(c) for c in capabilities},
    }
