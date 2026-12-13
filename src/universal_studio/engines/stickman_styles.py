"""Stickman Video Director 20-style palette & art-direction registry (A1-A10, B1-B10)."""

from __future__ import annotations

from typing import Dict

STICKMAN_STYLE_MAP: Dict[str, Dict[str, str]] = {
    "stickman_a1_classic_bw": {"code": "A1", "name": "Classic Black & White", "bg": "#0B0B0D", "fg": "#FAFAFA", "accent": "#FFFFFF", "mood": "High-contrast white ink on deep black"},
    "stickman_a2_modern_pop": {"code": "A2", "name": "Modern Pop", "bg": "#131722", "fg": "#F8FAFC", "accent": "#EF4444", "mood": "Red-beanie hero with crisp tech rim lighting"},
    "stickman_a3_prehistoric_cave": {"code": "A3", "name": "Prehistoric Cave", "bg": "#2B1E16", "fg": "#F3E5AB", "accent": "#D97706", "mood": "Warm ochre cave wall with torchlight shadows"},
    "stickman_a4_cozy_storytelling": {"code": "A4", "name": "Cozy Storytelling", "bg": "#FEF3C7", "fg": "#1F2937", "accent": "#F59E0B", "mood": "Warm sunlit pastel storytelling"},
    "stickman_a5_historical_cartoon": {"code": "A5", "name": "Historical Cartoon", "bg": "#1E1B18", "fg": "#F5F0E6", "accent": "#B91C1C", "mood": "Edo-era ink wash and crimson accents"},
    "stickman_a6_amber_noir": {"code": "A6", "name": "Amber Noir", "bg": "#14100E", "fg": "#FDE68A", "accent": "#F97316", "mood": "Orange-hoodie silhouette in amber city shadows"},
    "stickman_a7_rubber_hose": {"code": "A7", "name": "Rubber Hose Animation", "bg": "#EAE3D2", "fg": "#18181B", "accent": "#52525B", "mood": "1930s vintage cream paper & elastic ink"},
    "stickman_a8_studio_ghibli": {"code": "A8", "name": "Studio Ghibli", "bg": "#DCFCE7", "fg": "#1E3A2F", "accent": "#10B981", "mood": "Lush painted greens and gentle sky gradients"},
    "stickman_a9_voxel_sandbox": {"code": "A9", "name": "Voxel Sandbox", "bg": "#1E293B", "fg": "#E2E8F0", "accent": "#38BDF8", "mood": "Blocky 3D voxel geometry with cyan highlights"},
    "stickman_a10_paper_stop_motion": {"code": "A10", "name": "Paper Stop Motion", "bg": "#F5F5F4", "fg": "#292524", "accent": "#E11D48", "mood": "Layered tactile cut-paper shadows"},
    "stickman_b1_minimal_line": {"code": "B1", "name": "Minimal Line Art", "bg": "#FFFFFF", "fg": "#111827", "accent": "#3B82F6", "mood": "Clean white canvas with expressive blue accents"},
    "stickman_b2_colorful_hand_drawn": {"code": "B2", "name": "Colorful Hand-Drawn", "bg": "#EFF6FF", "fg": "#1E3A8A", "accent": "#6366F1", "mood": "Soft indigo hand-drawn illustration"},
    "stickman_b3_retro_tv": {"code": "B3", "name": "Retro TV", "bg": "#0F172A", "fg": "#E2E8F0", "accent": "#22D3EE", "mood": "3 AM CRT glow with rounded white characters"},
    "stickman_b4_survival_thriller": {"code": "B4", "name": "Survival Thriller", "bg": "#09090B", "fg": "#E4E4E7", "accent": "#DC2626", "mood": "Stark thriller silhouettes with red danger cues"},
    "stickman_b5_avatar_explainer": {"code": "B5", "name": "Avatar Explainer", "bg": "#F8FAFC", "fg": "#0F172A", "accent": "#8B5CF6", "mood": "Clean presenter stage with violet highlights"},
    "stickman_b6_meme_story": {"code": "B6", "name": "Meme Story Animation", "bg": "#FEF9C3", "fg": "#18181B", "accent": "#EAB308", "mood": "Snappy punchline frames & bold reactions"},
    "stickman_b7_pixel_theater": {"code": "B7", "name": "Pixel Theater", "bg": "#181825", "fg": "#CDD6F4", "accent": "#A6E3A1", "mood": "16-bit stage & crisp pixel sprites"},
    "stickman_b8_greek_mythology": {"code": "B8", "name": "Greek Mythology", "bg": "#451A03", "fg": "#FDE68A", "accent": "#F59E0B", "mood": "Terracotta amphora silhouettes & gold"},
    "stickman_b9_whiteboard": {"code": "B9", "name": "Whiteboard Animation", "bg": "#F9FAFB", "fg": "#111827", "accent": "#10B981", "mood": "Crisp marker strokes on dry-erase board"},
    "stickman_b10_slice_of_life": {"code": "B10", "name": "Slice of Life", "bg": "#FFF1F2", "fg": "#4C0519", "accent": "#FB7185", "mood": "Warm everyday pastel vignettes"},
}


def get_stickman_style(style_id: str | None) -> Dict[str, str]:
    """Return the Stickman style definition, defaulting to A1 Classic Black & White."""
    return STICKMAN_STYLE_MAP.get(str(style_id or ""), STICKMAN_STYLE_MAP["stickman_a1_classic_bw"])
