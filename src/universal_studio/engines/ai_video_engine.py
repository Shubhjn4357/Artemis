"""
AIVideoEngine Adapter: Generative image/video workflows (Gemini / ComfyUI / I2V) + FFmpeg.
"""

from __future__ import annotations

import json
import os
import shutil
from pathlib import Path
from typing import Any, Dict, List

from src.universal_studio.engines.base import BaseVideoEngine
from src.universal_studio.schemas import (
    CreativeBrief,
    EngineRenderResult,
    UniversalStoryboard,
    VisualIdentity,
)


class AIVideoEngine(BaseVideoEngine):
    """Adapter for AI-assisted image-to-video, text-to-video, and character-consistent scenes."""

    name = "ai_video"
    display_name = "AI Generative Video Engine"

    def is_available(self) -> bool:
        """Available when at least one generative media credential/endpoint and FFmpeg exist."""
        has_api = bool(os.environ.get("GEMINI_API_KEY") or os.environ.get("COMFYUI_URL"))
        return has_api and shutil.which("ffmpeg") is not None

    def capabilities(self) -> List[str]:
        """Supported AI generative video capabilities."""
        return [
            "text_to_video",
            "image_to_video",
            "character_consistency_sheets",
            "ai_generated_environments",
            "hybrid_ai_compositing",
        ]

    def missing_dependencies(self) -> List[str]:
        """Report missing generative API keys/endpoints or FFmpeg."""
        missing: List[str] = []
        if not (os.environ.get("GEMINI_API_KEY") or os.environ.get("COMFYUI_URL")):
            missing.append("GEMINI_API_KEY or COMFYUI_URL")
        if shutil.which("ffmpeg") is None:
            missing.append("ffmpeg")
        return missing

    def prepare_project(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> Dict[str, Any]:
        """Write deterministic AI shot prompt manifest (`ai_prompts.json`)."""
        prompts_path = project_dir / "animation" / "ai_prompts.json"
        prompts_path.parent.mkdir(parents=True, exist_ok=True)
        prompts = [
            {
                "scene_id": s.id,
                "duration_sec": round(s.end - s.start, 2),
                "art_direction": visual_identity.art_direction,
                "lighting": visual_identity.lighting_model,
                "palette": visual_identity.color_tokens,
                "visual_prompt": (
                    f"{visual_identity.art_direction}, {s.visual.get('environment', '')}, "
                    f"{s.visual.get('subject', '')}, {s.camera.get('shot', '')}, "
                    f"{s.camera.get('movement', '')}, lighting: {visual_identity.lighting_model}"
                ),
            }
            for s in storyboard.scenes
        ]
        prompts_path.write_text(json.dumps(prompts, indent=2), encoding="utf-8")
        return {"ai_prompts": str(prompts_path)}

    def render(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> EngineRenderResult:
        """Prepare AI prompt manifest and check provider availability."""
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
