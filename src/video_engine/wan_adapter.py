"""Dedicated Wan 2.2 / ComfyUI / ZeroGPU Video Adapter with Capability Audit & Reference Conditioning."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Dict, Optional

from src.video_engine.scene_composer import render_character_shot_mp4
from src.video_engine.schemas import CharacterBible, StructuredShotPlan
from src.video_studio.wan_animator import (
    build_wan22_negative_prompt,
    enforce_4n_plus_1_frames,
    is_comfyui_available,
    queue_comfyui_wan22_i2v,
)


def audit_wan_capabilities() -> Dict[str, Any]:
    """Honest runtime audit of Wan 2.2 / Wan 2.1 / ComfyUI / ZeroGPU Space capabilities."""
    import importlib.util

    cache_dir = Path(os.environ.get("HF_HOME", "/data/hf_cache"))
    comfy_url = is_comfyui_available()
    has_torch = importlib.util.find_spec("torch") is not None
    cuda_ok = False
    vram_gb = 0.0
    if has_torch:
        try:
            import torch  # type: ignore
            cuda_ok = bool(torch.cuda.is_available())
            if cuda_ok:
                vram_gb = round(torch.cuda.get_device_properties(0).total_memory / (1024**3), 2)
        except Exception:
            cuda_ok = False

    def _cached(repo: str) -> bool:
        slug = repo.replace("/", "--")
        return (cache_dir / slug).exists() or (cache_dir / "hub" / f"models--{slug}").exists()

    return {
        "checkpoint_wan22_gguf_comfy": {"available": bool(comfy_url), "image_to_video": True, "max_frames": 81, "quantization": "GGUF Q4/Q8"},
        "checkpoint_wan22_ti2v_5b": {"cached": _cached("Wan-AI/Wan2.2-TI2V-5B-Diffusers"), "available": cuda_ok and _cached("Wan-AI/Wan2.2-TI2V-5B-Diffusers"), "image_to_video": True, "max_frames": 81},
        "checkpoint_wan21_t2v_1_3b": {"cached": _cached("Wan-AI/Wan2.1-T2V-1.3B-Diffusers"), "available": cuda_ok and _cached("Wan-AI/Wan2.1-T2V-1.3B-Diffusers"), "image_to_video": False, "max_frames": 49},
        "cuda_available": cuda_ok,
        "vram_gb": vram_gb,
        "supported_resolutions": ["832x480", "480x832", "1280x720", "1080x1920", "1920x1080"],
        "supported_fps": [16, 24, 30],
        "frame_rule": "4n+1 <= 81 frames per diffusion chunk",
    }


def generate_shot_clip(
    *,
    shot: StructuredShotPlan,
    bible: CharacterBible,
    keyframe_png: Path,
    engine_choice: str,
    aspect_ratio: str,
    target_w: int,
    target_h: int,
    out_mp4: Path,
    voice_wav: Optional[Path] = None,
    audio_start_sec: float = 0.0,
    style_id: str = "realistic_3d_animation",
    negative_prompt_override: str = "",
) -> Dict[str, Any]:
    """
    Executes reference-conditioned generation for one cinematic shot.
    Order:
    1) Explicit remote ZeroGPU Space (`minimax_h3`, `pi_h3`, `ltx_25`, `ltx_distilled`) with I2V reference
    2) ComfyUI Wan 2.2 I2V-A14B GGUF anchored to bespoke `scene_XX_keyframe.png` (4n+1 <= 81 frames)
    3) Local HF ZeroGPU CUDA Wan 2.2 / Wan 2.1 when cached
    4) Character-anchored animated scene composer (never replaces Mode A stories with abstract stock footage!)
    """
    neg = (negative_prompt_override or "").strip() or build_wan22_negative_prompt(style_id)
    shot_prompt = (
        f"{shot.camera.shot_type.replace('_', ' ')} shot ({shot.camera.lens_look}), {bible.canonical_prompt_block}; "
        f"{shot.character.action} (visibility: {shot.character.visibility_state}); "
        f"inside {shot.environment.location} ({shot.environment.time_of_day}, {shot.environment.lighting}); "
        f"{shot.animation.primary_action}, {shot.animation.secondary_action}; "
        f"camera {shot.camera.movement.replace('_', ' ')} from {shot.camera.start_position} to {shot.camera.end_position}, {bible.visual_style.get('style', 'cinematic 3D animation')}."
    )
    dur_sec = max(1.5, float(shot.duration_target or 4.0))
    remote_engines = {"minimax_h3", "pi_h3", "ltx_25", "ltx_distilled"}
    fallback_reason = ""

    if engine_choice in remote_engines and keyframe_png.exists():
        from src.video_studio.remote_video_spaces import call_hf_video_space

        target_engine = engine_choice if (engine_choice != "minimax_h3" or shot.scene_index == 1) else "pi_h3"
        r_res = call_hf_video_space(
            target_engine,
            prompt=shot_prompt,
            aspect_ratio=aspect_ratio,
            duration_sec=min(5.0, dur_sec),
            negative_prompt=neg,
            seed=bible.seed,
            out_path=out_mp4,
            image_path=keyframe_png,
        )
        if r_res.get("ok") and out_mp4.exists():
            return {
                "ok": True,
                "scene_id": shot.scene_id,
                "clip_path": str(out_mp4),
                "engine_used": str(r_res.get("engine_id") or target_engine),
                "mode": "reference_i2v_space",
                "seed": bible.seed,
                "visibility_state": shot.character.visibility_state,
                "fallback_reason": "",
            }
        fallback_reason = str(r_res.get("error") or "Remote Space failed or quota exhausted")

    comfy_url = is_comfyui_available()
    if comfy_url and engine_choice in ("auto", "wan22_comfy") and keyframe_png.exists():
        # Clamp per 4n+1 rule (cap 81 frames)
        chunk_frames = enforce_4n_plus_1_frames(dur_sec, fps=16, cap=81)
        res_p = queue_comfyui_wan22_i2v(
            comfy_url=comfy_url,
            anchor_image=keyframe_png,
            prompt=shot_prompt,
            negative_prompt=neg,
            width=target_w,
            height=target_h,
            duration_sec=chunk_frames / 16.0,
            seed=bible.seed,
            out_path=out_mp4.with_suffix(".webp"),
        )
        if res_p and res_p.exists():
            return {
                "ok": True,
                "scene_id": shot.scene_id,
                "clip_path": str(res_p),
                "engine_used": "wan22_i2v_comfyui",
                "mode": "image_to_video_4n1",
                "seed": bible.seed,
                "visibility_state": shot.character.visibility_state,
                "fallback_reason": fallback_reason,
            }

    cache_dir = Path(os.environ.get("HF_HOME", "/data/hf_cache"))
    hf_wan22 = (cache_dir / "Wan-AI--Wan2.2-TI2V-5B-Diffusers").exists() or (cache_dir / "hub" / "models--Wan-AI--Wan2.2-TI2V-5B-Diffusers").exists()
    hf_wan21 = (cache_dir / "Wan-AI--Wan2.1-T2V-1.3B-Diffusers").exists() or (cache_dir / "hub" / "models--Wan-AI--Wan2.1-T2V-1.3B-Diffusers").exists()
    if engine_choice in ("auto", "wan22_comfy") and (hf_wan22 or hf_wan21):
        from src.web_studio.hf_gpu_service import run_gpu_video_generation

        model_id = "Wan-AI/Wan2.2-TI2V-5B-Diffusers" if hf_wan22 else "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"
        res = run_gpu_video_generation(
            prompt=shot_prompt,
            model_id=model_id,
            image_path=str(keyframe_png),
            character_seed=bible.seed,
            duration_seconds=min(5.0, dur_sec),
            output_path=str(out_mp4),
            auto_download=False,
            negative_prompt=neg,
        )
        if res.get("used_gpu_pipeline") and res.get("output_path") and Path(res["output_path"]).exists():
            return {
                "ok": True,
                "scene_id": shot.scene_id,
                "clip_path": str(res["output_path"]),
                "engine_used": model_id,
                "mode": res.get("mode", "image-to-video"),
                "seed": bible.seed,
                "visibility_state": shot.character.visibility_state,
                "fallback_reason": fallback_reason,
            }
        fallback_reason = str(res.get("wan_error") or "Local Wan GPU inactive")

    # Truthful animated character shot composer anchored to bespoke keyframe & protagonist bible
    rendered = render_character_shot_mp4(
        shot=shot,
        bible=bible,
        out_mp4=out_mp4,
        width=target_w,
        height=target_h,
        fps=24,
        voice_wav=voice_wav,
        audio_start_sec=audio_start_sec,
    )
    return {
        "ok": rendered.exists(),
        "scene_id": shot.scene_id,
        "clip_path": str(rendered),
        "engine_used": "character_keyframe_animator",
        "mode": "keyframe_kinematic_i2v",
        "seed": bible.seed,
        "visibility_state": shot.character.visibility_state,
        "fallback_reason": fallback_reason or "Rendered on CPU-safe character keyframe animator (Wan GPU absent)",
    }
