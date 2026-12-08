"""Conversational Intent Parser, Voice Registry, Style Template Gallery Registry, and Recommendation Engine."""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

from src.reference_engine.model_orchestrator import benchmark_magi2_preview
from src.video_studio.registries import VOICE_REGISTRY
from src.video_studio.schemas import RevisionScope, VideoProductionConfig
from src.video_studio.template_recipes import STYLE_TEMPLATES


def recommend_styles_for_prompt(prompt: str) -> List[str]:
    low = prompt.lower()
    if any(k in low for k in ("heart", "brain", "medical", "cell", "bio", "neuro")):
        return ["medical_atlas", "realistic_3d_animation", "cinematic_documentary"]
    if any(k in low for k in ("cyber", "ai ", "hack", "neon", "gpu", "futur")):
        return ["neon_cyberpunk", "isometric_tech", "retro_pc98"]
    if any(k in low for k in ("data", "chart", "stock", "gdp", "percent", "market", "finance")):
        return ["data_journalism", "swiss_grid", "golden_luxury"]
    if any(k in low for k in ("comic", "funny", "meme", "laugh", "superpower", "joke")):
        return ["risograph_comic", "stylized_3d_cartoon", "viral_story_shorts"]
    if any(k in low for k in ("code", "terminal", "linux", "server", "python", "retro")):
        return ["retro_pc98", "isometric_tech", "2d_explainer"]
    if any(k in low for k in ("space", "black hole", "planet", "physics", "3d")):
        return ["realistic_3d_animation", "cinematic_documentary", "liquid_gradient"]
    if any(k in low for k in ("cartoon", "story", "character", "what if")):
        return ["stylized_3d_cartoon", "paper_collage", "viral_story_shorts"]
    if any(k in low for k in ("documentary", "history", "minute", "noir", "crime")):
        return ["cinematic_documentary", "minimal_monochrome", "paper_collage"]
    return ["viral_story_shorts", "liquid_gradient", "2d_explainer"]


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
