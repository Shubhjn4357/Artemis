"""
LumReelsEngine Adapter: Deterministic HTML/SVG/WebGL/Three.js scene renderer.
Wraps `lumreels_runtime/` (`render.mjs`, `preview.mjs`, `fontcheck.mjs`, `ratio.mjs`).
"""

from __future__ import annotations

import json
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

RUNTIME_DIR = Path(__file__).resolve().parent / "lumreels_runtime"


class LumReelsEngine(BaseVideoEngine):
    """Deterministic frame-accurate VideoScene.define({ duration, render(t) }) engine."""

    name = "lumreels"
    display_name = "LumReels Deterministic Scene Engine"

    def missing_dependencies(self) -> List[str]:
        missing: List[str] = []
        if not shutil.which("node"):
            missing.append("node")
        if not shutil.which("ffmpeg"):
            missing.append("ffmpeg")
        if not (RUNTIME_DIR / "render.mjs").exists():
            missing.append("lumreels_runtime/render.mjs")
        return missing

    def is_available(self) -> bool:
        return len(self.missing_dependencies()) == 0

    def render_scene_html(
        self,
        project_dir: Path,
        scene_html: str,
        width: int = 1080,
        height: int = 1920,
        fps: int = 30,
        audio_path: Optional[Path] = None,
    ) -> Dict[str, Any]:
        """Write scene/index.html and render via lumreels_runtime/render.mjs."""
        project_dir.mkdir(parents=True, exist_ok=True)
        scene_dir = project_dir / "scene"
        scene_dir.mkdir(parents=True, exist_ok=True)
        index_html = scene_dir / "index.html"
        index_html.write_text(scene_html, encoding="utf-8")

        out_mp4 = project_dir / "out.mp4"
        cmd = [
            "node",
            str(RUNTIME_DIR / "render.mjs"),
            "--scene", str(index_html),
            "--out", str(out_mp4),
            "--width", str(width),
            "--height", str(height),
            "--fps", str(fps),
        ]
        if audio_path and audio_path.exists():
            cmd.extend(["--audio", str(audio_path)])

        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
        return {
            "ok": proc.returncode == 0 and out_mp4.exists(),
            "output_path": str(out_mp4) if out_mp4.exists() else "",
            "stdout": proc.stdout[-1000:],
            "stderr": proc.stderr[-1000:],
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
                engine=self.name,
                status="unavailable",
                missing_dependency=", ".join(self.missing_dependencies()),
            )
        scene_html = str(storyboard.project.get("lumreels_scene_html") or "").strip()
        if not scene_html:
            return EngineRenderResult(
                engine=self.name,
                status="failed",
                error="No lumreels_scene_html provided in storyboard.project.",
            )
        res = self.render_scene_html(
            project_dir=project_dir,
            scene_html=scene_html,
            width=brief.width or 1080,
            height=brief.height or 1920,
            fps=brief.fps or 30,
        )
        if not res["ok"]:
            return EngineRenderResult(
                engine=self.name,
                status="failed",
                error=res["stderr"] or res["stdout"] or "LumReels render failed",
                metadata=res,
            )
        return EngineRenderResult(
            engine=self.name,
            status="rendered",
            output_path=res["output_path"],
            width=brief.width or 1080,
            height=brief.height or 1920,
            duration_sec=brief.target_duration_sec,
            metadata={"runtime": "lumreels_runtime", "scenes": len(storyboard.scenes)},
        )
