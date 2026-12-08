"""Pydantic schemas for Reference DNA, Scene Camera Direction, Narration Delivery, and Continuity."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class CameraSpec(BaseModel):
    shot: str = "medium_to_close"
    movement: Literal[
        "dolly_in",
        "dolly_out",
        "tracking",
        "pan",
        "tilt",
        "orbit",
        "push_in",
        "pull_back",
        "parallax",
        "crane",
        "follow",
        "handheld",
        "static",
    ] = "dolly_in"
    start_position: List[float] = Field(default_factory=lambda: [0.0, 1.5, 8.0])
    end_position: List[float] = Field(default_factory=lambda: [0.0, 1.5, 4.5])
    duration_seconds: float = 3.5
    focus_target: str = "main_subject"
    easing: str = "ease_in_out"


class DeliveryDirection(BaseModel):
    emotion: str = "curious"
    pace: Literal["slow", "moderate", "brisk"] = "moderate"
    energy: Literal["low", "medium", "high"] = "medium"
    emphasis: List[str] = Field(default_factory=list)
    pause_before_ms: int = 180
    pause_after_ms: int = 320


class ScenePlanItem(BaseModel):
    scene_id: str
    purpose: str
    start_sec: float = 0.0
    duration: float
    narration: str
    delivery: DeliveryDirection = Field(default_factory=DeliveryDirection)
    visual: str
    animation: str = "subtle_motion"
    camera: CameraSpec = Field(default_factory=CameraSpec)
    sound: List[str] = Field(default_factory=lambda: ["whoosh"])
    engine: str = "ffmpeg_kinetic"
    character_id: Optional[str] = None
    caption_text: str = ""


class ScenePlan(BaseModel):
    story_id: str
    topic: str
    niche_name: str
    aspect_ratio: Literal["9:16", "16:9", "1:1"] = "9:16"
    profile_type: Literal["shorts", "long_form", "square"] = "shorts"
    reference_profile_id: Optional[str] = None
    total_duration_seconds: float
    scenes: List[ScenePlanItem] = Field(min_length=1)


class CharacterBible(BaseModel):
    character_id: str
    appearance: str
    clothing: str
    facial_features: str
    environment: str
    lighting_profile: str = "soft_key_rim"
    color_palette: List[str] = Field(default_factory=lambda: ["#0F172A", "#38BDF8", "#F8FAFC"])
    reference_frame_path: Optional[str] = None
    seed: int = 42


class FidelityReport(BaseModel):
    reference_id: str
    story_structure: float
    visual_composition: float
    camera_movement: float
    animation_behavior: float
    narration_rhythm: float
    sound_design: float
    editing_rhythm: float
    weighted_score: float
    measured_only_disclaimer: str = (
        "Score measures quantitative adherence to observable structural/audio/camera template metrics; "
        "subjective visual similarity is excluded."
    )


class ReferenceProfile(BaseModel):
    profile_id: str
    source_label: str
    source_type: Literal["local_video", "authorized_video", "public_metadata", "transcript"]
    available_sections: List[str] = Field(default_factory=list)
    unavailable_sections: List[str] = Field(default_factory=list)
    metadata: Dict[str, Any] = Field(default_factory=dict)
    visual_blueprint: Dict[str, Any] = Field(default_factory=dict)
    camera_conventions: List[CameraSpec] = Field(default_factory=list)
    narration_profile: Dict[str, Any] = Field(default_factory=dict)
    editing_profile: Dict[str, Any] = Field(default_factory=dict)
    audio_profile: Dict[str, Any] = Field(default_factory=dict)


class Magi2BenchmarkReport(BaseModel):
    model_id: str = "sand-ai/MAGI-2-preview"
    total_params_b: float = 114.0
    active_params_b: float = 6.0
    disk_footprint_gb: float = 228.0
    cached_in_storage: bool = False
    system_ram_gb: float = 0.0
    cuda_available: bool = False
    vram_gb: float = 0.0
    offload_required: bool = True
    feasible_on_current_host: bool = False
    cold_start_sec: Optional[float] = None
    warm_inference_sec: Optional[float] = None
    notes: str = ""
