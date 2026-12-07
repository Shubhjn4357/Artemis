"""
Locked Character, Shadow & Prop Design Bible.
Enforces strict geometric, color, hairstyle, wardrobe, and voice continuity across
every camera cut in 'The Shadow That Waved Back'.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any, Dict

from src.animation_studio import ANIMATION_REFS_DIR, ANIMATION_WORKSPACE_DIR

LOCKED_BIBLE_FILE = ANIMATION_WORKSPACE_DIR / "locked_bible.json"


def build_locked_character_bible() -> Dict[str, Any]:
    """Builds the immutable design bible grounded in uploaded turnaround sheets."""
    return {
        "film_title": "THE SHADOW THAT WAVED BACK",
        "tagline": "Every night, the shadow remembers what the world forgot.",
        "aspect_ratio": "16:9",
        "resolution": {"width": 1920, "height": 1080},
        "fps": 24,
        "visual_style": {
            "mode": "stylized_3d_2d_hybrid",
            "outline_width": 0.022,
            "outline_color": "#0d111a",
            "toon_bands": 4,
            "shadow_ink_color": "#080c16",
            "shadow_rim_glow": "#38bdf8",
        },
        "references": {
            "ari_sheet": str((ANIMATION_REFS_DIR / "ari_turnaround.jpg").resolve()),
            "mira_sheet": str((ANIMATION_REFS_DIR / "mira_turnaround.jpg").resolve()),
            "leena_sheet": str((ANIMATION_REFS_DIR / "leena_turnaround.jpg").resolve()),
            "street_night": str((ANIMATION_REFS_DIR / "env_street_night.jpg").resolve()),
            "cinema_interior": str((ANIMATION_REFS_DIR / "env_cinema_interior.jpg").resolve()),
            "sunrise": str((ANIMATION_REFS_DIR / "env_sunrise.jpg").resolve()),
        },
        "characters": {
            "ARI": {
                "name": "Ari",
                "age": 12,
                "height_m": 1.46,
                "head_radius": 0.22,
                "hair_style": "messy_parted_spiky_locks",
                "palette": {
                    "skin": "#F0B896",
                    "blush": "#E58B73",
                    "hair": "#14161D",
                    "eye_iris": "#533118",
                    "jacket": "#F5B700",
                    "jacket_trim": "#C98A00",
                    "inner_hoodie": "#1E2430",
                    "inner_tee": "#F3F4F6",
                    "pants": "#213A58",
                    "shoes_main": "#F8FAFC",
                    "shoes_accent": "#F5B700",
                    "laces": "#7C3AED",
                },
                "garment": "mustard_hooded_raincoat_over_dark_hoodie",
                "voice": {"id": "en-US-AndrewNeural", "pitch": "+14Hz", "rate": "-3%"},
                "ari_vo_voice": {"id": "en-US-AndrewNeural", "pitch": "+4Hz", "rate": "-8%"},
            },
            "YOUNG_ARI": {
                "name": "Young Ari",
                "age": 4,
                "height_m": 1.04,
                "head_radius": 0.21,
                "hair_style": "soft_messy_short_locks",
                "palette": {
                    "skin": "#F2BEA0",
                    "blush": "#EA937B",
                    "hair": "#161820",
                    "eye_iris": "#533118",
                    "jacket": "#E6A800",
                    "jacket_trim": "#BD8200",
                    "inner_hoodie": "#283142",
                    "inner_tee": "#F3F4F6",
                    "pants": "#2B4666",
                    "shoes_main": "#F1F5F9",
                    "shoes_accent": "#F5B700",
                    "laces": "#7C3AED",
                },
                "garment": "small_mustard_jacket",
                "voice": {"id": "en-US-AnaNeural", "pitch": "+12Hz", "rate": "+2%"},
            },
            "MIRA": {
                "name": "Mira",
                "age": 15,
                "height_m": 1.56,
                "head_radius": 0.21,
                "hair_style": "wavy_shoulder_hair_with_clip",
                "palette": {
                    "skin": "#F0B99A",
                    "blush": "#EB8C7A",
                    "hair": "#251917",
                    "eye_iris": "#4A2B13",
                    "jacket": "#2D8A78",
                    "jacket_trim": "#1E6658",
                    "inner_hoodie": "#1E293B",
                    "inner_tee": "#E2E8F0",
                    "pants": "#1F2937",
                    "shoes_main": "#334155",
                    "shoes_accent": "#2D8A78",
                    "shell_pendant": "#F8FAFC",
                },
                "garment": "sea_green_raincoat_with_shell_necklace",
                "voice": {"id": "en-US-JennyNeural", "pitch": "+10Hz", "rate": "+3%"},
            },
            "LEENA": {
                "name": "Leena",
                "age": 39,
                "height_m": 1.66,
                "head_radius": 0.20,
                "hair_style": "loose_low_bun_with_side_strands",
                "palette": {
                    "skin": "#E6AF8E",
                    "blush": "#D98A77",
                    "hair": "#19181F",
                    "eye_iris": "#3D2314",
                    "jacket": "#313F70",
                    "jacket_trim": "#232D52",
                    "inner_hoodie": "#F5EFE6",
                    "inner_tee": "#F5EFE6",
                    "pants": "#1E222E",
                    "shoes_main": "#1F2937",
                    "shoes_accent": "#313F70",
                },
                "garment": "indigo_cardigan_over_cream_blouse",
                "voice": {"id": "en-GB-SoniaNeural", "pitch": "-6Hz", "rate": "-6%"},
            },
        },
        "props": {
            "broken_umbrella": {"color": "#334155", "bent_rib": True},
            "flashlight": {"body": "#475569", "beam": "#FEF3C7"},
            "shell": {"base": "#F8FAFC", "spiral": "#CBD5E1"},
            "torn_ticket": {"paper": "#FDE68A", "ink": "#451A03"},
            "film_canister": {"metal": "#94A3B8", "label": "#FEF9C3"},
            "memory_box": {"cardboard": "#A16207", "tape": "#CA8A04"},
        },
    }


def lock_character_bible() -> Dict[str, Any]:
    """Writes immutable bible + SHA256 continuity hash so shots verify against the lock."""
    bible = build_locked_character_bible()
    payload = json.dumps(bible, sort_keys=True)
    bible["lock_sha256"] = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    LOCKED_BIBLE_FILE.write_text(json.dumps(bible, indent=2), encoding="utf-8")
    return bible


def load_locked_bible() -> Dict[str, Any]:
    """Loads or initializes the locked character design bible."""
    if LOCKED_BIBLE_FILE.exists():
        return json.loads(LOCKED_BIBLE_FILE.read_text(encoding="utf-8"))
    return lock_character_bible()
