"""
Hardware Acceleration Engine for Intel Iris Xe (11th Gen Core i5-1135G7).
Provides Intel Quick Sync Video (h264_qsv) detection with automatic CPU libx264 fallback,
and DirectML (DmlExecutionProvider) verification for background removal and thumbnails.
"""

import shutil
import subprocess
import sys
import threading
from pathlib import Path
from typing import Callable, Optional

# Ensure project root is in sys.path when executed directly
_ROOT_DIR = Path(__file__).resolve().parent.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from src.config import FFMPEG_BIN

_HW_CACHE: Optional[dict] = None
_HW_PROBE_STARTED = False
_CUDA_CACHE: Optional[tuple[bool, float]] = None


def fast_cuda_probe() -> tuple[bool, float]:
    """Non-blocking CUDA availability + VRAM probe avoiding 10-25s cold torch imports when no NVIDIA GPU exists."""
    global _CUDA_CACHE
    if _CUDA_CACHE is not None:
        return _CUDA_CACHE
    if "torch" in sys.modules:
        try:
            t_mod = sys.modules["torch"]
            ok = bool(t_mod.cuda.is_available())
            vram = round(t_mod.cuda.get_device_properties(0).total_memory / (1024**3), 2) if ok else 0.0
            _CUDA_CACHE = (ok, vram)
            return _CUDA_CACHE
        except Exception:
            pass
    has_nvidia_hw = bool(shutil.which("nvidia-smi") or Path("/dev/nvidia0").exists())
    if not has_nvidia_hw:
        _CUDA_CACHE = (False, 0.0)
        return _CUDA_CACHE
    try:
        import torch  # type: ignore
        ok = bool(torch.cuda.is_available())
        vram = round(torch.cuda.get_device_properties(0).total_memory / (1024**3), 2) if ok else 0.0
        _CUDA_CACHE = (ok, vram)
        return _CUDA_CACHE
    except Exception:
        _CUDA_CACHE = (False, 0.0)
        return _CUDA_CACHE

QSV_ENCODER_ARGS = [
    "-c:v", "h264_qsv",
    "-preset", "faster",
    "-global_quality", "21",
    "-look_ahead", "0",
    "-async_depth", "4"
]

CPU_ENCODER_ARGS = [
    "-c:v", "libx264",
    "-preset", "fast",
    "-crf", "20"
]


def init_iris_xe_opencl() -> bool:
    """Enables OpenCL hardware acceleration on Intel Iris Xe for OpenCV image operations."""
    try:
        import cv2
        if cv2.ocl.haveOpenCL():
            cv2.ocl.setUseOpenCL(True)
            return cv2.ocl.useOpenCL()
    except Exception:
        pass
    return False


def get_hw_decoder_args() -> list[str]:
    """Returns Intel QSV hardware decoder arguments if available for fast GPU decode."""
    info = detect_hw_accel()
    if info.get("qsv_available"):
        return ["-hwaccel", "qsv"]
    return []



def test_qsv_encoder() -> bool:
    """Verifies h264_qsv encoder availability and executes a 1-frame dummy encode test."""
    try:
        # 1. Check if h264_qsv is registered in FFmpeg encoders
        res = subprocess.run(
            [str(FFMPEG_BIN), "-hide_banner", "-encoders"],
            capture_output=True,
            text=True,
            timeout=8
        )
        if "h264_qsv" not in res.stdout:
            return False

        # 2. Run a 1-frame dummy encode test via lavfi
        test_cmd = [
            str(FFMPEG_BIN), "-y",
            "-f", "lavfi",
            "-i", "color=c=black:s=1280x720:d=0.04",
            "-c:v", "h264_qsv",
            "-preset", "faster",
            "-global_quality", "21",
            "-look_ahead", "0",
            "-f", "null",
            "-"
        ]
        test_res = subprocess.run(test_cmd, capture_output=True, text=True, timeout=10)
        return test_res.returncode == 0
    except Exception:
        return False


def test_directml_provider() -> bool:
    """Checks if DirectX 12 DirectML Execution Provider is available in onnxruntime."""
    try:
        import onnxruntime as ort
        providers = ort.get_available_providers()
        return "DmlExecutionProvider" in providers
    except Exception:
        return False


def detect_hw_accel(force_refresh: bool = False, non_blocking: bool = False) -> dict:
    """
    Detects hardware acceleration capabilities (Intel QSV & DirectML).
    Results are cached across stages to eliminate repeated dummy encodes.
    """
    global _HW_CACHE, _HW_PROBE_STARTED
    if _HW_CACHE is not None and not force_refresh:
        return _HW_CACHE

    if non_blocking and not force_refresh:
        if not _HW_PROBE_STARTED:
            _HW_PROBE_STARTED = True
            threading.Thread(target=detect_hw_accel, kwargs={"force_refresh": False, "non_blocking": False}, daemon=True).start()
        return {
            "qsv_available": False,
            "directml_available": False,
            "active_encoder": "libx264",
            "encoder_args": list(CPU_ENCODER_ARGS),
        }

    qsv = test_qsv_encoder()
    dml = test_directml_provider()

    _HW_CACHE = {
        "qsv_available": qsv,
        "directml_available": dml,
        "active_encoder": "h264_qsv" if qsv else "libx264",
        "encoder_args": list(QSV_ENCODER_ARGS) if qsv else list(CPU_ENCODER_ARGS)
    }
    return _HW_CACHE


def get_video_encoder_args(prefer_qsv: bool = True) -> list[str]:
    """Returns QSV encoder args if available and requested, otherwise CPU libx264."""
    info = detect_hw_accel()
    if prefer_qsv and info["qsv_available"]:
        return list(QSV_ENCODER_ARGS)
    return list(CPU_ENCODER_ARGS)


def run_ffmpeg_with_qsv_fallback(
    cmd_builder: Callable[[list[str]], list[str]],
    desc: str = "FFmpeg transcode"
) -> subprocess.CompletedProcess:
    """
    Executes an FFmpeg transcode command using Intel QSV hardware acceleration.
    Automatically retries with CPU libx264 if hardware encode fails.
    
    Args:
        cmd_builder: Callable that accepts encoder args and returns the full FFmpeg command list.
        desc: Short description for logging.
    """
    hw_info = detect_hw_accel()

    if hw_info["qsv_available"]:
        qsv_cmd = cmd_builder(list(QSV_ENCODER_ARGS))
        res = subprocess.run(qsv_cmd, capture_output=True, text=True)
        if res.returncode == 0:
            return res
        print(f"[HWAccel] Warning: QSV encode failed for {desc}. Falling back to CPU libx264:\n{res.stderr[-200:]}")

    # Software CPU fallback
    cpu_cmd = cmd_builder(list(CPU_ENCODER_ARGS))
    res_cpu = subprocess.run(cpu_cmd, capture_output=True, text=True)
    if res_cpu.returncode != 0:
        raise RuntimeError(f"FFmpeg transcode failed ({desc}):\n{res_cpu.stderr[-300:]}")
    return res_cpu


if __name__ == "__main__":
    print("\n" + "=" * 64)
    print("  INTEL IRIS XE HARDWARE ACCELERATION DIAGNOSTICS")
    print("=" * 64)

    info = detect_hw_accel(force_refresh=True)

    qsv_status = "\033[92mACTIVE (h264_qsv)\033[0m" if info["qsv_available"] else "\033[93mFALLBACK (libx264)\033[0m"
    dml_status = "\033[92mACTIVE (DmlExecutionProvider)\033[0m" if info["directml_available"] else "\033[93mFALLBACK (CPUExecutionProvider)\033[0m"

    print(f"  Intel Quick Sync Video:  {qsv_status}")
    print(f"  DirectX 12 DirectML:     {dml_status}")
    print(f"  Default Video Encoder:   {info['active_encoder']}")
    print(f"  Encoder Parameters:      {' '.join(info['encoder_args'])}")
    print("=" * 64 + "\n")

    sys.exit(0)
