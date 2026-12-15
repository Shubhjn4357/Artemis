"""Native C++20 Compiler & Multi-Scene Runner for the 630 cpp-3d-styles Binaries."""

from __future__ import annotations

import os
import re
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import WORKSPACE_DIR, get_ffmpeg_paths
from src.cpp_3d_styles.atlas_queries import find_similar_cpp_styles
from src.cpp_3d_styles.catalog import extract_cpp_style, search_cpp_styles
from src.cpp_3d_styles.compiler import compile_cpp_binary, find_cpp_compiler, render_binary_to_mp4

NATIVE_MAX_FRAMES = 144


def _detect_take_arg(ref_dir: Path, style_item: Dict[str, Any]) -> str:
    """Resolve the CLI take selector ('a'..'d') expected by the extracted study binary."""
    ps_path = ref_dir / "tools" / "print_study.py"
    if ps_path.is_file():
        txt = ps_path.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r"exe\s*=\s*\[\s*str\([^)]+\)\s*,\s*['\"]([a-d])['\"]\s*\]", txt)
        if m:
            return m.group(1)
        return "a"
    raw_code = str(
        style_item.get("code")
        or (style_item.get("raw_recipe") or {}).get("id")
        or "01a"
    ).strip().lower()
    if raw_code and raw_code[-1] in {"a", "b", "c", "d"}:
        return raw_code[-1]
    return "a"


def prepare_native_study_binary(style_item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Extract and compile (cached) the real C++20 3D binary for a catalog style."""
    if find_cpp_compiler() is None:
        return None
    num = int(style_item["number"])
    cache_root = WORKSPACE_DIR / "cpp3d_bin_cache" / f"style_{num}"
    ref_dir = cache_root / "ref"
    if not (ref_dir / "src").is_dir():
        try:
            extract_cpp_style(num, ref_dir)
        except Exception:
            return None

    main_cpp = next((ref_dir / "src").rglob("main.cpp"), None)
    if not main_cpp or not main_cpp.is_file():
        return None

    take_arg = _detect_take_arg(ref_dir, style_item)
    bin_path = cache_root / f"render_{num}"
    exe_path = bin_path.with_suffix(".exe") if os.name == "nt" else bin_path
    if not exe_path.is_file():
        comp = compile_cpp_binary(
            [main_cpp],
            bin_path,
            include_dirs=[main_cpp.parent],
            timeout_sec=120,
        )
        if not comp.get("ok") or not comp.get("binary_path"):
            return None
        exe_path = Path(str(comp["binary_path"]))
        compiler_name = str(comp.get("compiler") or "cpp20")
    else:
        compiler_name = (find_cpp_compiler() or {}).get("name", "cpp20")

    return {
        "binary_path": str(exe_path),
        "cwd": main_cpp.parent,
        "take_arg": take_arg,
        "compiler": compiler_name,
        "main_cpp": str(main_cpp),
    }


def render_native_study_clip(
    style_item: Dict[str, Any],
    out_mp4: Path,
    *,
    width: int,
    height: int,
    fps: int = 24,
    start_frame: int = 0,
    frame_count: int = 72,
    study_w: int = 512,
    study_h: int = 288,
    title: str = "Artemis C++3D",
) -> Optional[Dict[str, Any]]:
    """Render frames from a compiled cpp-3d-styles study into a target-aspect H.264 clip."""
    prepared = prepare_native_study_binary(style_item)
    if not prepared:
        return None

    safe_start = max(0, min(NATIVE_MAX_FRAMES - 24, int(start_frame)))
    render_frames = max(24, min(NATIVE_MAX_FRAMES - safe_start, int(frame_count)))
    raw_mp4 = out_mp4.with_suffix(".native_seg.mp4")

    res = render_binary_to_mp4(
        [
            prepared["binary_path"],
            prepared["take_arg"],
            str(study_w),
            str(study_h),
            str(safe_start),
            str(render_frames),
        ],
        width=study_w,
        height=study_h,
        fps=fps,
        total_frames=render_frames,
        out_mp4=raw_mp4,
        cwd=prepared["cwd"],
        title=title,
        output_width=width,
        output_height=height,
        crop_to_aspect=(width != height and (width < height or abs((width / float(max(1, height))) - (study_w / float(study_h))) > 0.08)),
    )
    if not res.get("ok") or not raw_mp4.is_file():
        return None

    if frame_count <= render_frames:
        raw_mp4.replace(out_mp4)
    else:
        ffmpeg_bin, _ = get_ffmpeg_paths()
        dur_sec = max(1.0, frame_count / float(max(1, fps)))
        loop_proc = subprocess.run(
            [
                ffmpeg_bin, "-y", "-v", "error",
                "-stream_loop", "-1",
                "-i", str(raw_mp4),
                "-t", f"{dur_sec:.3f}",
                "-r", str(fps),
                "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                "-g", str(max(1, fps)),
                "-pix_fmt", "yuv420p",
                "-colorspace", "bt709", "-color_trc", "bt709", "-color_primaries", "bt709",
                "-an",
                str(out_mp4),
            ],
            capture_output=True, text=True, timeout=180, check=False,
        )
        raw_mp4.unlink(missing_ok=True)
        if loop_proc.returncode != 0 or not out_mp4.is_file():
            return None

    return {
        "ok": True,
        "output_path": str(out_mp4),
        "compiler": prepared["compiler"],
        "main_cpp": prepared["main_cpp"],
        "style_id": style_item["style_id"],
        "style_number": style_item["number"],
        "style_name": style_item["name"],
    }


def select_scene_styles(
    primary_style: Dict[str, Any],
    scene_rows: List[Dict[str, Any]],
    *,
    auto_vary: bool,
    topic: str,
) -> List[Dict[str, Any]]:
    """Choose a coherent primary or beat-matched C++ 3D style per storyboard scene."""
    if not scene_rows:
        return [primary_style]
    if not auto_vary:
        return [primary_style for _ in scene_rows]

    chosen: List[Dict[str, Any]] = [primary_style]
    used_nums = {int(primary_style["number"])}
    similars = find_similar_cpp_styles(primary_style["number"], limit=16)

    for sc in scene_rows[1:]:
        query = f"{topic} {sc.get('purpose') or ''} {sc.get('action') or ''}".strip()
        picked: Optional[Dict[str, Any]] = None
        if query:
            hits = search_cpp_styles(query, limit=6).get("items") or []
            picked = next((item for item in hits if int(item["number"]) not in used_nums), None)
        if picked is None:
            picked = next((item for item in similars if int(item["number"]) not in used_nums), None)
        if picked is None:
            picked = primary_style
        used_nums.add(int(picked["number"]))
        chosen.append(picked)
    return chosen


def concat_mp4_segments(segments: List[Path], out_mp4: Path) -> bool:
    """Losslessly concatenate matching H.264/yuv420p segment files via FFmpeg."""
    if not segments:
        return False
    if len(segments) == 1:
        if segments[0].resolve() != out_mp4.resolve():
            out_mp4.parent.mkdir(parents=True, exist_ok=True)
            segments[0].replace(out_mp4)
        return out_mp4.is_file()

    ffmpeg_bin, _ = get_ffmpeg_paths()
    concat_txt = out_mp4.with_suffix(".concat.txt")
    concat_txt.write_text(
        "\n".join(f"file '{p.resolve().as_posix()}'" for p in segments),
        encoding="utf-8",
    )
    proc = subprocess.run(
        [
            ffmpeg_bin, "-y", "-v", "error",
            "-f", "concat", "-safe", "0",
            "-i", str(concat_txt),
            "-c", "copy",
            "-movflags", "+faststart",
            str(out_mp4),
        ],
        capture_output=True, text=True, timeout=180, check=False,
    )
    concat_txt.unlink(missing_ok=True)
    return proc.returncode == 0 and out_mp4.is_file()


def render_native_storyboard_video(
    primary_style: Dict[str, Any],
    scene_rows: List[Dict[str, Any]],
    out_mp4: Path,
    *,
    work_dir: Path,
    topic: str,
    width: int,
    height: int,
    fps: int,
    total_frames: int,
    auto_vary: bool,
) -> Optional[Dict[str, Any]]:
    """Compile and stitch real cpp-3d-styles binaries across every storyboard beat."""
    if find_cpp_compiler() is None:
        return None
    scenes = scene_rows or [{"duration_sec": total_frames / float(max(1, fps)), "purpose": "hook", "action": topic}]
    styles = select_scene_styles(primary_style, scenes, auto_vary=auto_vary, topic=topic)
    raw_durs = [max(1.5, float(sc.get("duration_sec") or 4.0)) for sc in scenes]
    dur_sum = max(0.01, sum(raw_durs))
    target_total = max(1.0, total_frames / float(max(1, fps)))
    frame_allocs = [max(24, int(round((d / dur_sum) * total_frames))) for d in raw_durs]
    if frame_allocs:
        diff = total_frames - sum(frame_allocs)
        frame_allocs[-1] = max(24, frame_allocs[-1] + diff)

    work_dir.mkdir(parents=True, exist_ok=True)
    segments: List[Path] = []
    used_styles: List[Dict[str, Any]] = []
    compiler_used = "cpp20"

    for idx, (style_choice, count_f) in enumerate(zip(styles, frame_allocs)):
        seg_mp4 = work_dir / f"native_scene_{idx + 1:02d}.mp4"
        start_f = (idx * 36) % 96
        rendered = render_native_study_clip(
            style_choice,
            seg_mp4,
            width=width,
            height=height,
            fps=fps,
            start_frame=start_f,
            frame_count=count_f,
            study_w=512,
            study_h=288,
            title=f"{topic[:48]} · {style_choice['name']}",
        )
        if not rendered or not seg_mp4.is_file():
            for seg in segments:
                seg.unlink(missing_ok=True)
            return None
        segments.append(seg_mp4)
        compiler_used = str(rendered.get("compiler") or compiler_used)
        used_styles.append({
            "scene": idx + 1,
            "style_id": style_choice["style_id"],
            "name": style_choice["name"],
            "main_cpp": rendered.get("main_cpp"),
        })

    if not concat_mp4_segments(segments, out_mp4):
        return None
    for seg in segments:
        if seg.resolve() != out_mp4.resolve():
            seg.unlink(missing_ok=True)

    return {
        "ok": True,
        "output_path": str(out_mp4),
        "compiler": compiler_used,
        "compile_mode": "native_cpp20_multi_scene" if len(used_styles) > 1 else "native_cpp20_study",
        "scene_styles": used_styles,
        "frames": sum(frame_allocs),
        "duration_sec": target_total,
    }
