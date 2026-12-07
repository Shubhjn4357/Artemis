"""
Base VideoEngine adapter interface for Universal Agentic Video Studio (UAVS-001).
Implements the 6-method lifecycle: initialize, create_scene, generate_assets, animate, render, validate.
"""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, List

from src.universal_studio.schemas import (
    CreativeBrief,
    EngineRenderResult,
    StoryboardScene,
    UniversalStoryboard,
    VisualIdentity,
)


class BaseVideoEngine(ABC):
    """Abstract VideoEngine contract implemented by every rendering engine adapter."""

    name: str = "base"
    display_name: str = "Base Engine"

    @abstractmethod
    def is_available(self) -> bool:
        """Return True if required runtime dependencies for rendering are installed."""

    @abstractmethod
    def capabilities(self) -> List[str]:
        """List creative/technical capabilities this engine excels at."""

    def missing_dependencies(self) -> List[str]:
        """List missing binaries, packages, or credentials if unavailable."""
        return []

    def initialize(self, project_dir: Path, brief: CreativeBrief, visual_identity: VisualIdentity) -> Dict[str, Any]:
        """Initialize workspace directories and engine config."""
        (project_dir / "animation").mkdir(parents=True, exist_ok=True)
        (project_dir / "assets").mkdir(parents=True, exist_ok=True)
        (project_dir / "output").mkdir(parents=True, exist_ok=True)
        return {"initialized": True, "engine": self.name, "resolution": f"{brief.width}x{brief.height}"}

    def create_scene(self, project_dir: Path, scene: StoryboardScene, fps: int) -> Dict[str, Any]:
        """Register or compile a single StoryboardScene for this engine."""
        return {"scene_id": scene.id, "start_frame": scene.start_frame(fps), "end_frame": scene.end_frame(fps)}

    def generate_assets(self, project_dir: Path, assets: List[str]) -> Dict[str, Any]:
        """Prepare asset manifest for the project."""
        manifest_path = project_dir / "assets" / "manifest.json"
        manifest = {"engine": self.name, "assets": assets}
        manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        return {"manifest": str(manifest_path), "count": len(assets)}

    def animate(self, project_dir: Path, brief: CreativeBrief, storyboard: UniversalStoryboard) -> Dict[str, Any]:
        """Write centralized frame-accurate timeline (`frame = round(t * fps)`)."""
        timeline_path = project_dir / "animation" / "timeline.json"
        timeline = {
            "fps": brief.fps,
            "scenes": [self.create_scene(project_dir, s, brief.fps) for s in storyboard.scenes],
        }
        timeline_path.write_text(json.dumps(timeline, indent=2), encoding="utf-8")
        return {"timeline": str(timeline_path)}

    def validate(self, result: EngineRenderResult) -> Dict[str, Any]:
        """Validate engine render output."""
        has_file = bool(result.output_path and Path(result.output_path).exists())
        return {"valid": has_file or result.status == "prepared", "status": result.status, "has_output": has_file}

    def prepare_project(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> Dict[str, Any]:
        """Run initialize + generate_assets + animate lifecycle stages."""
        init_meta = self.initialize(project_dir, brief, visual_identity)
        all_assets = [a for s in storyboard.scenes for a in s.assets]
        asset_meta = self.generate_assets(project_dir, all_assets)
        anim_meta = self.animate(project_dir, brief, storyboard)
        return {**init_meta, **asset_meta, **anim_meta}

    @abstractmethod
    def render(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> EngineRenderResult:
        """Execute rendering or return a prepared/blocked result with exact diagnostics."""
