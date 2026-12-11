"""Model Orchestrator: verifies cache integrity and routes only through supported local engines."""

from __future__ import annotations

from typing import Any, Dict

from src.reference_engine.schemas import Magi2BenchmarkReport


_MAGI2_CACHE: Magi2BenchmarkReport | None = None


def benchmark_magi2_preview() -> Magi2BenchmarkReport:
    """Inspects MAGI cache and reports it unavailable until a compatible app runner is wired."""
    global _MAGI2_CACHE
    if _MAGI2_CACHE is not None:
        return _MAGI2_CACHE
    from src.web_studio.hf_gpu_service import inspect_cached_model
    cached = bool(inspect_cached_model("sand-ai/MAGI-2-preview")["complete"])

    sys_ram_gb = 0.0
    try:
        import psutil
        sys_ram_gb = round(psutil.virtual_memory().total / (1024 ** 3), 2)
    except Exception:
        pass

    cuda_avail = False
    vram_gb = 0.0
    try:
        import torch  # type: ignore
        cuda_avail = bool(torch.cuda.is_available())
        if cuda_avail:
            vram_gb = round(torch.cuda.get_device_properties(0).total_memory / (1024 ** 3), 2)
    except Exception:
        pass

    # 114B total (~228GB weights) cannot load directly into standard single-GPU VRAM without CPU/NVMe offload
    # Cache integrity is not enough: this project currently has no compatible local MAGI runner.
    feasible = False
    note = (
        f"Complete snapshot={cached}, RAM={sys_ram_gb}GB, CUDA={cuda_avail} (VRAM={vram_gb}GB). "
        "The app has no compatible local MAGI inference adapter, so this checkpoint is not selected even if present."
    )
    _MAGI2_CACHE = Magi2BenchmarkReport(
        cached_in_storage=cached,
        system_ram_gb=sys_ram_gb,
        cuda_available=cuda_avail,
        vram_gb=vram_gb,
        offload_required=True,
        feasible_on_current_host=feasible,
        notes=note,
    )
    return _MAGI2_CACHE


def select_best_engine_for_task(task: str, magi2_report: Magi2BenchmarkReport | None = None) -> Dict[str, Any]:
    """Routes to a complete, supported cached video model or the deterministic character animator."""
    rep = magi2_report or benchmark_magi2_preview()
    from src.web_studio.hf_gpu_service import HAS_ZEROGPU, inspect_cached_model
    if inspect_cached_model("Wan-AI/Wan2.2-TI2V-5B-Diffusers")["complete"] and (rep.cuda_available or HAS_ZEROGPU):
        primary_av = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
    elif inspect_cached_model("Wan-AI/Wan2.1-T2V-1.3B-Diffusers")["complete"] and (rep.cuda_available or HAS_ZEROGPU):
        primary_av = "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"
    else:
        primary_av = "character_keyframe_animator"
    mapping = {
        "lightweight_broll": primary_av,
        "complex_visual": primary_av,
        "audio_video": primary_av,
        "scene_understanding": "Qwen/Qwen2.5-VL-3B-Instruct",
        "script_and_hooks": "Qwen/Qwen2.5-1.5B-Instruct",
        "speech_transcription": "Systran/faster-whisper-small",
        "timeline_and_rendering": "python+ffmpeg",
    }
    return {
        "task": task,
        "selected_engine": mapping.get(task, "python+ffmpeg"),
        "magi2_feasible": rep.feasible_on_current_host,
    }
