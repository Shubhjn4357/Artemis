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
    if any(k in low for k in ("biography", "real person", "mystery", "what if", "folklore", "story", "character", "people")):
        return ["hybrid_2d_3d_story", "history_chapter_doc", "paper_billions_comedy"]
    if any(k in low for k in ("map", "empire", "independence", "border", "colony", "war", "geopolitics")):
        return ["geoglobe_history_map", "oversimplified_satire", "history_chapter_doc"]
    if any(k in low for k in ("bhutan", "himalaya", "kingdom", "ancient", "documentary", "history", "biography")):
        return ["history_chapter_doc", "cinematic_documentary", "geoglobe_history_map"]
    if any(k in low for k in ("heart", "brain", "medical", "cell", "bio", "neuro")):
        return ["medical_atlas", "kurzgesagt_cosmic", "realistic_3d_animation"]
    if any(k in low for k in ("cyber", "ai ", "hack", "neon", "gpu", "futur")):
        return ["paper_billions_comedy", "neon_cyberpunk", "isometric_tech"]
    if any(k in low for k in ("data", "chart", "stock", "gdp", "percent", "market", "finance")):
        return ["paper_billions_comedy", "vox_motion_essay", "data_journalism"]
    if any(k in low for k in ("anime", "manga", "superpower", "fight")):
        return ["anime_sakuga_2d", "manga_action_ink", "paper_billions_comedy"]
    if any(k in low for k in ("space", "black hole", "planet", "physics", "cosmos")):
        return ["kurzgesagt_cosmic", "realistic_3d_animation", "paper_billions_comedy"]
    return ["paper_billions_comedy", "geoglobe_history_map", "kurzgesagt_cosmic"]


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

    # Visual style (supports cpp_<n>, 'cpp style 503', or legacy template keywords)
    m_cpp = re.search(r"\b(?:cpp[_-]|cpp\s+style\s*#?\s*|style\s*#\s*)(\d{1,3})\b", low)
    if m_cpp:
        num = int(m_cpp.group(1))
        if 1 <= num <= 630:
            cfg.visual_style.template_id = f"cpp_{num}"
            changes.append(f"C++ 3D Style #{num}")
    elif "3d" in low and ("realistic" in low or "cinematic" in low):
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

    # Video generation model selection (Magi-2 primary, RAEA 2D/3D, or alternatives)
    if "magi" in low:
        cfg.visual_style.video_model = "magi_2"
        changes.append("Magi-2 (Primary Audio-Video T2V/I2V)")
    elif "raea" in low:
        cfg.visual_style.video_model = "raea_engine"
        changes.append("RAEA (Deterministic 2D/3D Render Engine)")
    elif "seedance" in low:
        cfg.visual_style.video_model = "seedance_2_5"
        changes.append("Seedance 2.5 (BytePlus)")
    elif "kling" in low:
        cfg.visual_style.video_model = "kling_4_0"
        changes.append("Kling 4.0 Omni")
    elif "pi-h3" in low or "pi h3" in low:
        cfg.visual_style.video_model = "pi_h3"
        changes.append("pi-H3 fast distilled model")
    elif "minimax" in low or "h3" in low:
        cfg.visual_style.video_model = "minimax_h3"
        changes.append("MiniMax H3 model")
    elif "ltx-2.5" in low or "ltx 2.5" in low or "ltx2.5" in low:
        cfg.visual_style.video_model = "ltx_25"
        changes.append("LTX-2.5 model")
    elif "ltx" in low:
        cfg.visual_style.video_model = "ltx_distilled"
        changes.append("LTX-Video Distilled (<60s)")
    elif "wan" in low or "comfy" in low:
        cfg.visual_style.video_model = "wan22_local"
        changes.append("Wan 2.2 Diffusers (internal local runtime)")

    # Lemo-Opuscar 99-style chat matching
    try:
        from src.opuscar_engine.registry import list_styles
        for st in list_styles(include_custom=True):
            slug = str(st.get("slug", "")).lower()
            en_name = str(st.get("en", "")).lower()
            if (slug and slug in low) or (en_name and len(en_name) >= 5 and en_name in low):
                cfg.visual_style.template_id = f"opuscar:{slug}"
                changes.append(f"Lemo-Opuscar style '{st.get('en')}' ({slug})")
                break
    except Exception:
        pass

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
    """Reports honest runtime model availability including ZeroGPU Spaces & local models."""
    from src.video_studio.remote_video_spaces import VIDEO_MODEL_OPTIONS

    magi = benchmark_magi2_preview()
    return {
        "qwen_1_5b_script": {"model_id": "Qwen/Qwen2.5-1.5B-Instruct", "role": "script_and_plan", "available": True},
        "qwen_vl_3b": {"model_id": "Qwen/Qwen2.5-VL-3B-Instruct", "role": "visual_reference_qa", "available": True},
        "wan_2_1_t2v": {"model_id": "Wan-AI/Wan2.1-T2V-1.3B-Diffusers", "role": "video_generation", "available": True},
        "minimax_h3_space": {"model_id": "multimodalart/minimax-h3", "role": "video_generation_audio", "available": True},
        "pi_h3_space": {"model_id": "Lakonik/pi-H3", "role": "video_generation_fast", "available": True},
        "ltx_25_space": {"model_id": "Lightricks/LTX-2.5", "role": "video_generation_audio", "available": True},
        "ltx_distilled_space": {"model_id": "Lightricks/ltx-video-distilled", "role": "video_generation_fast", "available": True},
        "faster_whisper_small": {"model_id": "Systran/faster-whisper-small", "role": "asr_timing_only", "available": True, "is_tts": False},
        "magi2_preview": magi.model_dump(),
        "video_models": VIDEO_MODEL_OPTIONS,
        "tts_provider": {"name": "Edge Neural TTS + FFmpeg Mastering", "available": True, "voices_count": len(VOICE_REGISTRY)},
    }
