"""
LumReelsEngine Adapter: Deterministic HTML/SVG/WebGL/Canvas scene renderer.
Renders `VideoScene.define({ duration, render(t) })` frame-by-frame via Playwright Chromium
and pipes directly into FFmpeg H.264 + AAC (-14 LUFS) with zero external JS build deps.
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.universal_studio.engines.base import BaseVideoEngine
from src.universal_studio.schemas import (
    CreativeBrief,
    EngineRenderResult,
    UniversalStoryboard,
    VisualIdentity,
)


class LumReelsEngine(BaseVideoEngine):
    """Deterministic frame-accurate VideoScene.define({ duration, render(t) }) engine."""

    name = "lumreels"
    display_name = "LumReels Deterministic Scene Engine"

    def capabilities(self) -> List[str]:
        return [
            "deterministic_html_canvas",
            "isometric_3d_voxel",
            "kinetic_typography",
            "inline_moving_camera",
            "lufs_14_audio_mix",
        ]

    def missing_dependencies(self) -> List[str]:
        missing: List[str] = []
        if not shutil.which("ffmpeg"):
            missing.append("ffmpeg")
        try:
            import playwright  # noqa: F401
        except ImportError:
            missing.append("playwright")
        return missing

    def is_available(self) -> bool:
        return len(self.missing_dependencies()) == 0

    def render_scene_html(
        self,
        project_dir: Path,
        scene_html: str,
        width: int = 1080,
        height: int = 1920,
        fps: int = 24,
        audio_path: Optional[Path] = None,
    ) -> Dict[str, Any]:
        """Write scene/index.html and render deterministically via Playwright -> FFmpeg pipe."""
        project_dir.mkdir(parents=True, exist_ok=True)
        scene_dir = project_dir / "scene"
        scene_dir.mkdir(parents=True, exist_ok=True)
        index_html = scene_dir / "index.html"
        index_html.write_text(scene_html, encoding="utf-8")

        silent_mp4 = project_dir / "out.silent.mp4"
        out_mp4 = project_dir / "out.mp4"

        from playwright.sync_api import sync_playwright
        from src.config import get_ffmpeg_paths

        ffmpeg_bin, _ = get_ffmpeg_paths()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
            page.goto(index_html.resolve().as_uri(), wait_until="load")
            duration = float(page.evaluate("() => (window.__LUMREELS_SCENE__ && window.__LUMREELS_SCENE__.duration) || 12"))
            total_frames = max(24, int(round(duration * fps)))

            ffmpeg_cmd = [
                ffmpeg_bin, "-y", "-v", "error",
                "-f", "image2pipe", "-vcodec", "png", "-r", str(fps), "-i", "-",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                "-movflags", "+faststart", str(silent_mp4),
            ]
            proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
            try:
                for frame_idx in range(total_frames):
                    t = frame_idx / float(fps)
                    page.evaluate(f"() => window.__LUMREELS_SCENE__.render({t:.4f})")
                    png_bytes = page.screenshot(type="png")
                    if proc.stdin:
                        proc.stdin.write(png_bytes)
                if proc.stdin:
                    proc.stdin.close()
                stderr_out = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
                ret = proc.wait(timeout=120)
            finally:
                browser.close()

        if ret != 0 or not silent_mp4.exists():
            return {"ok": False, "output_path": "", "error": stderr_out[:800] or f"ffmpeg exit {ret}"}

        if audio_path and audio_path.exists():
            from src.video_engine.lumreels_audio import swap_video_audio
            mix = swap_video_audio(silent_mp4, out_mp4, voice_path=audio_path)
            if not mix.get("ok"):
                return {"ok": False, "output_path": "", "error": mix.get("error") or "Audio mix failed"}
        else:
            # Add a silent AAC stream so FFprobe/QA checks always see an audio track
            mux = subprocess.run(
                [
                    ffmpeg_bin, "-y", "-v", "error",
                    "-i", str(silent_mp4), "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
                    "-c:v", "copy", "-c:a", "aac", "-shortest", str(out_mp4),
                ],
                capture_output=True, text=True, timeout=60,
            )
            if mux.returncode != 0 or not out_mp4.exists():
                return {"ok": False, "output_path": "", "error": mux.stderr[:600]}

        return {
            "ok": out_mp4.exists(),
            "output_path": str(out_mp4),
            "duration_sec": duration,
            "frames": total_frames,
        }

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
        scene_html = str(storyboard.project.get("lumreels_scene_html") or "").strip()
        if not scene_html:
            return EngineRenderResult(
                engine_name=self.name,
                status="error",
                error="No lumreels_scene_html provided in storyboard.project.",
            )
        audio_raw = str(storyboard.project.get("lumreels_audio_path") or "").strip()
        audio_path = Path(audio_raw) if audio_raw else None
        res = self.render_scene_html(
            project_dir=project_dir,
            scene_html=scene_html,
            width=brief.width or 1080,
            height=brief.height or 1920,
            fps=24,
            audio_path=audio_path,
        )
        if not res["ok"]:
            return EngineRenderResult(
                engine_name=self.name,
                status="error",
                error=str(res.get("error") or "LumReels render failed"),
                metadata=res,
            )
        return EngineRenderResult(
            engine_name=self.name,
            status="rendered",
            output_path=res["output_path"],
            width=brief.width or 1080,
            height=brief.height or 1920,
            fps=24,
            duration_sec=float(res.get("duration_sec") or brief.target_duration_sec),
            metadata={"renderer": "lumreels_playwright_pipe", "scenes": len(storyboard.scenes), "frames": res.get("frames")},
        )
