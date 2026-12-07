"""
Font Registry and Resolution Service.
Discovers and resolves viral typography assets from assets/fonts for ASS subtitle generation.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Dict, List, Optional

FONTS_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"
SUPPORTED_EXTENSIONS = (".ttf", ".otf")


def _display_name(stem: str) -> str:
    """Formats font filename into clean human title."""
    return stem.replace("-", " ").replace("_", " ").strip().title()


def get_available_fonts() -> List[Dict[str, Any]]:
    """
    Scans assets/fonts directory and returns list of installed font descriptors.
    """
    fonts = []
    if not FONTS_DIR.exists():
        return fonts

    for font_path in sorted(FONTS_DIR.iterdir()):
        if font_path.is_file() and font_path.suffix.lower() in SUPPORTED_EXTENSIONS:
            fonts.append({
                "name": font_path.stem,
                "display_name": _display_name(font_path.stem),
                "filename": font_path.name,
                "file_path": str(font_path),
                "extension": font_path.suffix.lower(),
            })
    return fonts


def find_font_path(font_name: str) -> Optional[Path]:
    """
    Resolves a font family name or filename to its absolute Path on disk.
    
    Args:
        font_name: Font name (e.g. 'THEBOLDFONT', 'TikTokSans-Bold', 'Montserrat').
        
    Returns:
        Optional[Path]: Absolute Path to font file or None if not located.
    """
    if not font_name:
        return None

    requested = font_name.strip()
    if not FONTS_DIR.exists():
        return None

    # 1. Exact filename check
    exact_file = FONTS_DIR / requested
    if exact_file.exists() and exact_file.suffix.lower() in SUPPORTED_EXTENSIONS:
        return exact_file

    # 2. Extension check
    for ext in SUPPORTED_EXTENSIONS:
        cand = FONTS_DIR / f"{requested}{ext}"
        if cand.exists():
            return cand

    # 3. Normalized case-insensitive matching
    norm_req = re.sub(r"[^a-z0-9]", "", requested.lower())
    for font in get_available_fonts():
        norm_cand = re.sub(r"[^a-z0-9]", "", font["name"].lower())
        if norm_req in norm_cand or norm_cand in norm_req:
            return Path(font["file_path"])

    # 4. Fallback to THEBOLDFONT if available
    default_fallback = FONTS_DIR / "THEBOLDFONT.ttf"
    if default_fallback.exists():
        return default_fallback

    return None
