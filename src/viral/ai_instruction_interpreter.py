"""
AI User Editing Instruction Interpreter.
Parses natural language video editing instructions using Gemini API or local heuristic NLP,
translating creator preferences into concrete pipeline configurations and topic weights.
"""

from __future__ import annotations

import json
import logging
import os
import re
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import WORKSPACE_DIR

logger = logging.getLogger("ai_instructions")

STYLE_KEYWORDS = {
    "neon_glow": ["neon", "glow", "cyber", "green glow", "futuristic"],
    "hormozi": ["hormozi", "bold", "yellow box", "high retention", "mrbeast"],
    "minimal": ["minimal", "clean", "subtle", "simple", "apple", "modern"],
    "cinema": ["cinema", "cinematic", "film", "movie", "documentary"],
    "karaoke": ["karaoke", "sing", "smooth bounce", "lyric"],
    "bebas_gold": ["bebas", "gold", "luxury", "finance", "money"],
}

COLOR_MAP = {
    "green": "#00FF66",
    "neon": "#00FF66",
    "blue": "#38BDF8",
    "cyan": "#06B6D4",
    "yellow": "#FFDD00",
    "gold": "#F59E0B",
    "red": "#EF4444",
    "purple": "#A855F7",
    "white": "#FFFFFF",
}


def _get_gemini_api_key() -> Optional[str]:
    """Retrieves Gemini API key from environment or local preferences file."""
    api_key = os.getenv("GEMINI_API_KEY")
    if api_key:
        return api_key
    prefs_file = WORKSPACE_DIR / "preferences.json"
    if prefs_file.exists():
        try:
            with open(prefs_file, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data.get("geminiApiKey")
        except Exception:
            pass
    return None


def interpret_user_editing_instructions(instructions: Optional[str]) -> Dict[str, Any]:
    """
    Interprets natural language editing requests into structured studio configurations.
    
    Args:
        instructions: Freeform text prompt describing desired video editing style.
        
    Returns:
        Dict[str, Any]: Parsed configuration matching pipeline parameters.
    """
    if not instructions or not instructions.strip():
        return {}

    text = instructions.strip()
    api_key = _get_gemini_api_key()

    if api_key:
        try:
            gemini_result = _call_gemini_interpreter(text, api_key)
            if gemini_result:
                return gemini_result
        except Exception as exc:
            logger.warning(f"Gemini instruction parsing failed, falling back to local NLP: {exc}")

    return _heuristic_instruction_parser(text)


def _call_gemini_interpreter(instructions: str, api_key: str) -> Optional[Dict[str, Any]]:
    """Calls Gemini REST API to interpret instructions into structured JSON."""
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    system_prompt = (
        "You are an expert video director for ArtemisStudio. Analyze this user request for editing a video:\n"
        f"\"{instructions}\"\n\n"
        "Extract the creative parameters into strict JSON with these exact fields:\n"
        "{\n"
        "  \"target_topics\": [\"keyword1\", \"keyword2\"],\n"
        "  \"pacing\": \"fast\" | \"normal\" | \"chill\",\n"
        "  \"subtitle_style\": \"hormozi\" | \"neon_glow\" | \"minimal\" | \"cinema\" | \"karaoke\" | \"bebas_gold\",\n"
        "  \"accent_color\": \"#HEX\",\n"
        "  \"broll_mode\": \"hybrid\" | \"stock\" | \"ai\" | \"off\",\n"
        "  \"use_memes\": true | false,\n"
        "  \"custom_hook_headline\": \"Short catchy hook title or null\",\n"
        "  \"grade\": \"vibrant\" | \"cinematic\" | \"clean\" | \"moody\"\n"
        "}\n"
        "Return ONLY the JSON object."
    )
    payload = {"contents": [{"parts": [{"text": system_prompt}]}]}
    req_data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=req_data, headers={"Content-Type": "application/json"})

    with urllib.request.urlopen(req, timeout=6) as response:
        res_json = json.loads(response.read().decode("utf-8"))
        raw = res_json["candidates"][0]["content"]["parts"][0]["text"]
        match = re.search(r"\{.*\}", raw, re.DOTALL)
        if match:
            return json.loads(match.group(0))
    return None


def _heuristic_instruction_parser(text: str) -> Dict[str, Any]:
    """Heuristic rule-based NLP extraction when offline or without API key."""
    t_lower = text.lower()
    result: Dict[str, Any] = {
        "target_topics": [],
        "pacing": "normal",
        "subtitle_style": "hormozi",
        "accent_color": "#FFDD00",
        "broll_mode": "hybrid",
        "use_memes": False,
        "custom_hook_headline": None,
        "grade": "vibrant",
    }

    # 1. Pacing Detection
    if any(w in t_lower for w in ["fast", "snappy", "quick", "speed up", "rapid", "energetic"]):
        result["pacing"] = "fast"
    elif any(w in t_lower for w in ["slow", "chill", "calm", "relax", "podcast"]):
        result["pacing"] = "chill"

    # 2. Subtitle Style Detection
    for style, kws in STYLE_KEYWORDS.items():
        if any(kw in t_lower for kw in kws):
            result["subtitle_style"] = style
            break

    # 3. Accent Color Detection
    for color_name, hex_code in COLOR_MAP.items():
        if re.search(rf"\b{color_name}\b", t_lower):
            result["accent_color"] = hex_code
            break

    # 4. B-Roll Preferences
    if any(w in t_lower for w in ["no broll", "disable broll", "without broll", "no b-roll"]):
        result["broll_mode"] = "off"
    elif "stock" in t_lower:
        result["broll_mode"] = "stock"
    elif "ai" in t_lower and "broll" in t_lower:
        result["broll_mode"] = "ai"

    # 5. Memes
    if any(w in t_lower for w in ["meme", "funny", "humor", "joke", "laugh"]):
        result["use_memes"] = True

    # 6. Color Grade
    if any(w in t_lower for w in ["movie", "cinema", "cinematic", "film"]):
        result["grade"] = "cinematic"
    elif any(w in t_lower for w in ["moody", "dark", "noir"]):
        result["grade"] = "moody"
    elif any(w in t_lower for w in ["clean", "natural", "neutral"]):
        result["grade"] = "clean"

    # 7. Topic extraction (e.g. "focus on X", "about Y")
    topic_matches = re.findall(r"(?:focus(?:ing)?\s+on|about|discussing|highlight)\s+([a-zA-Z0-9\s]{3,30})", t_lower)
    for tm in topic_matches:
        clean_topic = tm.split("and")[0].split(",")[0].strip()
        if clean_topic and clean_topic not in result["target_topics"]:
            result["target_topics"].append(clean_topic)

    # 8. Custom Hook Headline
    headline_match = re.search(r"(?:headline|title|hook)\s*[:=]\s*[\"']?([^\"'\n\r]+)[\"']?", text, re.IGNORECASE)
    if headline_match:
        result["custom_hook_headline"] = headline_match.group(1).strip()

    return result


def apply_instruction_preferences(
    preferences: Dict[str, Any],
    pipeline_params: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Merges interpreted user instructions into pipeline execution arguments.
    
    Args:
        preferences: Output of interpret_user_editing_instructions.
        pipeline_params: Target pipeline parameters dictionary.
        
    Returns:
        Dict[str, Any]: Enhanced pipeline parameters.
    """
    if not preferences:
        return pipeline_params

    merged = dict(pipeline_params)

    if preferences.get("subtitle_style"):
        merged["style"] = preferences["subtitle_style"]
    if preferences.get("grade"):
        merged["grade"] = preferences["grade"]
    if preferences.get("broll_mode"):
        merged["broll_mode"] = preferences["broll_mode"]
    if preferences.get("use_memes") is not None:
        merged["use_memes"] = preferences["use_memes"]
    if preferences.get("custom_hook_headline"):
        merged["hook_title"] = preferences["custom_hook_headline"]
        merged["hook_mode"] = True
    if preferences.get("target_topics"):
        merged["target_topics"] = preferences["target_topics"]
    if preferences.get("accent_color"):
        merged["accent_color"] = preferences["accent_color"]

    return merged
