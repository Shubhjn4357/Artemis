"""
Caption template definitions and color utilities for animated video subtitles.
Supports 13 viral styles: default, hormozi, mrbeast, minimal, tiktok, neon,
podcast, ali_abdaal, vox_explainer, cyberpunk, karaoke_bouncy, devin_jatho, and behind_speaker.

Provides exact ASS hex color conversion and canvas-aware font scaling.
"""

from __future__ import annotations

from typing import Any, Dict, Optional

from src.caption_presets import CAPTION_TEMPLATES

TEMPLATE_DEFAULTS: Dict[str, Any] = {
    "font_family": "Arial",
    "font_size": 30,
    "font_color": "#FFFFFF",
    "highlight_color": "#FFE000",
    "emphasis_color": "#FFE000",
    "stroke_color": "#000000",
    "stroke_width": 3,
    "background": False,
    "background_color": None,
    "word_box": False,
    "word_box_color": None,
    "animation": "karaoke",
    "word_pop": True,
    "emoji": True,
    "uppercase": False,
    "shadow": True,
    "glow": False,
    "max_words_per_line": 4,
    "position_y": 0.80,
}


def hex_to_ass_color(hex_color: Optional[str], default_ass: str = "&H00FFFFFF&") -> str:
    """
    Converts CSS hex color (#RRGGBB or #RRGGBBAA) to ASS &HAABBGGRR& format.
    
    Args:
        hex_color: CSS hex string.
        default_ass: Fallback ASS color if input is invalid.
        
    Returns:
        str: ASS color formatted as &HAABBGGRR&.
    """
    if not hex_color:
        return default_ass
    clean = hex_color.replace("#", "").strip()
    try:
        if len(clean) == 6:
            r = int(clean[0:2], 16)
            g = int(clean[2:4], 16)
            b = int(clean[4:6], 16)
            return f"&H00{b:02X}{g:02X}{r:02X}&"
        elif len(clean) == 8:
            r = int(clean[0:2], 16)
            g = int(clean[2:4], 16)
            b = int(clean[4:6], 16)
            css_alpha = int(clean[6:8], 16)
            # ASS alpha is inverted: 00 is fully opaque, FF is fully transparent
            ass_alpha = 255 - css_alpha
            return f"&H{ass_alpha:02X}{b:02X}{g:02X}{r:02X}&"
    except ValueError:
        pass
    return default_ass


def get_scaled_font_size(base_size: int, video_width: int, base_width: int = 560) -> int:
    """
    Scales font size proportionally to the video canvas width.
    
    Args:
        base_size: Font size designed for mobile width (560px).
        video_width: Actual output video width in pixels.
        base_width: Reference base width.
        
    Returns:
        int: Scaled font size in pixels.
    """
    scale = max(0.5, video_width / float(base_width))
    return int(round(base_size * scale))


def get_template(name: str) -> Dict[str, Any]:
    """
    Retrieves template configuration merged with defaults.
    
    Args:
        name: Name of style preset.
        
    Returns:
        Dict[str, Any]: Complete style options.
    """
    key = (name or "").lower().strip()
    tmpl = CAPTION_TEMPLATES.get(key, CAPTION_TEMPLATES["default"])
    merged = dict(TEMPLATE_DEFAULTS)
    merged.update(tmpl)
    return merged
