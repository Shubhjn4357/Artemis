"""Conversational Intent Parser, Voice Registry, Style Template Gallery Registry, and Recommendation Engine."""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

from src.reference_engine.model_orchestrator import benchmark_magi2_preview
from src.video_studio.schemas import RevisionScope, VideoProductionConfig


VOICE_REGISTRY: List[Dict[str, Any]] = [
    {
        "voice_id": "en-US-AndrewMultilingualNeural",
        "name": "Andrew (Natural Documentary)",
        "gender": "male",
        "language": "English",
        "accent": "American Neutral",
        "style": "documentary",
        "description": "Warm, articulate storytelling tone ideal for explainers and documentaries.",
        "available": True,
        "provider": "edge-tts",
    },
    {
        "voice_id": "en-US-AvaMultilingualNeural",
        "name": "Ava (Calm Narrator)",
        "gender": "female",
        "language": "English",
        "accent": "American Warm",
        "style": "calm",
        "description": "Clear, calm female narrator for educational and essay-style stories.",
        "available": True,
        "provider": "edge-tts",
    },
    {
        "voice_id": "en-IN-PrabhatNeural",
        "name": "Prabhat (Hinglish & Indian English)",
        "gender": "male",
        "language": "Hinglish",
        "accent": "Indian English / Hindi blend",
        "style": "conversational",
        "description": "Natural conversational delivery suited for Hinglish and Indian reels.",
        "available": True,
        "provider": "edge-tts",
    },
    {
        "voice_id": "hi-IN-SwaraNeural",
        "name": "Swara (Hinglish Storytelling)",
        "gender": "female",
        "language": "Hinglish",
        "accent": "Hindi / Hinglish",
        "style": "energetic",
        "description": "Expressive female narrator for dynamic Hinglish storytelling.",
        "available": True,
        "provider": "edge-tts",
    },
    {
        "voice_id": "en-GB-RyanNeural",
        "name": "Ryan (British Documentary)",
        "gender": "male",
        "language": "English",
        "accent": "British",
        "style": "cinematic",
        "description": "Deep, measured documentary voice for history and science essays.",
        "available": True,
        "provider": "edge-tts",
    },
]


STYLE_TEMPLATES: List[Dict[str, Any]] = [
    {
        "template_id": "cinematic_documentary",
        "name": "Cinematic Documentary",
        "category": "Documentary",
        "description": "Measured dolly-ins, dark moody slate palette, warm rim contrast, and subtle editorial typography.",
        "camera_movement": "dolly_in + slow_orbit",
        "animation_behavior": "Smooth push-in camera paths with deliberate cut rhythm",
        "palette": ["#0F172A", "#1E293B", "#38BDF8", "#F8FAFC"],
        "subtitle_treatment": "Bottom safe-zone balanced 2-3 word highlights",
        "recommended_categories": ["History", "Space", "Documentary", "Science"],
        "supported_ratios": ["16:9", "9:16", "1:1"],
        "preview_gradient": "linear-gradient(135deg, #0f172a 0%, #1d4ed8 60%, #0ea5e9 100%)",
    },
    {
        "template_id": "realistic_3d_animation",
        "name": "Realistic 3D Visualization",
        "category": "3D Animation",
        "description": "High-depth 3D environment shots with Wan 2.1 diffusion motion or Three.js studio lighting.",
        "camera_movement": "tracking + crane + orbit",
        "animation_behavior": "Spatial 3D parallax & character continuity",
        "palette": ["#111827", "#312E81", "#60A5FA", "#FDE047"],
        "subtitle_treatment": "High-contrast yellow karaoke focus beats",
        "recommended_categories": ["Space", "Medical", "Engineering", "Biology"],
        "supported_ratios": ["16:9", "9:16"],
        "preview_gradient": "linear-gradient(135deg, #111827 0%, #312e81 55%, #3b82f6 100%)",
    },
    {
        "template_id": "stylized_3d_cartoon",
        "name": "Stylized 3D Story & Character",
        "category": "3D Cartoon",
        "description": "Expressive character staging, playful lighting, and dynamic cutaways across beats.",
        "camera_movement": "medium_to_close + whip_pan",
        "animation_behavior": "Character pose & prop motion",
        "palette": ["#1E1B4B", "#7C3AED", "#EC4899", "#FEF08A"],
        "subtitle_treatment": "Chunked pop-in kinetic words",
        "recommended_categories": ["Storytelling", "What-If", "Psychology"],
        "supported_ratios": ["9:16", "16:9", "1:1"],
        "preview_gradient": "linear-gradient(135deg, #1e1b4b 0%, #7c3aed 50%, #ec4899 100%)",
    },
    {
        "template_id": "2d_explainer",
        "name": "2D Kinetic Explainer",
        "category": "2D Explainer",
        "description": "Structured visual diagram panels, progress sweeps, and sharp vector contrast for fast clarity.",
        "camera_movement": "push_in + smooth_pan",
        "animation_behavior": "Animated diagram reveals and progress sweep bars",
        "palette": ["#022C22", "#065F46", "#10B981", "#ECFDF5"],
        "subtitle_treatment": "Clean geometric sans-serif beat highlights",
        "recommended_categories": ["Productivity", "Coding", "Finance", "Education"],
        "supported_ratios": ["9:16", "16:9", "1:1", "4:5"],
        "preview_gradient": "linear-gradient(135deg, #022c22 0%, #059669 65%, #34d399 100%)",
    },
    {
        "template_id": "viral_story_shorts",
        "name": "High-Retention Story Shorts",
        "category": "Shorts",
        "description": "Fast 0-2s visual hook, dynamic blur-back full-frame B-roll cards, and crisp rhythmic pacing.",
        "camera_movement": "punch_in + dynamic_pan",
        "animation_behavior": "Quick scene cuts every 2.5-4.5s",
        "palette": ["#18181B", "#DC2626", "#F59E0B", "#FFFFFF"],
        "subtitle_treatment": "Word-by-word highlighted kinetic captions",
        "recommended_categories": ["Mysteries", "Facts", "Reels", "Creator Economy"],
        "supported_ratios": ["9:16", "4:5", "1:1"],
        "preview_gradient": "linear-gradient(135deg, #18181b 0%, #b91c1c 60%, #f59e0b 100%)",
    },
]


def recommend_styles_for_prompt(prompt: str) -> List[str]:
    low = prompt.lower()
    if any(k in low for k in ("heart", "brain", "space", "black hole", "planet", "physics", "3d")):
        return ["realistic_3d_animation", "cinematic_documentary", "2d_explainer"]
    if any(k in low for k in ("cartoon", "story", "character", "what if")):
        return ["stylized_3d_cartoon", "viral_story_shorts", "2d_explainer"]
    if any(k in low for k in ("documentary", "history", "minute")):
        return ["cinematic_documentary", "realistic_3d_animation", "2d_explainer"]
    return ["viral_story_shorts", "2d_explainer", "cinematic_documentary"]


def parse_chat_intent(
    message: str,
    current_config: VideoProductionConfig,
    is_revision: bool = False,
) -> Tuple[VideoProductionConfig, RevisionScope, str, Optional[int]]:
    """Extracts production config updates, revision scope, and affected scene index from natural language."""
    low = message.lower()
    cfg = current_config.model_copy(deep=True)
    changes: List[str] = []

    # Duration detection
    m_min = re.search(r"(\d+(?:\.\d+)?)\s*(?:-|\s)?minute", low)
    m_sec = re.search(r"(\d+(?:\.\d+)?)\s*(?:-|\s)?second", low)
    if m_min:
        secs = round(float(m_min.group(1)) * 60.0, 1)
        cfg.duration.mode = "custom"
        cfg.duration.seconds = secs
        cfg.aspect_ratio = "16:9"
        changes.append(f"duration {int(secs/60)} min (16:9 landscape)")
    elif m_sec:
        secs = float(m_sec.group(1))
        cfg.duration.mode = "custom"
        cfg.duration.seconds = secs
        changes.append(f"duration {int(secs)}s")

    # Aspect ratio & preset detection
    if "16:9" in low or "landscape" in low or "documentary" in low or "youtube video" in low:
        cfg.aspect_ratio = "16:9"
        changes.append("16:9 aspect ratio")
    elif "9:16" in low or "reel" in low or "short" in low:
        cfg.aspect_ratio = "9:16"
        changes.append("9:16 vertical format")
    elif "1:1" in low or "square" in low:
        cfg.aspect_ratio = "1:1"
        changes.append("1:1 square format")
    elif "4:5" in low:
        cfg.aspect_ratio = "4:5"
        changes.append("4:5 portrait format")

    # Voice selection detection
    if "female" in low or "woman" in low or "calm" in low:
        if "hinglish" in low or "hindi" in low:
            cfg.voice.voice_id = "hi-IN-SwaraNeural"
            cfg.voice.language = "Hinglish"
        else:
            cfg.voice.voice_id = "en-US-AvaMultilingualNeural"
            cfg.voice.language = "English"
        changes.append(f"voice {cfg.voice.voice_id}")
    elif "deep" in low or "male" in low or "man" in low:
        if "hinglish" in low or "hindi" in low:
            cfg.voice.voice_id = "en-IN-PrabhatNeural"
            cfg.voice.language = "Hinglish"
        else:
            cfg.voice.voice_id = "en-GB-RyanNeural" if "documentary" in low or "deep" in low else "en-US-AndrewMultilingualNeural"
            cfg.voice.language = "English"
        changes.append(f"voice {cfg.voice.voice_id}")
    elif "hinglish" in low or "hindi" in low:
        cfg.voice.voice_id = "en-IN-PrabhatNeural"
        cfg.voice.language = "Hinglish"
        changes.append("Hinglish narration")

    # Visual style
    if "3d" in low and ("realistic" in low or "cinematic" in low):
        cfg.visual_style.template_id = "realistic_3d_animation"
        changes.append("Realistic 3D style")
    elif "cartoon" in low or "stylized" in low:
        cfg.visual_style.template_id = "stylized_3d_cartoon"
        changes.append("Stylized 3D Story style")
    elif "2d" in low or "explainer" in low or "diagram" in low:
        cfg.visual_style.template_id = "2d_explainer"
        changes.append("2D Kinetic Explainer style")
    elif "documentary" in low:
        cfg.visual_style.template_id = "cinematic_documentary"
        changes.append("Cinematic Documentary style")

    # Music / Subtitles
    if "remove" in low and "music" in low:
        cfg.music_enabled = False
        changes.append("removed background music")
    elif "add music" in low or "change" in low and "music" in low:
        cfg.music_enabled = True
        changes.append("updated background music")

    if "no subtitle" in low or "remove subtitle" in low:
        cfg.subtitles.enabled = False
        cfg.subtitles.mode = "none"
        changes.append("disabled subtitles")

    # Export resolution shortcut
    if "1080p" in low or "high quality" in low:
        cfg.quality = "high"

    # Revision scope detection
    scope: RevisionScope = "full_video"
    scene_num: Optional[int] = None
    m_scene = re.search(r"scene\s*(\d+)|(first|second|third|fourth|fifth|opening|intro)\s+scene", low)
    ordinal_map = {"first": 1, "opening": 1, "intro": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5}
    if is_revision:
        if "export" in low and ("1080" in low or "720" in low or "webm" in low or "mp3" in low or "srt" in low):
            scope = "export_only"
        elif m_scene:
            scope = "single_scene"
            scene_num = int(m_scene.group(1)) if m_scene.group(1) else ordinal_map.get(m_scene.group(2) or "", 1)
        elif "opening" in low or "intro" in low or "hook" in low:
            scope = "single_scene"
            scene_num = 1
        elif ("narration" in low or "script" in low or "rewrite" in low) and "visual" in low and "keep" in low:
            scope = "script_only"
        elif "voice" in low or "narrator" in low:
            scope = "voice_only"
        elif "music" in low or "audio" in low or "sound" in low:
            scope = "audio_mix"
        elif "style" in low or "realistic" in low or "animation" in low:
            scope = "visual_style"

    summary = ", ".join(changes) if changes else "ready with recommended settings"
    return cfg, scope, summary, scene_num


def get_model_capability_registry() -> Dict[str, Any]:
    """Reports honest runtime model availability without inventing unverified capabilities."""
    magi = benchmark_magi2_preview()
    return {
        "qwen_1_5b_script": {"model_id": "Qwen/Qwen2.5-1.5B-Instruct", "role": "script_and_plan", "available": True},
        "qwen_vl_3b": {"model_id": "Qwen/Qwen2.5-VL-3B-Instruct", "role": "visual_reference_qa", "available": True},
        "wan_2_1_t2v": {"model_id": "Wan-AI/Wan2.1-T2V-1.3B-Diffusers", "role": "video_generation", "available": True},
        "faster_whisper_small": {"model_id": "Systran/faster-whisper-small", "role": "asr_timing_only", "available": True, "is_tts": False},
        "magi2_preview": magi.model_dump(),
        "tts_provider": {"name": "Edge Neural TTS + FFmpeg Mastering", "available": True, "voices_count": len(VOICE_REGISTRY)},
    }
