"""Dedicated Wan 2.2 / ComfyUI / ZeroGPU Video Adapter with Capability Audit & Reference Conditioning."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Optional

from src.video_engine.scene_composer import render_character_shot_mp4
from src.video_engine.schemas import CharacterBible, StructuredShotPlan
from src.video_studio.wan_animator import (
    build_wan22_negative_prompt,
)


def audit_wan_capabilities() -> Dict[str, Any]:
    """Honest runtime audit of internal Wan Diffusers checkpoints and available GPU."""
    from utils.hw_accel import fast_cuda_probe

    from src.web_studio.hf_gpu_service import HAS_ZEROGPU, inspect_cached_model
    cuda_ok, vram_gb = fast_cuda_probe()

    def _cached(repo: str) -> bool:
        return bool(inspect_cached_model(repo)["complete"])

    return {
        "checkpoint_wan22_ti2v_5b_local": {"cached": _cached("Wan-AI/Wan2.2-TI2V-5B-Diffusers"), "available": (cuda_ok or HAS_ZEROGPU) and _cached("Wan-AI/Wan2.2-TI2V-5B-Diffusers"), "image_to_video": False, "max_frames": 81, "runtime": "internal_diffusers"},
        "checkpoint_wan21_t2v_1_3b_local": {"cached": _cached("Wan-AI/Wan2.1-T2V-1.3B-Diffusers"), "available": (cuda_ok or HAS_ZEROGPU) and _cached("Wan-AI/Wan2.1-T2V-1.3B-Diffusers"), "image_to_video": False, "max_frames": 49, "runtime": "internal_diffusers"},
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
    1) Explicitly selected remote ZeroGPU Space (`minimax_h3`, `pi_h3`, `ltx_25`, `ltx_distilled`)
    2) Local HF ZeroGPU/CUDA Wan 2.2 / Wan 2.1 when fully cached
    3) Character-anchored animated scene composer (never replaces Mode A stories with abstract stock footage!)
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

    from src.web_studio.hf_gpu_service import inspect_cached_model
    hf_wan22 = inspect_cached_model("Wan-AI/Wan2.2-TI2V-5B-Diffusers")["complete"]
    hf_wan21 = inspect_cached_model("Wan-AI/Wan2.1-T2V-1.3B-Diffusers")["complete"]
    if engine_choice in ("auto", "wan22_local", "wan22_comfy") and (hf_wan22 or hf_wan21):
        from src.web_studio.hf_gpu_service import run_gpu_video_generation

        preferred = get_configured_local_model("video_gen")
        if preferred == "Wan-AI/Wan2.2-TI2V-5B-Diffusers" and hf_wan22:
            model_id = preferred
        elif preferred == "Wan-AI/Wan2.1-T2V-1.3B-Diffusers" and hf_wan21:
            model_id = preferred
        else:
            model_id = "Wan-AI/Wan2.2-TI2V-5B-Diffusers" if hf_wan22 else "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"
        res = run_gpu_video_generation(
            prompt=shot_prompt,
            model_id=model_id,
            character_seed=bible.seed,
            duration_seconds=min(5.0, dur_sec),
            width=480 if target_h > target_w else 832,
            height=832 if target_h > target_w else 480,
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
                "mode": "local_text_to_video",
                "seed": bible.seed,
                "visibility_state": shot.character.visibility_state,
                "fallback_reason": fallback_reason,
            }
        fallback_reason = str(res.get("error") or res.get("wan_error") or "Local Wan GPU inactive")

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
