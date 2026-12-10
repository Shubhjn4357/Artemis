"""Model Orchestrator: benchmarks Magi-2 Preview safely and routes scenes across Wan 2.1, Qwen, Whisper, and FFmpeg."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Dict

from src.reference_engine.schemas import Magi2BenchmarkReport


_MAGI2_CACHE: Magi2BenchmarkReport | None = None


def benchmark_magi2_preview() -> Magi2BenchmarkReport:
    """Inspects host RAM/VRAM and /data/hf_cache to verify Magi-2 Preview feasibility (cached in-process)."""
    global _MAGI2_CACHE
    if _MAGI2_CACHE is not None:
        return _MAGI2_CACHE
    base_cache = Path(os.environ.get("HF_HOME", "/data/hf_cache"))
    cache_dir = base_cache / "sand-ai--MAGI-2-preview"
    hub_dir = base_cache / "hub" / "models--sand-ai--MAGI-2-preview"
    cached = (cache_dir.exists() and any(cache_dir.iterdir())) or (hub_dir.exists() and any(hub_dir.iterdir()))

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
    feasible = cached and cuda_avail and (vram_gb >= 80.0 or sys_ram_gb >= 128.0)
    note = (
        f"Cached={cached}, RAM={sys_ram_gb}GB, CUDA={cuda_avail} (VRAM={vram_gb}GB). "
        "Magi-2 Preview stays optional fallback behind Wan 2.1 unless >=80GB VRAM or >=128GB offload RAM is present."
    )
    _MAGI2_CACHE = Magi2BenchmarkReport(
        cached_in_storage=cached,
        system_ram_gb=sys_ram_gb,
        cuda_available=cuda_avail,
        vram_gb=vram_gb,
        offload_required=vram_gb < 160.0,
        feasible_on_current_host=feasible,
        notes=note,
    )
    return _MAGI2_CACHE


def select_best_engine_for_task(task: str, magi2_report: Magi2BenchmarkReport | None = None) -> Dict[str, Any]:
    """Routes each task to the benchmarked preferred engine with Magi-2 as primary audio-video generator."""
    rep = magi2_report or benchmark_magi2_preview()
    primary_av = "sand-ai/MAGI-2-preview" if rep.feasible_on_current_host else "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"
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
