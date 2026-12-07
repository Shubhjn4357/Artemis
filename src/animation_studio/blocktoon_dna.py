"""
BLOCKTOON STORYTIME 3D — Expanded Character DNA & Variant Registry.
Provides 28 diverse rigged human character variants (distinct accessories, hair,
clothes, shoes, eyes, mouths, skin/hand colors) + 6 rigged imaginary monster entities.
"""

from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

from src.animation_studio import ANIMATION_WORKSPACE_DIR

DNA_FILE = ANIMATION_WORKSPACE_DIR / "blocktoon_dna_v2.json"

CORE_CAST: List[Dict[str, Any]] = [
    {
        "id": "leo", "name": "Leo", "entity_type": "human", "role": "Curious Storyteller",
        "head_shape": "rounded_square", "eye_style": "large", "mouth_style": "smile",
        "hair_style": "spiky", "clothing": "hoodie", "shoe_style": "sneakers", "accessory": "backpack",
        "proportions": {"height": 0.96, "width": 0.98},
        "palette": {"skin": "#F2C19E", "skin_shadow": "#DFA37D", "hair": "#1C1917", "iris": "#4A2B13", "shirt": "#F59E0B", "accent": "#D97706", "pants": "#1E3A8A", "shoes": "#F8FAFC", "accessory": "#EF4444"},
        "voice": {"id": "en-US-AndrewNeural", "pitch": "+12Hz", "rate": "+0%"},
    },
    {
        "id": "maya", "name": "Maya", "entity_type": "human", "role": "Brave Best Friend",
        "head_shape": "rounded_square", "eye_style": "wide", "mouth_style": "smile",
        "hair_style": "long", "clothing": "jacket", "shoe_style": "boots", "accessory": "headphones",
        "proportions": {"height": 0.95, "width": 0.94},
        "palette": {"skin": "#E6AD87", "skin_shadow": "#C98D68", "hair": "#3E2723", "iris": "#1E3A8A", "shirt": "#10B981", "accent": "#059669", "pants": "#334155", "shoes": "#1E293B", "accessory": "#38BDF8"},
        "voice": {"id": "en-US-JennyNeural", "pitch": "+10Hz", "rate": "+2%"},
    },
    {
        "id": "sam", "name": "Sam", "entity_type": "human", "role": "Goofy Friend",
        "head_shape": "oversized", "eye_style": "round", "mouth_style": "grin",
        "hair_style": "curly", "clothing": "hoodie", "shoe_style": "hi_tops", "accessory": "cap",
        "proportions": {"height": 1.00, "width": 1.08},
        "palette": {"skin": "#C68642", "skin_shadow": "#A1662F", "hair": "#18181B", "iris": "#292524", "shirt": "#EF4444", "accent": "#B91C1C", "pants": "#1E293B", "shoes": "#FACC15", "accessory": "#2563EB"},
        "voice": {"id": "en-US-ChristopherNeural", "pitch": "+6Hz", "rate": "+3%"},
    },
    {
        "id": "chloe", "name": "Chloe", "entity_type": "human", "role": "Class Genius",
        "head_shape": "rectangular", "eye_style": "large", "mouth_style": "smirk",
        "hair_style": "bun", "clothing": "shirt", "shoe_style": "loafers", "accessory": "glasses",
        "proportions": {"height": 0.94, "width": 0.92},
        "palette": {"skin": "#F7D3BA", "skin_shadow": "#DEAE91", "hair": "#451A03", "iris": "#0F766E", "shirt": "#8B5CF6", "accent": "#6D28D9", "pants": "#1E1B4B", "shoes": "#475569", "accessory": "#0F172A"},
        "voice": {"id": "en-US-AnaNeural", "pitch": "+8Hz", "rate": "+0%"},
    },
    {
        "id": "ms_bell", "name": "Ms. Bell", "entity_type": "human", "role": "Teacher",
        "head_shape": "rectangular", "eye_style": "round", "mouth_style": "smile",
        "hair_style": "bob", "clothing": "suit", "shoe_style": "loafers", "accessory": "glasses",
        "proportions": {"height": 1.12, "width": 1.02},
        "palette": {"skin": "#F0B896", "skin_shadow": "#CF9574", "hair": "#27272A", "iris": "#3F2E26", "shirt": "#0EA5E9", "accent": "#0284C7", "pants": "#0F172A", "shoes": "#1E293B", "accessory": "#D97706"},
        "voice": {"id": "en-GB-SoniaNeural", "pitch": "-4Hz", "rate": "-3%"},
    },
    {
        "id": "coach_dan", "name": "Coach Dan", "entity_type": "human", "role": "Coach / Officer",
        "head_shape": "square", "eye_style": "determined", "mouth_style": "smirk",
        "hair_style": "short", "clothing": "jersey", "shoe_style": "sneakers", "accessory": "sunglasses",
        "proportions": {"height": 1.16, "width": 1.18},
        "palette": {"skin": "#D99B72", "skin_shadow": "#B57852", "hair": "#334155", "iris": "#1E293B", "shirt": "#2563EB", "accent": "#1D4ED8", "pants": "#1E293B", "shoes": "#F8FAFC", "accessory": "#090B10"},
        "voice": {"id": "en-US-GuyNeural", "pitch": "-8Hz", "rate": "-4%"},
    },
    {
        "id": "pip", "name": "Pip", "entity_type": "human", "role": "What-If Protagonist",
        "head_shape": "rounded_square", "eye_style": "large", "mouth_style": "smile",
        "hair_style": "spiky", "clothing": "hoodie", "shoe_style": "hi_tops", "accessory": "none",
        "proportions": {"height": 0.96, "width": 0.96},
        "palette": {"skin": "#F2C19E", "skin_shadow": "#D99A73", "hair": "#1C1917", "iris": "#3B2214", "shirt": "#1E293B", "accent": "#F59E0B", "pants": "#0F172A", "shoes": "#F59E0B", "accessory": "#F59E0B"},
        "voice": {"id": "en-US-AndrewNeural", "pitch": "+8Hz", "rate": "+4%"},
    },
    {
        "id": "suit", "name": "The Suit", "entity_type": "human", "role": "Mysterious Agent",
        "head_shape": "rectangular", "eye_style": "determined", "mouth_style": "smirk",
        "hair_style": "pompadour", "clothing": "suit", "shoe_style": "loafers", "accessory": "sunglasses",
        "proportions": {"height": 1.12, "width": 1.02},
        "palette": {"skin": "#E6B494", "skin_shadow": "#C59172", "hair": "#0F172A", "iris": "#1E293B", "shirt": "#0F172A", "accent": "#DC2626", "pants": "#090B10", "shoes": "#18181B", "accessory": "#090B10"},
        "voice": {"id": "en-US-GuyNeural", "pitch": "-12Hz", "rate": "-4%"},
    },
]

_SKINS = [("#FCE0D2", "#E3B8A3"), ("#F2C19E", "#D99D78"), ("#D99B72", "#B57852"), ("#A86E44", "#82502E"), ("#6E4228", "#502E1A")]
_HAIRS = ["#18181B", "#451A03", "#B45309", "#FACC15", "#DC2626", "#7C3AED", "#0284C7", "#EC4899"]
_HAIR_STYLES = ["short", "spiky", "curly", "long", "bun", "mohawk", "pigtails", "pompadour", "bob", "afro"]
_CLOTHES = ["hoodie", "jacket", "shirt", "suit", "armor", "jersey", "labcoat"]
_SHOES = ["sneakers", "boots", "loafers", "hi_tops"]
_ACCESSORIES = ["none", "glasses", "sunglasses", "cap", "beanie", "headphones", "crown", "backpack", "bowtie"]
_EYES = ["round", "large", "wide", "determined"]
_MOUTHS = ["smile", "grin", "smirk", "tiny", "frown"]
_SHIRT_COLS = ["#3B82F6", "#EF4444", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#06B6D4", "#F97316", "#6366F1", "#14B8A6"]
_PANT_COLS = ["#1E293B", "#1E3A8A", "#334155", "#312E81", "#3F3F46", "#0F172A"]
_NAMES = [
    "Kai", "Zoe", "Noah", "Lily", "Ethan", "Nia", "Lucas", "Aria", "Max", "Ruby",
    "Owen", "Mila", "Alex", "Tara", "Jay", "Eva", "Ben", "Sia", "Caleb", "Nora", "Eli", "Zara",
]


def _build_full_variant_roster() -> List[Dict[str, Any]]:
    roster = list(CORE_CAST)
    for idx, name in enumerate(_NAMES):
        skin, skin_sh = _SKINS[idx % len(_SKINS)]
        hair_col = _HAIRS[(idx * 3) % len(_HAIRS)]
        shirt_col = _SHIRT_COLS[(idx * 7) % len(_SHIRT_COLS)]
        pant_col = _PANT_COLS[(idx * 5) % len(_PANT_COLS)]
        roster.append({
            "id": f"var_{name.lower()}",
            "name": name,
            "entity_type": "human",
            "role": f"Cast Variant #{idx + 7}",
            "head_shape": ["rounded_square", "square", "rectangular", "oversized"][idx % 4],
            "eye_style": _EYES[idx % len(_EYES)],
            "mouth_style": _MOUTHS[idx % len(_MOUTHS)],
            "hair_style": _HAIR_STYLES[idx % len(_HAIR_STYLES)],
            "clothing": _CLOTHES[idx % len(_CLOTHES)],
            "shoe_style": _SHOES[idx % len(_SHOES)],
            "accessory": _ACCESSORIES[(idx + 1) % len(_ACCESSORIES)],
            "proportions": {"height": round(0.88 + (idx % 5) * 0.06, 2), "width": round(0.92 + (idx % 4) * 0.05, 2)},
            "palette": {
                "skin": skin, "skin_shadow": skin_sh, "hair": hair_col,
                "iris": ["#3B2214", "#1E3A8A", "#047857", "#6D28D9"][idx % 4],
                "shirt": shirt_col, "accent": _SHIRT_COLS[(idx + 3) % len(_SHIRT_COLS)],
                "pants": pant_col, "shoes": ["#F8FAFC", "#1E293B", "#FACC15", "#EF4444"][idx % 4],
                "accessory": _SHIRT_COLS[(idx + 5) % len(_SHIRT_COLS)],
            },
            "voice": {"id": "en-US-JennyNeural" if idx % 2 else "en-US-AndrewNeural", "pitch": "+4Hz", "rate": "+0%"},
        })

    # 6 Rigged Imaginary Monster Entities
    monsters = [
        ("monster_slime", "Gloop Slime", "slime", "#22C55E", "#86EFAC"),
        ("monster_golem", "Stone Golem", "golem", "#64748B", "#38BDF8"),
        ("monster_ghost", "Boo Phantom", "ghost", "#E0F2FE", "#7DD3FC"),
        ("monster_dragon", "Ember Dragon", "dragon", "#EF4444", "#FACC15"),
        ("monster_robot", "Bit-Bot 9000", "robot", "#3B82F6", "#FDE047"),
        ("monster_alien", "Zorgon Alien", "alien", "#A855F7", "#4ADE80"),
    ]
    for mid, mname, mtype, c_main, c_acc in monsters:
        roster.append({
            "id": mid, "name": mname, "entity_type": mtype, "role": "Imaginary Entity",
            "head_shape": "oversized", "eye_style": "wide", "mouth_style": "grin",
            "hair_style": "short", "clothing": "armor", "shoe_style": "boots", "accessory": "none",
            "proportions": {"height": 1.05, "width": 1.10},
            "palette": {"skin": c_main, "skin_shadow": c_main, "hair": c_acc, "iris": c_acc, "shirt": c_main, "accent": c_acc, "pants": c_main, "shoes": c_acc, "accessory": c_acc},
            "voice": {"id": "en-US-GuyNeural", "pitch": "-14Hz", "rate": "-6%"},
        })
    return roster


def load_character_dna_library() -> List[Dict[str, Any]]:
    """Loads all 34 permanent Character & Monster DNA variants."""
    if not DNA_FILE.exists():
        DNA_FILE.parent.mkdir(parents=True, exist_ok=True)
        roster = _build_full_variant_roster()
        DNA_FILE.write_text(json.dumps(roster, indent=2), encoding="utf-8")
        return roster
    return json.loads(DNA_FILE.read_text(encoding="utf-8"))


def save_character_dna(char_data: Dict[str, Any]) -> Dict[str, Any]:
    cast = load_character_dna_library()
    cid = str(char_data.get("id") or "").strip().lower().replace(" ", "_")
    if not cid:
        raise ValueError("Character DNA requires a valid 'id'.")
    char_data["id"] = cid
    for idx, item in enumerate(cast):
        if item["id"] == cid:
            cast[idx] = char_data
            DNA_FILE.write_text(json.dumps(cast, indent=2), encoding="utf-8")
            return char_data
    cast.append(char_data)
    DNA_FILE.write_text(json.dumps(cast, indent=2), encoding="utf-8")
    return char_data


def get_character_dna(char_id: str) -> Optional[Dict[str, Any]]:
    for item in load_character_dna_library():
        if item["id"] == char_id:
            return item
    return None
