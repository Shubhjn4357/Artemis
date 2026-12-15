"""Per-Shot Intelligent Model Router, Capability Matcher & Logged Fallback Policy."""

from __future__ import annotations

from pathlib import Path
import os
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from src.video_engine.providers import (
    BaseVideoProvider,
    CharacterAnimatorProvider,
    VideoGenerationRequest,
    classify_provider_error,
    list_all_providers,
)
from src.video_engine.schemas import CharacterBible, StructuredShotPlan


class ShotRoutingDecision(BaseModel):
    shot_id: str
    selected_provider: str
    selected_model: str
    reason: str
    capability_match: float
    expected_cost_usd: float
    expected_duration_sec: float
    fallback_candidates: List[str] = Field(default_factory=list)
    limitations: List[str] = Field(default_factory=list)


def get_full_capability_matrix() -> List[Dict[str, Any]]:
    """Returns live, honest capabilities of every registered model provider."""
    return [prov.get_capabilities().model_dump() for prov in list_all_providers().values()]


def _classify_shot_role(shot: StructuredShotPlan) -> str:
    st = shot.camera.shot_type
    pur = shot.story_purpose.lower()
    if st in ("close_up", "extreme_close_up") or "closeup" in pur or "portrait" in pur:
        return "character_closeup"
    if any(k in pur for k in ("transformation", "consequence", "reveal", "twist")):
        return "complex_transformation"
    if shot.continuity.inherits_from_scene_id:
        return "continuity_extension"
    return "establishing_or_scene"


def route_shot_provider(
    shot: StructuredShotPlan,
    *,
    preferred_model: str = "auto",
    require_i2v: bool = True,
    max_budget_remaining_usd: float = 5.0,
) -> ShotRoutingDecision:
    """
    Selects the best available provider PER SHOT rather than forcing one model for the whole film.
    Respects real credential/GPU availability and cost limits.
    """
    provs = list_all_providers()
    caps = {pid: p.get_capabilities() for pid, p in provs.items()}
    role = _classify_shot_role(shot)
    paid_video_apis_enabled = os.getenv("ARTEMIS_ALLOW_PAID_VIDEO_APIS", "false").strip().lower() in {"1", "true", "yes"}

    # User explicit provider preference if available and affordable
    pref_map = {
        "cpp3d": "cpp3d",
        "cpp_3d": "cpp3d",
        "raea": "raea_engine",
        "raea_engine": "raea_engine",
        "shinyobjectz/raea": "raea_engine",
        "seedance_2_5": "seedance_2_5",
        "minimax_h3": "minimax_h3",
        "pi_h3": "pi_h3",
        "kling_4_0": "kling_4_0",
        "wan22_comfy": "wan_2_2",
        "wan22_local": "wan_2_2",
        "wan_2_2": "wan_2_2",
        "ltx_25": "ltx_25",
        "ltx_distilled": "ltx_distilled",
        "canvas_2d": "character_keyframe_animator",
        "character_keyframe_animator": "character_keyframe_animator",
    }
    ordered_candidates: List[str] = []
    if preferred_model in pref_map and pref_map[preferred_model] in provs:
        ordered_candidates.append(pref_map[preferred_model])

    # Prefer configured, runnable engines; C++20 3D Styles is the primary offline engine.
    if role == "character_closeup":
        rank = ["seedance_2_5", "kling_4_0", "minimax_h3", "wan_2_2", "ltx_25", "cpp3d", "character_keyframe_animator"]
    elif role == "complex_transformation":
        rank = ["seedance_2_5", "kling_4_0", "ltx_25", "minimax_h3", "pi_h3", "ltx_distilled", "wan_2_2", "cpp3d", "character_keyframe_animator"]
    elif role == "continuity_extension":
        rank = ["seedance_2_5", "kling_4_0", "wan_2_2", "minimax_h3", "ltx_25", "cpp3d", "character_keyframe_animator"]
    else:
        rank = ["seedance_2_5", "ltx_25", "pi_h3", "ltx_distilled", "wan_2_2", "minimax_h3", "cpp3d", "character_keyframe_animator"]

    for cid in rank:
        if cid not in ordered_candidates:
            ordered_candidates.append(cid)

    # In smart "auto" mode without remote Space latency when user expects reliable local/HF rendering,
    # prioritize actually-configured/available APIs, then fall back cleanly to CharacterKeyframeAnimator
    selected = "character_keyframe_animator"
    reason = f"Selected deterministic Character Keyframe Animator for shot '{role}' (I2V-anchored, zero paid API keys configured)."
    fallbacks: List[str] = []

    for cid in ordered_candidates:
        c = caps[cid]
        if not c.api_available:
            continue
        if c.cost_per_5s_usd > 0 and not paid_video_apis_enabled:
            continue
        est = provs[cid].estimate_cost(VideoGenerationRequest(shot_id=shot.scene_id, prompt=shot.visual_direction, duration_sec=shot.duration_target, out_path="tmp.mp4"))
        if est.estimated_cost_usd > max_budget_remaining_usd:
            continue
        # Only auto-select public ZeroGPU Spaces when user explicitly opted into that Space model (avoid 60s*6 Space timeouts during auto CPU renders)
        is_public_space = c.provider in ("minimax_hailuo_space", "huggingface_zerogpu")
        if preferred_model == "auto" and is_public_space:
            fallbacks.append(cid)
            continue
        selected = cid
        if cid == pref_map.get(preferred_model):
            reason = f"Matched user model preference '{cid}' ({c.display_name}) for shot role '{role}'."
        elif cid == "seedance_2_5":
            reason = f"Selected Seedance 2.5 for '{role}' (I2V/first-last-frame & draft support available)."
        elif cid == "wan_2_2":
            reason = f"Selected Wan 2.2 I2V for '{role}' (ComfyUI/CUDA GPU available locally)."
        break

    for cid in ordered_candidates:
        if cid != selected and caps[cid].api_available and cid not in fallbacks:
            fallbacks.append(cid)
    if "character_keyframe_animator" not in fallbacks and selected != "character_keyframe_animator":
        fallbacks.append("character_keyframe_animator")

    sel_cap = caps[selected]
    sel_est = provs[selected].estimate_cost(VideoGenerationRequest(shot_id=shot.scene_id, prompt=shot.visual_direction, duration_sec=shot.duration_target, out_path="tmp.mp4"))
    match_score = 0.96 if (sel_cap.image_to_video or not require_i2v) else 0.72
    return ShotRoutingDecision(
        shot_id=shot.scene_id,
        selected_provider=selected,
        selected_model=sel_cap.model_id,
        reason=reason,
        capability_match=match_score,
        expected_cost_usd=sel_est.estimated_cost_usd,
        expected_duration_sec=sel_est.estimated_latency_sec,
        fallback_candidates=fallbacks,
        limitations=sel_cap.known_limitations,
    )


def execute_shot_with_fallback(
    *,
    shot: StructuredShotPlan,
    bible: CharacterBible,
    keyframe_png: Path,
    routing: ShotRoutingDecision,
    aspect_ratio: str,
    width: int,
    height: int,
    out_mp4: Path,
    voice_wav: Optional[Path] = None,
    audio_start_sec: float = 0.0,
    draft_mode: bool = False,
    style_id: str = "realistic_3d_animation",
    negative_prompt: str = "",
) -> Dict[str, Any]:
    """
    Executes shot generation across `selected_provider` -> `fallback_candidates`,
    classifying every error (`auth`, `quota`, `timeout`, `unsupported`, etc.) and recording full provenance.
    """
    provs = list_all_providers()
    attempt_order = [routing.selected_provider, *[c for c in routing.fallback_candidates if c != routing.selected_provider]]
    history: List[Dict[str, Any]] = []

    shot_prompt = (
        f"{shot.camera.shot_type.replace('_', ' ')} shot ({shot.camera.lens_look}), {bible.canonical_prompt_block}; "
        f"{shot.character.action} (visibility: {shot.character.visibility_state}); "
        f"inside {shot.environment.location} ({shot.environment.time_of_day}, {shot.environment.lighting}); "
        f"camera {shot.camera.movement.replace('_', ' ')} ({shot.camera.direction}), {style_id}."
    )
    req = VideoGenerationRequest(
        shot_id=shot.scene_id,
        prompt=shot_prompt,
        negative_prompt=negative_prompt,
        aspect_ratio=aspect_ratio,
        resolution=f"{width}x{height}",
        duration_sec=shot.duration_target,
        seed=bible.seed,
        draft_mode=draft_mode,
        first_frame_path=str(keyframe_png) if keyframe_png.exists() else None,
        out_path=str(out_mp4),
    )

    for pid in attempt_order:
        prov: Optional[BaseVideoProvider] = provs.get(pid)
        if prov is None:
            continue
        if isinstance(prov, CharacterAnimatorProvider):
            job = prov.generate_shot(
                shot=shot,
                bible=bible,
                out_path=out_mp4,
                width=width,
                height=height,
                voice_wav=voice_wav,
                audio_start_sec=audio_start_sec,
            )
            if job.status == "completed" and job.output_path and Path(job.output_path).exists():
                return {
                    "ok": True,
                    "scene_id": shot.scene_id,
                    "clip_path": job.output_path,
                    "engine_used": pid,
                    "model_id": job.model_id,
                    "mode": "draft_character_i2v" if draft_mode else "character_i2v",
                    "visibility_state": shot.character.visibility_state,
                    "fallback_history": history,
                    "fallback_reason": history[-1]["error"] if history else "",
                }
        else:
            val = prov.validate_request(req)
            if not val.valid:
                history.append({"provider": pid, "category": "auth" if "KEY" in " ".join(val.errors) else "unsupported", "error": "; ".join(val.errors)})
                continue
            job = prov.generate(req)
            if job.status == "completed" and job.output_path and Path(job.output_path).exists():
                return {
                    "ok": True,
                    "scene_id": shot.scene_id,
                    "clip_path": job.output_path,
                    "engine_used": pid,
                    "model_id": job.model_id,
                    "mode": "draft_generation" if draft_mode else "provider_i2v",
                    "visibility_state": shot.character.visibility_state,
                    "fallback_history": history,
                    "fallback_reason": history[-1]["error"] if history else "",
                }
            history.append({
                "provider": pid,
                "category": job.failure_category or classify_provider_error(job.error),
                "error": job.error or f"{pid} returned {job.status}",
            })

    return {
        "ok": False,
        "scene_id": shot.scene_id,
        "clip_path": "",
        "engine_used": "none",
        "fallback_history": history,
        "error": "; ".join(f"{h['provider']}({h['category']}): {h['error']}" for h in history) or "All providers failed",
    }
