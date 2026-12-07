"""
RemotionEngine Adapter: React/TypeScript programmatic motion graphics via `remotion-studio/`.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, List

from src.universal_studio.engines.base import BaseVideoEngine
from src.universal_studio.schemas import (
    CreativeBrief,
    EngineRenderResult,
    UniversalStoryboard,
    VisualIdentity,
)

REMOTION_DIR = Path(__file__).resolve().parents[3] / "remotion-studio"


class RemotionEngine(BaseVideoEngine):
    """Adapter for Remotion React-based motion graphics & kinetic typography."""

    name = "remotion"
    display_name = "Remotion React Motion Engine"

    def is_available(self) -> bool:
        """Check `remotion-studio/node_modules` and `npx` availability."""
        return (REMOTION_DIR / "node_modules").exists() and shutil.which("npx") is not None

    def capabilities(self) -> List[str]:
        """Supported Remotion capabilities."""
        return [
            "kinetic_typography",
            "react_motion_graphics",
            "data_visualization",
            "ui_ux_walkthroughs",
            "deterministic_frame_rendering",
        ]

    def missing_dependencies(self) -> List[str]:
        """Report missing Remotion workspace dependencies."""
        missing: List[str] = []
        if not REMOTION_DIR.exists():
            missing.append(str(REMOTION_DIR))
        elif not (REMOTION_DIR / "node_modules").exists():
            missing.append("remotion-studio/node_modules (run npm install in remotion-studio)")
        if shutil.which("npx") is None:
            missing.append("npx / Node.js")
        return missing

    def prepare_project(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> Dict[str, Any]:
        """Write Remotion props JSON (`remotion_props.json`) from VisualIdentity & Storyboard."""
        props_path = project_dir / "animation" / "remotion_props.json"
        props_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "title": brief.title,
            "fps": brief.fps,
            "width": brief.width,
            "height": brief.height,
            "durationInFrames": round(brief.target_duration_sec * brief.fps),
            "visualIdentity": visual_identity.to_dict(),
            "storyboard": storyboard.to_dict(),
        }
        props_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return {"remotion_props": str(props_path), "remotion_dir": str(REMOTION_DIR)}

    def render(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> EngineRenderResult:
        """Prepare Remotion props and report readiness (or blocked if node_modules missing)."""
        prep = self.prepare_project(project_dir, brief, visual_identity, storyboard)
        if not self.is_available():
            return EngineRenderResult(
                engine_name=self.name,
                status="blocked",
                missing_dependency=", ".join(self.missing_dependencies()),
                metadata=prep,
            )
        return EngineRenderResult(
            engine_name=self.name,
            status="prepared",
            width=brief.width,
            height=brief.height,
            fps=brief.fps,
            duration_sec=float(brief.target_duration_sec),
            metadata=prep,
        )

    def run_remotion_cli(self, composition_id: str, props_path: Path, out_mp4: Path) -> subprocess.CompletedProcess[str]:
        """Invoke Remotion CLI render for a specified composition and props file."""
        cmd = [
            "npx",
            "remotion",
            "render",
            "src/index.ts",
            composition_id,
            str(out_mp4),
            f"--props={props_path}",
        ]
        return subprocess.run(cmd, cwd=str(REMOTION_DIR), capture_output=True, text=True, check=False)
