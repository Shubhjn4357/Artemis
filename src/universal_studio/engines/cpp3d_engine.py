"""Cpp3DEngine Adapter: Permanent C++20 Software-Rasterized 3D Renderer backed by 630 C++ 3D Styles."""

from __future__ import annotations

import json
import shutil
import subprocess
import wave
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import get_ffmpeg_paths
from src.cpp_3d_styles.catalog import extract_cpp_style, get_cpp_style, resolve_cpp_style_id
from src.cpp_3d_styles.compiler import compile_cpp_binary, find_cpp_compiler, render_binary_to_mp4
from src.cpp_3d_styles.native_renderer import render_native_storyboard_video, render_native_study_clip
from src.cpp_3d_styles.parametric_stage import (
    generate_parametric_cpp_source,
    render_parametric_fallback_clip,
)
from src.universal_studio.engines.base import BaseVideoEngine
from src.universal_studio.schemas import (
    CreativeBrief,
    EngineRenderResult,
    UniversalStoryboard,
    VisualIdentity,
)


def _audio_duration_sec(audio_path: Optional[Path]) -> float:
    if not audio_path or not audio_path.is_file():
        return 0.0
    try:
        with wave.open(str(audio_path), "rb") as wf:
            return wf.getnframes() / float(max(1, wf.getframerate()))
    except Exception:
        pass
    try:
        _, ffprobe_bin = get_ffmpeg_paths()
        res = subprocess.run(
            [ffprobe_bin, "-v", "quiet", "-print_format", "json", "-show_format", str(audio_path)],
            capture_output=True, text=True, timeout=15, check=False,
        )
        if res.returncode == 0:
            return float(json.loads(res.stdout).get("format", {}).get("duration") or 0.0)
    except Exception:
        pass
    return 0.0


def _burn_ass_subtitles(silent_mp4: Path, ass_path: Optional[Path], out_mp4: Path) -> Path:
    if not ass_path or not ass_path.is_file():
        return silent_mp4
    ffmpeg_bin, _ = get_ffmpeg_paths()
    escaped_ass = str(ass_path).replace("\\", "/").replace(":", "\\:")
    proc = subprocess.run(
        [
            ffmpeg_bin, "-y", "-v", "error",
            "-i", str(silent_mp4),
            "-vf", f"subtitles='{escaped_ass}'",
            "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p",
            "-an", str(out_mp4),
        ],
        capture_output=True, text=True, timeout=180, check=False,
    )
    return out_mp4 if proc.returncode == 0 and out_mp4.is_file() else silent_mp4


def render_cpp_study_preview(
    style_key: Any,
    out_mp4: Path,
    *,
    work_dir: Path,
    width: int = 640,
    height: int = 360,
    frames: int = 72,
) -> Dict[str, Any]:
    """Compile and render a live MP4 preview using the genuine cpp-3d-styles C++20 source."""
    style_item = get_cpp_style(style_key)
    if not style_item:
        return {"ok": False, "error": f"Style '{style_key}' not found"}
    if find_cpp_compiler() is None:
        return {"ok": False, "error": "No C++20 compiler installed (clang++/g++/zig)."}

    native = render_native_study_clip(
        style_item,
        out_mp4,
        width=width,
        height=height,
        fps=24,
        start_frame=24,
        frame_count=frames,
        study_w=width,
        study_h=height,
        title=f"{style_item['name']} (#{style_item['number']})",
    )
    if native and native.get("ok"):
        return {**native, "frames": frames, "fps": 24, "width": width, "height": height}

    fps = 24
    cpp_src = generate_parametric_cpp_source(
        style_item,
        [{"duration_sec": frames / float(fps), "purpose": "hook"}],
        width=width,
        height=height,
        fps=fps,
        total_frames=frames,
    )
    src_file = work_dir / f"preview_{style_item['number']}.cpp"
    src_file.parent.mkdir(parents=True, exist_ok=True)
    src_file.write_text(cpp_src, encoding="utf-8")
    comp = compile_cpp_binary([src_file], work_dir / f"preview_{style_item['number']}")
    if not comp.get("ok"):
        return {"ok": False, "error": comp.get("error") or "C++ compile failed"}
    return render_binary_to_mp4(
        [comp["binary_path"], str(width), str(height), "0", str(frames)],
        width=width, height=height, fps=fps, total_frames=frames,
        out_mp4=out_mp4, title=f"{style_item['name']} (#{style_item['number']})",
    )


class Cpp3DEngine(BaseVideoEngine):
    """Primary C++20 3D procedural renderer integrating all 630 cpp-3d-styles recipes."""

    name = "cpp3d"
    display_name = "C++20 3D Styles Engine (630 Styles)"

    def capabilities(self) -> List[str]:
        return [
            "cpp20_software_rasterizer",
            "630_native_cpp20_studies",
            "stylized_reflections_and_optics",
            "beat_synced_camera_motion",
            "lufs_14_audio_and_ass_captions",
        ]

    def missing_dependencies(self) -> List[str]:
        missing: List[str] = []
        if find_cpp_compiler() is None:
            missing.append("C++20 compiler (clang++, g++, or zig)")
        try:
            get_ffmpeg_paths()
        except Exception:
            if not shutil.which("ffmpeg"):
                missing.append("ffmpeg")
        return missing

    def is_available(self) -> bool:
        return len(self.missing_dependencies()) == 0

    def _resolve_style(self, brief: CreativeBrief, visual_identity: VisualIdentity, storyboard: UniversalStoryboard) -> Dict[str, Any]:
        explicit = storyboard.project.get("cpp_style_id") or visual_identity.art_direction or brief.title
        return resolve_cpp_style_id(str(explicit or ""), prompt=brief.title, genre=brief.genre)

    def prepare_project(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> Dict[str, Any]:
        project_dir.mkdir(parents=True, exist_ok=True)
        style_item = self._resolve_style(brief, visual_identity, storyboard)
        ref_dir = project_dir / "cpp_reference"
        if not ref_dir.exists():
            try:
                extract_cpp_style(style_item["number"], ref_dir)
            except Exception:
                pass
        cfg_path = project_dir / "animation" / "cpp3d_scene_plan.json"
        cfg_path.parent.mkdir(parents=True, exist_ok=True)
        cfg_path.write_text(
            json.dumps(
                {
                    "engine": self.name,
                    "cpp_style_id": style_item["style_id"],
                    "cpp_style_number": style_item["number"],
                    "cpp_style_name": style_item["name"],
                    "palette": style_item["palette"],
                    "scenes": [
                        {"id": s.id, "start": s.start, "end": s.end, "purpose": s.purpose, "narration": s.narration}
                        for s in storyboard.scenes
                    ],
                },
                indent=2,
            ),
            encoding="utf-8",
        )
        return {"cpp3d_scene_plan": str(cfg_path), "cpp_style": style_item}

    def render(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> EngineRenderResult:
        if not self.is_available():
            return EngineRenderResult(
                engine_name=self.name,
                status="blocked",
                missing_dependency=", ".join(self.missing_dependencies()),
            )

        prep = self.prepare_project(project_dir, brief, visual_identity, storyboard)
        style_item = prep["cpp_style"]
        width = int(brief.width or 1080)
        height = int(brief.height or 1920)
        fps = 24

        audio_raw = str(storyboard.project.get("cpp3d_audio_path") or "").strip()
        audio_path = Path(audio_raw) if audio_raw else None
        if (audio_path is None or not audio_path.is_file()) and any(s.narration.strip() for s in storyboard.scenes):
            try:
                from src.autopilot.voice_synthesizer import synthesize_story_voiceover
                auto_wav = project_dir / "voiceover.wav"
                v_res = synthesize_story_voiceover(
                    {
                        "topic": brief.title,
                        "total_duration_sec": float(brief.target_duration_sec or 30.0),
                        "scenes": [{"narration": s.narration} for s in storyboard.scenes],
                    },
                    auto_wav,
                    [brief.language or "en"],
                )
                if v_res.get("ok") and not v_res.get("fallback") and auto_wav.is_file():
                    audio_path = auto_wav
            except Exception:
                pass

        target_dur = float(brief.target_duration_sec or sum(max(1.5, s.end - s.start) for s in storyboard.scenes) or 30.0)
        voice_dur = _audio_duration_sec(audio_path)
        duration = max(4.0, target_dur, voice_dur + 0.35 if voice_dur > 1.0 else 0.0)
        total_frames = max(24, int(round(duration * fps)))

        scene_rows = [
            {
                "duration_sec": max(1.5, s.end - s.start),
                "purpose": s.purpose,
                "action": (s.visual or {}).get("visual_direction") or s.narration,
            }
            for s in storyboard.scenes
        ]

        cpp_dir = project_dir / "cpp_build"
        cpp_dir.mkdir(parents=True, exist_ok=True)
        silent_mp4 = project_dir / "out.silent.mp4"
        explicit_raw = str(storyboard.project.get("cpp_style_id") or visual_identity.art_direction or "").strip().lower()
        auto_vary = bool(storyboard.project.get("cpp_auto_vary")) or (
            explicit_raw in {"", "auto", "cpp_auto"} or explicit_raw.startswith("lumreels_")
        )

        compiled_mode = "native_cpp20_multi_scene"
        compiler_name = "cpp20"
        source_ref = str(cpp_dir / "shot.cpp")
        scene_styles: List[Dict[str, Any]] = []

        native_res = render_native_storyboard_video(
            style_item,
            scene_rows,
            silent_mp4,
            work_dir=cpp_dir,
            topic=brief.title or style_item["name"],
            width=width,
            height=height,
            fps=fps,
            total_frames=total_frames,
            auto_vary=auto_vary,
        )
        if native_res and native_res.get("ok") and silent_mp4.is_file():
            compiled_mode = str(native_res.get("compile_mode") or compiled_mode)
            compiler_name = str(native_res.get("compiler") or compiler_name)
            scene_styles = list(native_res.get("scene_styles") or [])
            if scene_styles and scene_styles[0].get("main_cpp"):
                source_ref = str(scene_styles[0]["main_cpp"])
        else:
            fb_res = render_parametric_fallback_clip(
                style_item,
                scene_rows,
                silent_mp4,
                work_dir=cpp_dir,
                topic=brief.title or style_item["name"],
                width=width,
                height=height,
                fps=fps,
                total_frames=total_frames,
                compile_fn=compile_cpp_binary,
                render_fn=render_binary_to_mp4,
            )
            if not fb_res.get("ok"):
                return EngineRenderResult(
                    engine_name=self.name,
                    status="error",
                    error=str(fb_res.get("error") or "C++3D fallback render failed"),
                )
            compiled_mode = str(fb_res.get("compile_mode") or "parametric_cpp20")
            compiler_name = str(fb_res.get("compiler") or compiler_name)
            source_ref = str(fb_res.get("source_cpp") or source_ref)

        ass_raw = str(storyboard.project.get("cpp3d_ass_path") or "").strip()
        visual_mp4 = _burn_ass_subtitles(
            silent_mp4,
            Path(ass_raw) if ass_raw else None,
            project_dir / "out.captioned.mp4",
        )

        out_mp4 = project_dir / "out.mp4"
        from src.video_engine.lumreels_audio import swap_video_audio, synthesize_layered_soundtrack
        bed_wav = project_dir / "soundtrack_bed.wav"
        bed_res = synthesize_layered_soundtrack(
            bed_wav,
            duration_sec=duration,
            mood=str(style_item.get("mood") or "suspense").lower(),
            hook_sec=min(3.0, duration * 0.25),
            twist_sec=min(duration - 2.0, duration * 0.55),
        )
        mix = swap_video_audio(
            visual_mp4,
            out_mp4,
            voice_path=audio_path if (audio_path and audio_path.is_file()) else None,
            music_path=bed_wav if (bed_res.get("ok") and bed_wav.is_file()) else None,
        )
        if not mix.get("ok") or not out_mp4.is_file():
            return EngineRenderResult(
                engine_name=self.name,
                status="error",
                error=str(mix.get("error") or "Audio mix failed"),
            )

        return EngineRenderResult(
            engine_name=self.name,
            status="rendered",
            output_path=str(out_mp4),
            width=width,
            height=height,
            fps=fps,
            duration_sec=duration,
            metadata={
                "renderer": "cpp3d_software_rasterizer",
                "compile_mode": compiled_mode,
                "compiler": compiler_name,
                "cpp_style_id": style_item["style_id"],
                "cpp_style_number": style_item["number"],
                "cpp_style_name": style_item["name"],
                "scene_styles": scene_styles,
                "frames": total_frames,
                "source_cpp": source_ref,
            },
        )
