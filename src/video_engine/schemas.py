"""Typed Pydantic schemas for every stage boundary in the AI filmmaking pipeline."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


ProductionMode = Literal["character_driven_story", "visual_explainer"]

CameraShotType = Literal[
    "establishing_wide",
    "extreme_wide",
    "medium_wide",
    "medium",
    "close_up",
    "extreme_close_up",
    "over_the_shoulder",
    "low_angle",
    "high_angle",
    "dutch_angle",
]

CameraMovementType = Literal[
    "dolly_in",
    "dolly_out",
    "tracking",
    "pan",
    "tilt",
    "orbit",
    "crane",
    "handheld",
    "rack_focus",
    "push_in",
    "pull_back",
    "parallax",
    "static",
]


class StoryIntent(BaseModel):
    raw_prompt: str
    clean_topic: str
    subject: str = "relatable human protagonist"
    core_concept: str = "narrative_explainer"
    story_format: Literal["what_if_narrative", "cinematic_story", "historical_doc", "explainer"] = "what_if_narrative"
    production_mode: ProductionMode = "character_driven_story"
    visual_style: str = "realistic_3d_animation"
    language: str = "English"
    camera_style: str = "cinematic_film_direction"
    aspect_ratio: str = "16:9"
    target_duration_sec: float = 36.0


class ConceptTruth(BaseModel):
    concept_key: str
    definition: str
    hypothetical_rules: List[str] = Field(default_factory=list)
    forbidden_confusions: List[str] = Field(default_factory=list)
    visual_mechanisms: List[str] = Field(default_factory=list)


class VoiceDeliveryCue(BaseModel):
    emotion: Literal[
        "conversational",
        "curious",
        "excited",
        "suspenseful",
        "calm",
        "serious",
        "emotional",
        "documentary",
    ] = "conversational"
    pace: float = 1.0
    energy: float = 0.65
    emphasis: List[str] = Field(default_factory=list)
    pause_before_ms: int = 120
    pause_after_ms: int = 350


class CharacterIdentity(BaseModel):
    age_appearance: str = "young adult (mid-20s)"
    face: str = "expressive oval face, defined brow, clear jawline"
    hair: str = "short textured dark brown hair"
    eyes: str = "warm amber-brown eyes"
    skin_tone: str = "medium warm tone"
    body_type: str = "athletic average proportions"


class CharacterWardrobe(BaseModel):
    top: str = "deep navy zip hoodie over heather crewneck tee"
    bottom: str = "dark slate tailored trousers"
    shoes: str = "clean white low-top sneakers"
    accessories: str = "minimalist matte steel wristwatch"


class CharacterBible(BaseModel):
    character_id: str = "protagonist_01"
    name: str = "Arjun"
    seed: int = 42
    identity: CharacterIdentity = Field(default_factory=CharacterIdentity)
    wardrobe: CharacterWardrobe = Field(default_factory=CharacterWardrobe)
    visual_style: Dict[str, str] = Field(
        default_factory=lambda: {
            "style": "cinematic realistic 3D",
            "material_quality": "subsurface skin shading, woven fabric texture, soft ocular catchlight",
            "lighting": "cinematic warm key + cool rim lighting",
        }
    )
    continuity_rules: List[str] = Field(
        default_factory=lambda: [
            "Identical facial geometry and hairline across every shot",
            "Unchanged navy hoodie, dark trousers, and white sneakers unless story dictates",
            "Consistent proportions and height scale relative to doorways, mirrors, and tables",
            "No random accessories or sudden wardrobe changes",
        ]
    )
    reference_pack: Dict[str, str] = Field(default_factory=dict)
    canonical_prompt_block: str = ""


class ShotCharacterSpec(BaseModel):
    character_id: str = "protagonist_01"
    action: str
    emotion: str = "curious"
    position: str = "center foreground"
    visibility_state: Literal["solid", "flickering", "invisible_outline", "solid_return"] = "solid"


class ShotEnvironmentSpec(BaseModel):
    location: str = "modern sunlit apartment"
    time_of_day: str = "late afternoon"
    lighting: str = "natural window directional key + warm practical lamp"
    props: List[str] = Field(default_factory=list)


class ShotCameraSpec(BaseModel):
    shot_type: CameraShotType = "medium"
    lens_look: str = "35mm cinematic"
    movement: CameraMovementType = "dolly_in"
    start_position: str = "behind protagonist shoulder at doorway"
    end_position: str = "three-quarter framing beside focal prop"
    direction: str = "forward push"
    speed: Literal["slow", "measured", "brisk"] = "measured"
    focus_target: str = "protagonist face and hands"
    easing: str = "ease_in_out"


class ShotAnimationSpec(BaseModel):
    primary_action: str
    secondary_action: str = "natural blinking, subtle fabric shift, ambient dust motes"
    motion_quality: str = "smooth grounded 24fps physics"


class ShotContinuitySpec(BaseModel):
    inherits_from_scene_id: Optional[str] = None
    pose_in: str = "standing relaxed"
    pose_out: str = "leaning toward focal subject"
    location_carryover: str = "same location"


class ShotTransitionSpec(BaseModel):
    type: Literal["cut", "match_cut", "dissolve", "whip_cut"] = "cut"
    duration_sec: float = 0.0
    continuity_target: str = "preserve screen direction and wardrobe"


class StructuredShotPlan(BaseModel):
    scene_id: str
    scene_index: int
    story_purpose: str
    narration: str
    duration_target: float = 4.5
    character: ShotCharacterSpec
    environment: ShotEnvironmentSpec
    camera: ShotCameraSpec
    animation: ShotAnimationSpec
    continuity: ShotContinuitySpec
    transition: ShotTransitionSpec = Field(default_factory=ShotTransitionSpec)
    delivery: VoiceDeliveryCue = Field(default_factory=VoiceDeliveryCue)
    keyframe_path: Optional[str] = None
    visual_direction: str = ""


class AlignedWord(BaseModel):
    text: str
    start: float
    end: float


class AlignedSegment(BaseModel):
    segment_id: str
    scene_id: str
    text: str
    audio_start: float
    audio_end: float
    duration_sec: float
    pause_after_ms: int = 350
    words: List[AlignedWord] = Field(default_factory=list)
    alignment_source: Literal["edge_word_boundary", "faster_whisper", "phoneme_weighted"] = "phoneme_weighted"


class AudioTimelineSpec(BaseModel):
    voice_id: str
    language: str
    narration_wav_path: str
    segments: List[AlignedSegment] = Field(default_factory=list)
    total_speech_duration: float = 0.0
    alignment_method: str = "phoneme_weighted"


class TimelineTrackEntry(BaseModel):
    entry_id: str
    track: Literal["video", "narration", "music", "sfx", "caption", "transition"]
    start_sec: float
    end_sec: float
    duration_sec: float
    source_path: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class MasterTimeline(BaseModel):
    project_id: str
    fps: int = 30
    width: int = 1920
    height: int = 1080
    total_duration_sec: float
    video_track: List[TimelineTrackEntry] = Field(default_factory=list)
    narration_track: List[TimelineTrackEntry] = Field(default_factory=list)
    music_track: List[TimelineTrackEntry] = Field(default_factory=list)
    sfx_track: List[TimelineTrackEntry] = Field(default_factory=list)
    caption_track: List[TimelineTrackEntry] = Field(default_factory=list)
    transition_track: List[TimelineTrackEntry] = Field(default_factory=list)


class QualityValidationReport(BaseModel):
    passed: bool
    script_scores: Dict[str, float] = Field(default_factory=dict)
    concept_truth_passed: bool = True
    visual_relevance_passed: bool = True
    character_continuity_score: float = 1.0
    character_continuity_passed: bool = True
    audio_sync_passed: bool = True
    render_contract_passed: bool = True
    duration_delta_sec: float = 0.0
    failures: List[str] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
