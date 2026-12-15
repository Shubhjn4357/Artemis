"""C++20 Compiler Discovery, Compilation, and Raw RGB24 -> FFmpeg Video Piping."""

from __future__ import annotations

import os
import shutil
import subprocess
import uuid
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence

from src.config import get_ffmpeg_paths


def find_cpp_compiler() -> Optional[Dict[str, str]]:
    """Locate an available C++20 compiler (`clang++`, `g++`, `zig`, or `cl`)."""
    override = str(os.getenv("ARTEMIS_CPP_COMPILER") or "").strip()
    candidates = [override] if override else ["clang++", "g++", "c++", "zig", "cl"]
    for cand in candidates:
        if not cand:
            continue
        path = shutil.which(cand)
        if not path:
            continue
        name = Path(path).stem.lower()
        kind = "zig" if name == "zig" else ("msvc" if name == "cl" else "unix")
        return {"command": path, "name": name, "kind": kind}
    return None


def compile_cpp_binary(
    sources: Sequence[Path],
    output_binary: Path,
    include_dirs: Iterable[Path] = (),
    timeout_sec: int = 120,
) -> Dict[str, object]:
    """Compile one or more C++20 files into an optimized native executable."""
    compiler = find_cpp_compiler()
    if compiler is None:
        return {
            "ok": False,
            "error": "No C++20 compiler found (install clang++, g++, or zig).",
            "binary_path": "",
        }
    output_binary.parent.mkdir(parents=True, exist_ok=True)
    if os.name == "nt" and output_binary.suffix.lower() != ".exe":
        output_binary = output_binary.with_suffix(".exe")
    tmp_binary = output_binary.with_name(f".{output_binary.stem}.{uuid.uuid4().hex[:6]}{output_binary.suffix}")

    src_strs = [str(Path(s).resolve()) for s in sources]
    inc_strs = [str(Path(d).resolve()) for d in include_dirs]
    kind = compiler["kind"]
    exe = compiler["command"]

    if kind == "msvc":
        cmd: List[str] = [
            exe, "/nologo", "/std:c++20", "/O2", "/EHsc",
            *[f"/I{d}" for d in inc_strs],
            *src_strs,
            f"/Fe:{tmp_binary}",
        ]
    elif kind == "zig":
        cmd = [
            exe, "c++", "-std=c++20", "-O3", "-pthread",
            *[arg for d in inc_strs for arg in ("-I", d)],
            *src_strs, "-o", str(tmp_binary),
        ]
    else:
        cmd = [
            exe, "-std=c++20", "-O3", "-fno-math-errno", "-ffp-contract=fast", "-pthread",
            *[arg for d in inc_strs for arg in ("-I", d)],
            *src_strs, "-o", str(tmp_binary),
        ]

    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout_sec, check=False)
    ok = proc.returncode == 0 and tmp_binary.is_file()
    if ok:
        tmp_binary.replace(output_binary)
    else:
        tmp_binary.unlink(missing_ok=True)
    return {
        "ok": ok,
        "compiler": compiler["name"],
        "binary_path": str(output_binary) if ok else "",
        "error": (proc.stderr or proc.stdout or f"Compiler exited {proc.returncode}")[-1600:] if not ok else "",
    }


def render_binary_to_mp4(
    exe_cmd: Sequence[str],
    *,
    width: int,
    height: int,
    fps: int,
    total_frames: int,
    out_mp4: Path,
    cwd: Optional[Path] = None,
    crf: int = 18,
    title: str = "Artemis C++3D",
    timeout_sec: int = 360,
    output_width: Optional[int] = None,
    output_height: Optional[int] = None,
    crop_to_aspect: bool = False,
) -> Dict[str, object]:
    """Stream raw RGB24 frames from a compiled C++ binary directly into FFmpeg H.264."""
    ffmpeg_bin, _ = get_ffmpeg_paths()
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    tmp_mp4 = out_mp4.with_suffix(".tmp.mp4")
    target_w = int(output_width or width)
    target_h = int(output_height or height)
    if crop_to_aspect and target_w > 0 and target_h > 0:
        scale_prefix = (
            f"scale={target_w}:{target_h}:force_original_aspect_ratio=increase:flags=lanczos,"
            f"crop={target_w}:{target_h},"
        )
    elif target_w != width or target_h != height:
        scale_prefix = f"scale={target_w}:{target_h}:flags=lanczos,"
    else:
        scale_prefix = ""

    ffmpeg_cmd = [
        ffmpeg_bin, "-hide_banner", "-nostdin", "-loglevel", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{width}x{height}",
        "-framerate", str(fps), "-i", "pipe:0", "-an",
        "-vf", f"{scale_prefix}scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v", "libx264", "-preset", "fast", "-crf", str(crf),
        "-g", str(max(1, fps)),
        "-colorspace", "bt709", "-color_trc", "bt709", "-color_primaries", "bt709",
        "-movflags", "+faststart",
        "-metadata", f"title={title}",
        str(tmp_mp4),
    ]

    with subprocess.Popen(
        list(exe_cmd),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        cwd=str(cwd) if cwd else None,
    ) as renderer:
        ff_proc = subprocess.run(
            ffmpeg_cmd,
            stdin=renderer.stdout,
            capture_output=True,
            timeout=timeout_sec,
            check=False,
        )
        if renderer.stdout:
            renderer.stdout.close()
        cpp_stderr = renderer.stderr.read().decode("utf-8", errors="replace") if renderer.stderr else ""
        cpp_rc = renderer.wait(timeout=30)

    if cpp_rc != 0 or ff_proc.returncode != 0 or not tmp_mp4.is_file():
        tmp_mp4.unlink(missing_ok=True)
        ff_err = ff_proc.stderr.decode("utf-8", errors="replace") if isinstance(ff_proc.stderr, bytes) else str(ff_proc.stderr or "")
        return {
            "ok": False,
            "output_path": "",
            "error": f"C++ rc={cpp_rc}, FFmpeg rc={ff_proc.returncode}: {(cpp_stderr or ff_err)[-800:]}",
        }

    tmp_mp4.replace(out_mp4)
    return {
        "ok": True,
        "output_path": str(out_mp4),
        "frames": total_frames,
        "fps": fps,
        "width": target_w,
        "height": target_h,
    }
