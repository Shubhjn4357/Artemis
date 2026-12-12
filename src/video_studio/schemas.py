"""Typed Pydantic schemas for Chat-to-Video Studio projects, settings, messages, versions, and exports."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


RevisionScope = Literal[
    "script_only",
    "voice_only",
    "single_scene",
    "selected_scenes",
    "visual_style",
    "audio_mix",
    "full_video",
    "export_only",
]


class DurationConfig(BaseModel):
    mode: Literal["auto", "preset", "custom"] = "auto"
    preset: Optional[Literal["short", "standard", "extended_short", "long_form"]] = None
    seconds: Optional[float] = None


class VoiceConfig(BaseModel):
    voice_id: str = "en-US-AndrewMultilingualNeural"
    language: str = "English"
    speaking_rate: float = 1.0
    delivery: str = "conversational"
    authorized_clone: bool = False


class VisualStyleConfig(BaseModel):
    template_id: str = "paper_billions_comedy"
    reference_profile_id: Optional[str] = None
    custom_direction: Optional[str] = None
    accent_color: Optional[str] = None
    pacing_mode: Optional[str] = None
    camera_override: Optional[str] = None
    animation_mode: Optional[str] = "auto_character_first"
    video_model: Optional[str] = "auto"
    character_preset: Optional[str] = None
    negative_prompt: Optional[str] = None


class SubtitleConfig(BaseModel):
    enabled: bool = True
    language: str = "English"
    mode: Literal["burned_in", "separate", "none"] = "burned_in"
    caption_style_id: str = "kinetic_yellow_pop"


class VideoProductionConfig(BaseModel):
    duration: DurationConfig = Field(default_factory=DurationConfig)
    aspect_ratio: Literal["9:16", "16:9", "1:1", "4:5"] = "9:16"
    quality: Literal["data_saver", "standard", "high", "maximum"] = "standard"
    voice: VoiceConfig = Field(default_factory=VoiceConfig)
    visual_style: VisualStyleConfig = Field(default_factory=VisualStyleConfig)
    subtitles: SubtitleConfig = Field(default_factory=SubtitleConfig)
    music_enabled: bool = True
    workflow_mode: Literal["manual", "assisted", "autopilot"] = "assisted"


class AttachmentRef(BaseModel):
    id: str
    kind: Literal["video", "image", "audio", "document", "url"]
    name: str
    source_url: Optional[str] = None
    local_path: Optional[str] = None
    reference_profile_id: Optional[str] = None
    reference_style_direction: Optional[str] = None
    reference_style_confidence: Optional[str] = None
    apply_mode: Literal["full_profile", "visual_only", "narration_only", "structure_only"] = "full_profile"


class ChatMessageModel(BaseModel):
    id: str
    project_id: str
    role: Literal["user", "assistant", "system"]
    content: str
    attachments: List[AttachmentRef] = Field(default_factory=list)
    revision_scope: Optional[RevisionScope] = None
    created_at: str


class VideoVersionModel(BaseModel):
    id: str
    project_id: str
    version_number: int
    status: Literal["queued", "running", "completed", "failed", "cancelled"] = "queued"
    job_id: Optional[str] = None
    revision_note: str = "Initial production"
    revision_scope: RevisionScope = "full_video"
    config: VideoProductionConfig
    story_plan: Dict[str, Any] = Field(default_factory=dict)
    artifact_path: Optional[str] = None
    preview_url: Optional[str] = None
    duration_seconds: float = 0.0
    width: int = 1080
    height: int = 1920
    qa_report: Dict[str, Any] = Field(default_factory=dict)
    error_detail: Optional[str] = None
    asset_deleted: bool = False
    asset_deleted_at: Optional[str] = None
    asset_deleted_reason: Optional[str] = None
    expires_at: Optional[str] = None
    hours_remaining: Optional[float] = None
    created_at: str


class ExportJobModel(BaseModel):
    id: str
    project_id: str
    version_id: str
    format: Literal["mp4", "hevc", "webm", "mp3", "srt", "vtt"] = "mp4"
    resolution: Literal["480p", "720p", "1080p", "1440p"] = "1080p"
    fps: int = 30
    status: Literal["queued", "running", "completed", "failed"] = "queued"
    output_path: Optional[str] = None
    download_url: Optional[str] = None
    error_detail: Optional[str] = None
    asset_deleted: bool = False
    expires_at: Optional[str] = None
    created_at: str


class VideoProjectModel(BaseModel):
    id: str
    user_id: str = "local_creator"
    title: str
    prompt: str
    status: Literal["draft", "preview_ready", "generating", "completed", "failed"] = "draft"
    active_version_id: Optional[str] = None
    config: VideoProductionConfig = Field(default_factory=VideoProductionConfig)
    preview_plan: Dict[str, Any] = Field(default_factory=dict)
    references: List[AttachmentRef] = Field(default_factory=list)
    created_at: str
    updated_at: str
