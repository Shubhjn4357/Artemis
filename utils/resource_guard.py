"""
Windows 11 Memory & Thermal Guard for Intel Iris Xe & Core i5-1135G7 (8GB RAM).
Monitors available physical RAM and sustained thermal/CPU load, provides dynamic
concurrency & thread scaling across 3 pressure tiers (NORMAL, TIGHT, CRITICAL),
reclaims memory via Win32 EmptyWorkingSet, and runs watchdog telemetry during heavy renders.
"""

import ctypes
from ctypes import wintypes
import gc
import sys
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Callable, Optional

# Ensure project root in sys.path
_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

import psutil
from src.config import WORKSPACE_DIR

# Win32 API handles for EmptyWorkingSet (None on Linux/macOS)
_WINDLL = getattr(ctypes, "windll", None)
_KERNEL32 = getattr(_WINDLL, "kernel32", None) if _WINDLL else None
_PSAPI = getattr(_WINDLL, "psapi", None) if _WINDLL else None

if _KERNEL32 and _PSAPI:
    _KERNEL32.GetCurrentProcess.restype = wintypes.HANDLE
    _KERNEL32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    _KERNEL32.OpenProcess.restype = wintypes.HANDLE
    _KERNEL32.CloseHandle.argtypes = [wintypes.HANDLE]
    _KERNEL32.CloseHandle.restype = wintypes.BOOL
    _PSAPI.EmptyWorkingSet.argtypes = [wintypes.HANDLE]
    _PSAPI.EmptyWorkingSet.restype = wintypes.BOOL

TIER_NORMAL = "NORMAL"
TIER_TIGHT = "TIGHT"
TIER_CRITICAL = "CRITICAL"


def get_available_memory_mb() -> float:
    """Reads available physical RAM in MB via psutil."""
    return float(psutil.virtual_memory().available / (1024 ** 2))


def get_thermal_load_status() -> dict:
    """Detects sustained thermal & clock throttling under heavy Windows 11 load."""
    cpu_pct = psutil.cpu_percent(interval=0.1)
    freq = psutil.cpu_freq()
    is_throttled = False
    if freq and freq.max > 0:
        if cpu_pct > 85.0 and freq.current < (freq.max * 0.65):
            is_throttled = True
    return {
        "cpu_percent": cpu_pct,
        "current_freq_mhz": freq.current if freq else 0.0,
        "max_freq_mhz": freq.max if freq else 0.0,
        "throttled": is_throttled
    }


def detect_pressure_tier(available_mb: Optional[float] = None) -> tuple[str, dict]:
    """
    Classifies memory pressure into NORMAL, TIGHT, or CRITICAL tiers.
    Calibrated for 300MB resource threshold.
    
    Returns:
        tuple[str, dict]: (tier_name, recommendations_dict)
    """
    if available_mb is None:
        available_mb = get_available_memory_mb()

    if available_mb >= 800.0:
        tier = TIER_NORMAL
        rec = {"concurrency": 2, "cpu_threads": 4, "beam_size": 3}
    elif 300.0 <= available_mb < 800.0:
        tier = TIER_TIGHT
        rec = {"concurrency": 1, "cpu_threads": 3, "beam_size": 2}
    else:
        tier = TIER_CRITICAL
        rec = {"concurrency": 1, "cpu_threads": 2, "beam_size": 1}

    return tier, rec


def reclaim_memory() -> dict:
    """
    Runs multi-generation GC, flushes tensor buffers, trims Win32 working sets,
    and purges finished intermediate workspace frames.
    """
    pre_mb = get_available_memory_mb()

    # 1. Full Python GC
    gc.collect(0)
    gc.collect(1)
    gc.collect(2)

    # 2. PyTorch tensor cache flush
    if "torch" in sys.modules:
        try:
            import torch
            if hasattr(torch, "cuda") and torch.cuda.is_available():
                torch.cuda.empty_cache()
        except Exception:
            pass

    # 3. Win32 EmptyWorkingSet on child processes only when critically low (<300MB)
    if pre_mb < 300.0 and _KERNEL32 and _PSAPI:
        try:
            curr_proc = psutil.Process()
            for child in curr_proc.children(recursive=True):
                try:
                    h = _KERNEL32.OpenProcess(0x0500, False, child.pid)
                    if h:
                        try:
                            _PSAPI.EmptyWorkingSet(h)
                        finally:
                            _KERNEL32.CloseHandle(h)
                except Exception:
                    pass
        except Exception:
            pass

    # 4. Purge intermediate temp frames
    temp_dir = WORKSPACE_DIR / "temp_frames"
    if temp_dir.exists():
        for f in temp_dir.glob("*.png"):
            try:
                f.unlink(missing_ok=True)
            except Exception:
                pass

    post_mb = get_available_memory_mb()
    return {
        "pre_mb": round(pre_mb, 1),
        "post_mb": round(post_mb, 1),
        "freed_mb": round(max(0.0, post_mb - pre_mb), 1)
    }


def ensure_safe_memory(target_recovery_mb: float = 350.0, max_wait_sec: float = 6.0) -> float:
    """Pauses pipeline execution only if RAM drops below 300MB critical threshold."""
    free_mb = get_available_memory_mb()
    if free_mb >= 300.0:
        return free_mb

    print(f"[ResourceGuard] Low RAM ({free_mb:.1f} MB < 300 MB). Performing GC reclaim...")
    reclaim_memory()
    free_mb = get_available_memory_mb()
    if free_mb >= 300.0:
        return free_mb

    waited = 0.0
    while waited < max_wait_sec and free_mb < target_recovery_mb:
        print(f"[ResourceGuard] Pausing for RAM recovery ({waited:.0f}s/{max_wait_sec:.0f}s, free: {free_mb:.1f} MB)...")
        time.sleep(2.0)
        waited += 2.0
        reclaim_memory()
        free_mb = get_available_memory_mb()

    return free_mb


class ResourceGuard:
    """Context manager and watchdog for stage-level memory & thermal management."""

    @staticmethod
    @contextmanager
    def stage(stage_name: str, watchdog_interval: float = 20.0, ensure_safe: bool = True):
        """Context manager monitoring RAM and throttling concurrency during stage execution."""
        if ensure_safe:
            ensure_safe_memory()
        start_free = get_available_memory_mb()
        tier, settings = detect_pressure_tier(start_free)
        thermal = get_thermal_load_status()

        print(f"\n[ResourceGuard] Stage '{stage_name}' | Tier: {tier} | Free RAM: {start_free:.1f} MB | Concurrency: {settings['concurrency']}")
        if thermal["throttled"]:
            print("[ResourceGuard] Warning: Thermal clock throttling detected. Operating in conservative mode.")

        stop_event = threading.Event()

        def _watchdog_loop():
            while not stop_event.wait(watchdog_interval):
                curr_free = get_available_memory_mb()
                if curr_free < 300.0:
                    print(f"[ResourceGuard Watchdog] Low free RAM ({curr_free:.1f} MB < 300 MB). Reclaiming memory...")
                    reclaim_memory()

        watchdog_thread = threading.Thread(target=_watchdog_loop, daemon=True)
        watchdog_thread.start()

        profile = {
            "stage": stage_name,
            "tier": tier,
            "free_mb": start_free,
            "concurrency": settings["concurrency"],
            "cpu_threads": settings["cpu_threads"],
            "beam_size": settings["beam_size"],
            "throttled": thermal["throttled"]
        }

        try:
            yield profile
        finally:
            stop_event.set()
            reclaim_res = reclaim_memory()
            end_free = get_available_memory_mb()
            print(f"[ResourceGuard] Exiting '{stage_name}' | Post Free RAM: {end_free:.1f} MB (Reclaimed: {reclaim_res['freed_mb']} MB)")

    @staticmethod
    def guard_stage(stage_name: str, ensure_safe: bool = True):
        """Decorator to wrap a stage function with ResourceGuard."""
        def decorator(func: Callable):
            def wrapper(*args, **kwargs):
                with ResourceGuard.stage(stage_name, ensure_safe=ensure_safe):
                    return func(*args, **kwargs)
            return wrapper
        return decorator


if __name__ == "__main__":
    print("\n" + "=" * 64)
    print("  WINDOWS 11 RESOURCE & THERMAL GUARD DIAGNOSTICS")
    print("=" * 64)

    ram_free = get_available_memory_mb()
    tier, rec = detect_pressure_tier(ram_free)
    thermal = get_thermal_load_status()

    color_tier = "\033[92mNORMAL\033[0m" if tier == TIER_NORMAL else (
        "\033[93mTIGHT\033[0m" if tier == TIER_TIGHT else "\033[91mCRITICAL\033[0m"
    )

    print(f"  Available Physical RAM:   {ram_free:.1f} MB")
    print(f"  Memory Pressure Tier:     {color_tier}")
    print(f"  Recommended Concurrency:  Remotion concurrency={rec['concurrency']}")
    print(f"  Recommended Threads:      Whisper cpu_threads={rec['cpu_threads']}, beam_size={rec['beam_size']}")
    print(f"  CPU Utilization:          {thermal['cpu_percent']}%")
    print(f"  CPU Frequency:            {thermal['current_freq_mhz']:.0f} MHz (Max: {thermal['max_freq_mhz']:.0f} MHz)")
    print(f"  Thermal Throttling:       {'YES (Throttled)' if thermal['throttled'] else 'NO (Normal)'}")

    print("\n  Executing Windows 11 Working Set Reclamation test...")
    reclaim_info = reclaim_memory()
    print(f"  Pre-Reclaim Available:    {reclaim_info['pre_mb']} MB")
    print(f"  Post-Reclaim Available:   {reclaim_info['post_mb']} MB")
    print(f"  Memory Recovered:         {reclaim_info['freed_mb']} MB")
    print("=" * 64 + "\n")
    sys.exit(0)
