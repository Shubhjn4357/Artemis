"""C++20 Procedural 3D Scene Generator & Optional LLM C++ Adaptation for 630 Styles."""

from __future__ import annotations

import json
import os
from typing import Any, Dict, List, Optional

from src.cpp_3d_styles.scene_template import render_procedural_cpp_source


def _hex_to_rgb_floats(hex_color: str, fallback: tuple[float, float, float]) -> tuple[float, float, float]:
    s = str(hex_color or "").strip().lstrip("#")
    if len(s) != 6:
        return fallback
    try:
        return (int(s[0:2], 16) / 255.0, int(s[2:4], 16) / 255.0, int(s[4:6], 16) / 255.0)
    except ValueError:
        return fallback


def _style_lighting_flags(style_item: Dict[str, Any]) -> Dict[str, float]:
    light = str(style_item.get("light") or "").lower()
    mood = str(style_item.get("mood") or "").lower()
    movement = str(style_item.get("movement") or "").lower()
    camera = str(style_item.get("camera") or "").lower()
    scale = str(style_item.get("scale") or "").lower()
    desc = str(style_item.get("description") or "").lower()

    wet_floor = 1.0 if ("night" in light or "reflect" in light or "underwater" in light or "wet" in desc) else 0.35
    fog_density = 0.045 if ("night" in light or "eerie" in mood or "dreamlike" in mood or "underwater" in light) else 0.018
    rim_boost = 1.35 if ("backlit" in light or "emissive" in light or "chiaroscuro" in light) else 0.75
    cam_orbit = 1.0 if ("orbit" in camera or "turn" in movement or "fly" in camera) else 0.45
    cam_push = 1.0 if ("push" in camera or "track" in camera or "follow" in camera) else 0.35
    is_cosmic = 1.0 if ("cosmic" in scale or "microscopic" in scale) else 0.0
    return {
        "wet_floor": wet_floor,
        "fog_density": fog_density,
        "rim_boost": rim_boost,
        "cam_orbit": cam_orbit,
        "cam_push": cam_push,
        "is_cosmic": is_cosmic,
    }


def generate_parametric_cpp_source(
    style_item: Dict[str, Any],
    scenes: List[Dict[str, Any]],
    *,
    width: int,
    height: int,
    fps: int,
    total_frames: int,
) -> str:
    """Generate a self-contained C++20 CPU software-rasterizer scene driven by recipe palette, light, camera, and story beats."""
    palette = list(style_item.get("palette") or ["#0f172a", "#1e3a5f", "#38bdf8", "#f59e0b", "#f8fafc"])
    while len(palette) < 5:
        palette.append(palette[-1])

    beat_ends: List[float] = []
    beat_modes: List[int] = []
    cursor = 0.0
    total_dur = max(1.0, total_frames / float(max(1, fps)))
    for idx, sc in enumerate(scenes or [{"duration_sec": total_dur, "purpose": "hook"}]):
        dur = max(1.5, float(sc.get("duration_sec") or sc.get("duration") or (total_dur / max(1, len(scenes)))))
        cursor += dur
        beat_ends.append(cursor)
        purpose = str(sc.get("purpose") or "").lower()
        mode = 0
        if "twist" in purpose or "climax" in purpose or "reveal" in purpose:
            mode = 2
        elif "payoff" in purpose or "resolution" in purpose:
            mode = 3
        elif idx % 2 == 1:
            mode = 1
        beat_modes.append(mode)

    if beat_ends:
        scale_t = total_dur / max(0.01, beat_ends[-1])
        beat_ends = [round(b * scale_t, 4) for b in beat_ends]
        beat_ends[-1] = total_dur

    return render_procedural_cpp_source(
        style_number=int(style_item.get("number", 503)),
        style_name=str(style_item.get("name", "Style")),
        c0=_hex_to_rgb_floats(palette[0], (0.06, 0.09, 0.14)),
        c1=_hex_to_rgb_floats(palette[1], (0.14, 0.24, 0.35)),
        c2=_hex_to_rgb_floats(palette[2], (0.22, 0.74, 0.97)),
        c3=_hex_to_rgb_floats(palette[3], (0.96, 0.62, 0.04)),
        c4=_hex_to_rgb_floats(palette[4], (0.97, 0.98, 0.99)),
        flags=_style_lighting_flags(style_item),
        beat_ends_cpp=", ".join(f"{v:.4f}f" for v in beat_ends),
        beat_modes_cpp=", ".join(str(m) for m in beat_modes),
        num_beats=len(beat_ends),
        width=width,
        height=height,
        fps=fps,
        total_frames=total_frames,
    )


def try_llm_cpp_adaptation(
    style_item: Dict[str, Any],
    scenes: List[Dict[str, Any]],
    *,
    topic: str,
    width: int,
    height: int,
    fps: int,
    total_frames: int,
) -> Optional[str]:
    """Optionally ask a connected HF Router / local Coder LLM to tailor a --solo C++20 scene."""
    if os.getenv("ARTEMIS_ENABLE_LLM_CPP_ADAPT", "false").strip().lower() not in {"1", "true", "yes"}:
        return None
    hf_token = str(os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_HUB_TOKEN") or "").strip()
    if not hf_token:
        return None
    try:
        import requests

        raw_recipe = style_item.get("raw_recipe") or {}
        r_body = raw_recipe.get("recipe") or {}
        sys_msg = (
            "Write ONE complete, self-contained C++20 file using only standard headers "
            "(<cmath>,<cstdint>,<cstdio>,<cstdlib>,<vector>,<algorithm>,<thread>). "
            "CLI signature: main(int argc, char** argv) reading w=atoi(argv[1]), h=atoi(argv[2]), "
            "first=atoi(argv[3]), count=atoi(argv[4]), writing count raw RGB24 frames (w*h*3 bytes each) "
            "to stdout. Return ONLY C++ code without markdown fences."
        )
        user_msg = json.dumps(
            {
                "topic": topic,
                "style": style_item.get("name"),
                "palette": style_item.get("palette"),
                "form": r_body.get("form"),
                "surface": r_body.get("surface"),
                "optics": r_body.get("optics"),
                "width": width,
                "height": height,
                "fps": fps,
                "total_frames": total_frames,
                "beats": [
                    {"purpose": s.get("purpose"), "action": s.get("action") or s.get("visual_direction")}
                    for s in scenes[:6]
                ],
            },
            ensure_ascii=False,
        )
        resp = requests.post(
            "https://router.huggingface.co/v1/chat/completions",
            headers={"Authorization": f"Bearer {hf_token}", "Content-Type": "application/json"},
            json={
                "model": "Qwen/Qwen2.5-Coder-32B-Instruct",
                "messages": [{"role": "system", "content": sys_msg}, {"role": "user", "content": user_msg}],
                "temperature": 0.3,
                "max_tokens": 3500,
            },
            timeout=45,
        )
        if not resp.ok:
            return None
        code = str((((resp.json().get("choices") or [{}])[0].get("message") or {}).get("content")) or "").strip()
        code = code.removeprefix("```cpp").removeprefix("```c++").removeprefix("```").removesuffix("```").strip()
        if "int main(" in code and "fwrite" in code:
            return code
    except (ValueError, KeyError, OSError):
        return None
    return None


def render_parametric_fallback_clip(
    style_item: Dict[str, Any],
    scene_rows: List[Dict[str, Any]],
    out_mp4: Path,
    *,
    work_dir: Path,
    topic: str,
    width: int,
    height: int,
    fps: int,
    total_frames: int,
    compile_fn: Any,
    render_fn: Any,
) -> Dict[str, Any]:
    """Compile and render parametric/LLM-adapted C++20 fallback when native study build is unavailable."""
    render_w = min(width, 540)
    render_h = max(64, int(round(render_w * (height / float(max(1, width))))) & ~1)
    shot_cpp = work_dir / "shot.cpp"
    bin_path = work_dir / "render_shot"

    adapted_code = try_llm_cpp_adaptation(
        style_item,
        scene_rows,
        topic=topic,
        width=render_w,
        height=render_h,
        fps=fps,
        total_frames=total_frames,
    )
    compiled_mode = "parametric_cpp20"
    comp: Dict[str, Any] = {}
    if adapted_code:
        shot_cpp.write_text(adapted_code, encoding="utf-8")
        comp = compile_fn([shot_cpp], bin_path)
        if comp.get("ok"):
            compiled_mode = "llm_adapted_cpp20"
        else:
            adapted_code = None

    if not adapted_code:
        shot_cpp.write_text(
            generate_parametric_cpp_source(
                style_item,
                scene_rows,
                width=render_w,
                height=render_h,
                fps=fps,
                total_frames=total_frames,
            ),
            encoding="utf-8",
        )
        comp = compile_fn([shot_cpp], bin_path)
        if not comp.get("ok"):
            return {"ok": False, "error": f"C++20 compilation failed: {comp.get('error')}"}

    render_res = render_fn(
        [comp["binary_path"], str(render_w), str(render_h), "0", str(total_frames)],
        width=render_w,
        height=render_h,
        fps=fps,
        total_frames=total_frames,
        out_mp4=out_mp4,
        cwd=work_dir,
        title=topic or style_item["name"],
        output_width=width,
        output_height=height,
    )
    if not render_res.get("ok"):
        return {"ok": False, "error": str(render_res.get("error") or "C++3D frame render failed")}

    return {
        "ok": True,
        "compile_mode": compiled_mode,
        "compiler": comp.get("compiler") or "cpp20",
        "source_cpp": str(shot_cpp),
    }
