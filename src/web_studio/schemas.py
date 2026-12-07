"""
Request and Response Data Models for Web Studio API.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, model_validator


class ReRenderRequest(BaseModel):
    """Payload for fast Quick Sync clip re-rendering."""
    clip_id: str
    template_name: str = "hormozi"
    hook_title: Optional[str] = None
    trim_start: Optional[float] = None
    trim_end: Optional[float] = None
    gameplay_theme: Optional[str] = None


class StartPipelineRequest(BaseModel):
    """Payload for launching background viral production or shorts extraction."""
    input_source: str
    project_id: Optional[str] = None
    lang: str = "auto"
    style: str = "hormozi"
    grade: str = "vibrant"
    bg_mode: str = "keep"
    aspect: str = "auto"
    reframe: bool = False
    reframe_mode: str = "face_track"
    gameplay_theme: str = "minecraft"
    broll_mode: str = "hybrid"
    extract_shorts: bool = False
    top_k: int = 4
    reel_count: Optional[int] = None
    use_memes: bool = False
    gesture_placement: bool = False
    split_story: bool = False
    caption_depth: str = "foreground"
    reference_media: Optional[Dict[str, Any]] = None
    instructions: Optional[str] = None


class TimelineRenderRequest(BaseModel):
    """Payload for compiling multi-track NLE timeline cuts and audio."""
    clip_id: str
    cuts: Optional[List[Dict[str, float]]] = None
    subtitle_style: str = "hormozi"
    hook_title: Optional[str] = None
    split_gameplay: bool = False
    gameplay_theme: str = "minecraft"
    split_story_animation: bool = False
    transition: Optional[str] = "cut"
    transition_duration: Optional[float] = 0.35
    caption_depth: Optional[str] = "foreground"
    easing: Optional[str] = "ease-in-out"
    export_preset: Optional[str] = "tiktok_vertical"


# --- SOCIAL AUTOMATION SCHEMAS ---


class SocialConnectRequest(BaseModel):
    """Request payload to connect or update a social account."""
    platform: str = Field(..., description="Platform identifier: youtube, tiktok, or instagram")
    account_name: str = Field(..., description="Channel name or handle")
    account_id: Optional[str] = None
    auto_publish: bool = False
    access_token: Optional[str] = None
    custom_title_template: Optional[str] = None
    custom_caption_template: Optional[str] = None
    custom_tags: Optional[List[str]] = None
    privacy: Optional[str] = "public"
    inherit_defaults: bool = True


class SocialCustomizeRequest(BaseModel):
    """Customization settings per connected social handle."""
    custom_title_template: Optional[str] = None
    custom_caption_template: Optional[str] = None
    custom_tags: Optional[List[str]] = None
    privacy: Optional[str] = "public"
    inherit_defaults: bool = True


class SocialPostCreateRequest(BaseModel):
    """Request payload to schedule or draft a social media post."""
    clip_id: str = Field(..., description="Target clip identifier")
    platform: str = Field("youtube", description="Platform: youtube, tiktok, instagram, or all")
    title: Optional[str] = None
    caption: Optional[str] = ""
    tags: Optional[List[str]] = None
    scheduled_time: Optional[str] = None
    status: str = Field("scheduled", description="draft or scheduled")
    task_id: Optional[str] = None


class SocialPostUpdateRequest(BaseModel):
    """Request payload to update scheduled post metadata or timing."""
    title: Optional[str] = None
    caption: Optional[str] = None
    tags: Optional[List[str]] = None
    scheduled_time: Optional[str] = None
    status: Optional[str] = None


class SocialMetadataRequest(BaseModel):
    """Request payload to generate optimized viral metadata for a clip."""
    clip_id: Optional[str] = None
    title: Optional[str] = "Viral Clip"
    transcript: Optional[str] = ""
    platform: str = "all"  # youtube, tiktok, instagram, or all
    niche: Optional[str] = "general"


# --- VOICE STUDIO SCHEMAS ---


class VoiceSynthesizeRequest(BaseModel):
    """Payload for synthesizing text into speech via Neural TTS."""
    text: str = Field(..., description="Script text to speak")
    voice: Optional[str] = Field(None, description="Voice ID from catalog")
    voice_id: Optional[str] = Field(None, description="Alternative key for Voice ID")
    rate: Any = Field("+0%", description="Speech rate adjustment (e.g. +10%, -5%, or integer 10)")
    pitch: Any = Field("+0Hz", description="Speech pitch adjustment (e.g. +2Hz, -1Hz, or integer 2)")

    @model_validator(mode="after")
    def normalize_voice_parameters(self) -> "VoiceSynthesizeRequest":
        # 1. Resolve voice identifier
        if not self.voice and self.voice_id:
            self.voice = self.voice_id
        if not self.voice:
            self.voice = "en-US-ChristopherNeural"

        # 2. Normalize rate to SSML string (+X% or -X%)
        if isinstance(self.rate, (int, float)):
            int_val = int(self.rate)
            self.rate = f"{int_val:+d}%"
        elif isinstance(self.rate, str):
            s = self.rate.strip()
            if s and not (s.startswith("+") or s.startswith("-")):
                self.rate = f"+{s}" if s.endswith("%") else f"+{s}%"
            elif not s.endswith("%"):
                self.rate = f"{s}%"
        else:
            self.rate = "+0%"

        # 3. Normalize pitch to SSML string (+XHz or -XHz)
        if isinstance(self.pitch, (int, float)):
            int_val = int(self.pitch)
            self.pitch = f"{int_val:+d}Hz"
        elif isinstance(self.pitch, str):
            s = self.pitch.strip()
            if s and not (s.startswith("+") or s.startswith("-")):
                self.pitch = f"+{s}" if s.endswith("Hz") else f"+{s}Hz"
            elif not s.endswith("Hz"):
                self.pitch = f"{s}Hz"
        else:
            self.pitch = "+0Hz"

        return self


class VoiceDubRequest(BaseModel):
    """Payload for dubbing a video clip with AI synthesized audio."""
    clip_id: str = Field(..., description="Target clip or video file identifier")
    text: Optional[str] = None
    voice: Optional[str] = Field(None, description="Voice ID to speak script")
    voice_id: Optional[str] = Field(None, description="Alternative key for Voice ID")
    voiceover_path: Optional[str] = None
    ducking_volume: float = Field(0.20, description="Ducked volume level of original audio (0.0 to 1.0)")
    mix_original: bool = Field(True, description="Whether to preserve ducked original audio")
    rate: Any = "+0%"
    pitch: Any = "+0Hz"

    @model_validator(mode="after")
    def normalize_dub_voice_parameters(self) -> "VoiceDubRequest":
        if not self.voice and self.voice_id:
            self.voice = self.voice_id
        if not self.voice:
            self.voice = "en-US-ChristopherNeural"
        if isinstance(self.rate, (int, float)):
            self.rate = f"{int(self.rate):+d}%"
        if isinstance(self.pitch, (int, float)):
            self.pitch = f"{int(self.pitch):+d}Hz"
        return self


# --- EXPORTS & BATCH SCHEMAS ---


class ExportRenderRequest(BaseModel):
    """Payload to render a clip using a specific delivery preset."""
    clip_id: str
    preset: str = Field("tiktok_vertical", description="Preset name from export catalog")
    subtitle_style: str = "hormozi"
    hook_title: Optional[str] = None
    split_gameplay: bool = False
    gameplay_theme: str = "minecraft"


class BatchExportRequest(BaseModel):
    """Payload to batch export multiple clips with selected presets."""
    clip_ids: List[str]
    preset: str = "tiktok_vertical"
    subtitle_style: str = "hormozi"
