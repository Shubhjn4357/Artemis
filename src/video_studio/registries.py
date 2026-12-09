"""Expanded Voice Registry (80 verified neural voices, 10+ per language) and 32 Caption Style Presets."""

from __future__ import annotations

from typing import Any, Dict, List

from src.video_studio.voice_catalog_data import VOICE_REGISTRY, resolve_tts_voice  # noqa: F401


def _make_caption(cid: str, name: str, cat: str, primary: str, highlight: str, bg: str, uppercase: bool = False) -> Dict[str, Any]:
    return {
        "id": cid,
        "name": name,
        "category": cat,
        "primary_color": primary,
        "highlight_color": highlight,
        "bg_color": bg,
        "uppercase": uppercase,
    }


CAPTION_STYLES: List[Dict[str, Any]] = [
    _make_caption("kinetic_yellow_pop", "Kinetic Yellow Pop", "Viral Shorts", "#FFFFFF", "#FACC15", "rgba(0,0,0,0.55)", True),
    _make_caption("hormozi_bold", "Hormozi Bold", "Viral Shorts", "#FFFFFF", "#22C55E", "rgba(0,0,0,0.75)", True),
    _make_caption("cyber_cyan", "Cyber Cyan Glow", "Tech", "#E2E8F0", "#38BDF8", "rgba(15,23,42,0.75)", False),
    _make_caption("cinema_serif", "Cinema Minimal", "Documentary", "#F8FAFC", "#FDE047", "rgba(0,0,0,0.4)", False),
    _make_caption("crimson_impact", "Crimson Impact", "Mystery", "#FFFFFF", "#EF4444", "rgba(0,0,0,0.75)", True),
    _make_caption("emerald_clean", "Emerald Clean", "Education", "#ECFDF5", "#34D399", "rgba(6,78,59,0.7)", False),
    _make_caption("sunset_amber", "Sunset Amber", "Storytelling", "#FFFBEB", "#F59E0B", "rgba(24,24,27,0.7)", False),
    _make_caption("neon_magenta", "Neon Magenta", "Gaming", "#FDF4FF", "#E879F9", "rgba(30,27,75,0.78)", True),
    _make_caption("mono_terminal", "Mono Terminal", "Coding", "#A7F3D0", "#10B981", "rgba(9,9,11,0.85)", False),
    _make_caption("ivory_editorial", "Ivory Editorial", "Documentary", "#FEFCE8", "#FACC15", "rgba(15,23,42,0.65)", False),
    _make_caption("cobalt_flash", "Cobalt Flash", "News", "#FFFFFF", "#60A5FA", "rgba(30,58,138,0.8)", True),
    _make_caption("paper_ink", "Paper & Ink", "Minimal", "#18181B", "#DC2626", "rgba(255,255,255,0.92)", False),
    _make_caption("gold_luxury", "Gold Luxury", "Finance", "#FEF3C7", "#FBBF24", "rgba(17,24,39,0.8)", True),
    _make_caption("coral_bounce", "Coral Bounce", "Lifestyle", "#FFFFFF", "#FB7185", "rgba(15,23,42,0.65)", False),
    _make_caption("ice_frost", "Ice Frost Pill", "Science", "#F0F9FF", "#7DD3FC", "rgba(12,74,110,0.72)", False),
    _make_caption("lime_punch", "Lime Punch", "Sports", "#FFFFFF", "#A3E635", "rgba(0,0,0,0.8)", True),
    _make_caption("violet_dream", "Violet Dream", "Podcast", "#F5F3FF", "#C084FC", "rgba(46,16,101,0.75)", False),
    _make_caption("ruby_alert", "Ruby Alert", "Breaking", "#FFFFFF", "#F87171", "rgba(127,29,29,0.85)", True),
    _make_caption("mint_fresh", "Mint Fresh", "Health", "#F0FDF4", "#4ADE80", "rgba(20,83,45,0.72)", False),
    _make_caption("slate_clean", "Slate Clean", "Minimal", "#F1F5F9", "#CBD5E1", "rgba(15,23,42,0.78)", False),
    _make_caption("electric_blue", "Electric Blue", "Tech", "#FFFFFF", "#3B82F6", "rgba(0,0,0,0.72)", True),
    _make_caption("peach_warm", "Peach Warm", "Storytelling", "#FFF7ED", "#FB923C", "rgba(67,20,7,0.72)", False),
    _make_caption("obsidian_white", "Obsidian Pure", "Minimal", "#FFFFFF", "#FFFFFF", "rgba(0,0,0,0.85)", False),
    _make_caption("teal_wave", "Teal Wave", "Science", "#F0FDFA", "#2DD4BF", "rgba(19,78,74,0.75)", False),
    _make_caption("solar_flare", "Solar Flare", "Viral Shorts", "#FEF08A", "#F97316", "rgba(0,0,0,0.75)", True),
    _make_caption("rose_quartz", "Rose Quartz", "Lifestyle", "#FFF1F2", "#FDA4AF", "rgba(76,5,25,0.7)", False),
    _make_caption("indigo_night", "Indigo Night", "Mystery", "#E0E7FF", "#818CF8", "rgba(30,27,75,0.82)", False),
    _make_caption("chrome_steel", "Chrome Steel", "Auto", "#F8FAFC", "#94A3B8", "rgba(24,24,27,0.82)", True),
    _make_caption("canary_box", "Canary Box", "Viral Shorts", "#18181B", "#FFFFFF", "rgba(250,204,21,0.94)", True),
    _make_caption("forest_moss", "Forest Moss", "Nature", "#ECFCCB", "#BEF264", "rgba(26,46,5,0.78)", False),
    _make_caption("sky_whisper", "Sky Whisper", "Calm", "#F0F9FF", "#38BDF8", "rgba(7,89,133,0.68)", False),
    _make_caption("studio_pro", "Studio Pro", "Documentary", "#FAFAFA", "#FBBF24", "rgba(9,9,11,0.72)", False),
]
