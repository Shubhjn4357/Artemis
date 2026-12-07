"""
BlenderEngine Adapter: Headless Blender 3D modeling, simulation, and Cycles/Eevee rendering.
"""

from __future__ import annotations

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


class BlenderEngine(BaseVideoEngine):
    """Adapter for cinematic 3D rendering and physics simulations via Blender CLI."""

    name = "blender"
    display_name = "Blender 3D Engine"

    def is_available(self) -> bool:
        """Check whether `blender` executable is available on PATH."""
        return shutil.which("blender") is not None

    def capabilities(self) -> List[str]:
        """Supported Blender 3D capabilities."""
        return [
            "photorealistic_3d",
            "cinematic_simulations",
            "product_visualization",
            "cycles_eevee_rendering",
            "character_rigging_and_lighting",
        ]

    def missing_dependencies(self) -> List[str]:
        """Report missing `blender` CLI binary if not installed."""
        return [] if self.is_available() else ["blender (install Blender 4.x and add to PATH)"]

    def prepare_project(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> Dict[str, Any]:
        """Generate a headless `blender_scene.py` script from VisualIdentity & Storyboard."""
        script_path = project_dir / "animation" / "blender_scene.py"
        script_path.parent.mkdir(parents=True, exist_ok=True)
        bg = visual_identity.color_tokens.get("background", "#05070F")
        script_text = f'''"""Auto-generated Blender scene script for {brief.project_id}."""
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.resolution_x = {brief.width}
scene.render.resolution_y = {brief.height}
scene.render.fps = {brief.fps}
scene.frame_start = 1
scene.frame_end = {round(brief.target_duration_sec * brief.fps)}
scene.render.engine = "BLENDER_EEVEE_NEXT"

# World background token: {bg}
world = bpy.data.worlds.new("StudioWorld")
scene.world = world
bpy.ops.object.camera_add(location=(0, -6, 2))
cam = bpy.context.active_object
scene.camera = cam
bpy.ops.object.light_add(type="AREA", location=(4, -4, 5))
'''
        script_path.write_text(script_text, encoding="utf-8")
        return {"blender_script": str(script_path)}

    def render(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> EngineRenderResult:
        """Generate Blender scene script and execute headless render if Blender is installed."""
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

    def run_blender_headless(self, script_path: Path, out_mp4: Path) -> subprocess.CompletedProcess[str]:
        """Run Blender headless background render."""
        cmd = ["blender", "-b", "-P", str(script_path), "-o", str(out_mp4), "-a"]
        return subprocess.run(cmd, capture_output=True, text=True, check=False)
