"""
Typed schemas for Universal Agentic Video Studio (UAVS-001).
Defines request, creative brief, visual identity, storyboard, QA gates, and engine outputs.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Optional


@dataclass
class StudioProjectRequest:
    """Normalized natural-language video production request."""

    prompt: str
    title: str = ""
    platform: str = "youtube_shorts"
    aspect_ratio: str = ""
    duration_sec: int = 0
    fps: int = 0
    language: str = "en"
    preferred_engine: str = "auto"
    voice_preference: str = "auto"
    visual_style_id: str = "auto"
    video_model: str = "auto"
    caption_style_id: str = "kinetic_yellow_pop"
    character_guidance: str = ""
    character_preset: str = "paper_billions_hero"
    negative_prompt: str = ""
    animation_mode: str = "auto_character_first"
    story_mode: str = "auto"
    allow_render: bool = True
    project_id: str = ""

    def to_dict(self) -> Dict[str, Any]:
        """Serialize request to a plain dictionary."""
        return asdict(self)


@dataclass
class CreativeBrief:
    """Autonomous creative planning output (Phase 2)."""

    project_id: str
    title: str
    genre: str
    storytelling_format: str
    narrative_structure: str
    audience: str
    emotional_objective: str
    platform: str
    aspect_ratio: str
    width: int
    height: int
    fps: int
    target_duration_sec: int
    language: str
    selected_engine: str
    engine_rationale: str
    assumptions: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        """Serialize creative brief to a plain dictionary."""
        return asdict(self)


@dataclass
class VisualIdentity:
    """Project-specific art direction manifest (`visual_identity.json`)."""

    art_direction: str
    animation_category: str
    color_tokens: Dict[str, str]
    typography: Dict[str, str]
    lighting_model: str
    camera_language: str
    motion_language: str
    environment_design: str
    character_design: str
    transition_language: str
    consistency_constraints: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        """Serialize visual identity to a plain dictionary."""
        return asdict(self)


@dataclass
class StoryboardScene:
    """Single shot/scene conforming to UAVS-001 Section 8."""

    id: str
    start: float
    end: float
    purpose: str
    narration: str
    visual: Dict[str, Any]
    camera: Dict[str, Any]
    animation: Dict[str, Any]
    text: List[Dict[str, Any]] = field(default_factory=list)
    audio: Dict[str, Any] = field(default_factory=dict)
    transition: str = "cinematic_cut"
    assets: List[str] = field(default_factory=list)
    engine_hint: str = ""

    def start_frame(self, fps: int) -> int:
        """Convert scene start timestamp to an exact frame index."""
        return round(self.start * fps)

    def end_frame(self, fps: int) -> int:
        """Convert scene end timestamp to an exact frame index."""
        return round(self.end * fps)

    def to_dict(self) -> Dict[str, Any]:
        """Serialize scene to a plain dictionary."""
        return asdict(self)


@dataclass
class UniversalStoryboard:
    """Engine-agnostic structured storyboard (`storyboard.json`)."""

    project: Dict[str, Any]
    scenes: List[StoryboardScene]
    production_plan: Dict[str, Any] = field(default_factory=dict, repr=False)

    def to_dict(self) -> Dict[str, Any]:
        """Serialize storyboard to a plain dictionary."""
        return {
            "project": self.project,
            "scenes": [s.to_dict() for s in self.scenes],
        }


@dataclass
class EngineRenderResult:
    """Standardized result returned by every studio engine adapter."""

    engine_name: str
    status: str  # "rendered" | "prepared" | "blocked" | "error"
    output_path: str = ""
    cover_path: str = ""
    duration_sec: float = 0.0
    width: int = 0
    height: int = 0
    fps: int = 0
    metadata: Dict[str, Any] = field(default_factory=dict)
    error: str = ""
    missing_dependency: str = ""

    def to_dict(self) -> Dict[str, Any]:
        """Serialize render result to a plain dictionary."""
        return asdict(self)


@dataclass
class QualityGateItem:
    """Single quality gate verdict (PASS, FAIL, or NEEDS_REVIEW)."""

    gate: str
    name: str
    status: str
    details: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        """Serialize gate item to a plain dictionary."""
        return asdict(self)


@dataclass
class QualityGateReport:
    """Full Gates A-E quality report."""

    overall_status: str
    gates: List[QualityGateItem]
    score: float = 0.0

    def to_dict(self) -> Dict[str, Any]:
        """Serialize quality report to a plain dictionary."""
        return {
            "overall_status": self.overall_status,
            "score": self.score,
            "gates": [g.to_dict() for g in self.gates],
        }
