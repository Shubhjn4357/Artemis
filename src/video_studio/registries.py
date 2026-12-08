"""Expanded Voice Registry (24 verified neural voices) and 32 Caption Style Presets."""

from __future__ import annotations

from typing import Any, Dict, List


VOICE_REGISTRY: List[Dict[str, Any]] = [
    {"voice_id": "en-US-AndrewMultilingualNeural", "name": "Andrew", "initials": "AN", "avatar_color": "#2563EB", "gender": "male", "language": "English", "accent": "US Neutral", "style": "documentary", "description": "Warm, articulate storytelling tone for explainers.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-US-AvaMultilingualNeural", "name": "Ava", "initials": "AV", "avatar_color": "#DB2777", "gender": "female", "language": "English", "accent": "US Warm", "style": "calm", "description": "Clear, calm female narrator for educational stories.", "available": True, "provider": "edge-tts"},
    {"voice_id": "hi-IN-MadhurNeural", "name": "Madhur", "initials": "MD", "avatar_color": "#EA580C", "gender": "male", "language": "Hinglish", "accent": "Hindi / Hinglish", "style": "conversational", "description": "Natural Hindi & Hinglish pronunciation for reels.", "available": True, "provider": "edge-tts"},
    {"voice_id": "hi-IN-SwaraNeural", "name": "Swara", "initials": "SW", "avatar_color": "#E11D48", "gender": "female", "language": "Hinglish", "accent": "Hindi / Hinglish", "style": "energetic", "description": "Expressive female narrator for dynamic Hinglish stories.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-IN-PrabhatNeural", "name": "Prabhat", "initials": "PR", "avatar_color": "#059669", "gender": "male", "language": "English (India)", "accent": "Indian English", "style": "educational", "description": "Crisp Indian English voice for tech & finance.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-IN-NeerjaNeural", "name": "Neerja", "initials": "NJ", "avatar_color": "#0D9488", "gender": "female", "language": "English (India)", "accent": "Indian English", "style": "conversational", "description": "Friendly Indian English narrator for tutorials.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-GB-RyanNeural", "name": "Ryan", "initials": "RY", "avatar_color": "#4F46E5", "gender": "male", "language": "English", "accent": "British", "style": "cinematic", "description": "Deep, measured documentary voice for history & science.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-GB-SoniaNeural", "name": "Sonia", "initials": "SO", "avatar_color": "#7C3AED", "gender": "female", "language": "English", "accent": "British", "style": "editorial", "description": "Refined British narrator for investigative essays.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-US-GuyNeural", "name": "Guy", "initials": "GY", "avatar_color": "#0284C7", "gender": "male", "language": "English", "accent": "US Broadcast", "style": "energetic", "description": "Punchy creator-style hook delivery.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-US-JennyNeural", "name": "Jenny", "initials": "JN", "avatar_color": "#9333EA", "gender": "female", "language": "English", "accent": "US Crisp", "style": "educational", "description": "Upbeat presenter voice for fast explainers.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-US-BrianNeural", "name": "Brian", "initials": "BR", "avatar_color": "#1D4ED8", "gender": "male", "language": "English", "accent": "US Deep", "style": "cinematic", "description": "Rich baritone for trailers and mystery stories.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-US-EmmaNeural", "name": "Emma", "initials": "EM", "avatar_color": "#EC4899", "gender": "female", "language": "English", "accent": "US Natural", "style": "conversational", "description": "Warm conversational cadence for storytelling shorts.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-AU-WilliamNeural", "name": "William", "initials": "WL", "avatar_color": "#15803D", "gender": "male", "language": "English", "accent": "Australian", "style": "documentary", "description": "Relaxed Australian narrator for nature & science.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-AU-NatashaNeural", "name": "Natasha", "initials": "NT", "avatar_color": "#BE123C", "gender": "female", "language": "English", "accent": "Australian", "style": "calm", "description": "Smooth, clear Australian voice for wellness & lifestyle.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-CA-LiamNeural", "name": "Liam", "initials": "LM", "avatar_color": "#0369A1", "gender": "male", "language": "English", "accent": "Canadian", "style": "educational", "description": "Balanced, trustworthy voice for product & tech.", "available": True, "provider": "edge-tts"},
    {"voice_id": "en-CA-ClaraNeural", "name": "Clara", "initials": "CL", "avatar_color": "#6D28D9", "gender": "female", "language": "English", "accent": "Canadian", "style": "calm", "description": "Clear editorial voice for mini-documentaries.", "available": True, "provider": "edge-tts"},
    {"voice_id": "es-ES-AlvaroNeural", "name": "Alvaro", "initials": "AL", "avatar_color": "#B45309", "gender": "male", "language": "Spanish", "accent": "Spain", "style": "documentary", "description": "Authoritative Spanish documentary narrator.", "available": True, "provider": "edge-tts"},
    {"voice_id": "es-MX-DaliaNeural", "name": "Dalia", "initials": "DL", "avatar_color": "#C2410C", "gender": "female", "language": "Spanish", "accent": "Mexican", "style": "conversational", "description": "Warm Latin American Spanish storyteller.", "available": True, "provider": "edge-tts"},
    {"voice_id": "fr-FR-HenriNeural", "name": "Henri", "initials": "HN", "avatar_color": "#1E40AF", "gender": "male", "language": "French", "accent": "France", "style": "cinematic", "description": "Classic French narrative tone.", "available": True, "provider": "edge-tts"},
    {"voice_id": "fr-FR-DeniseNeural", "name": "Denise", "initials": "DN", "avatar_color": "#9D174D", "gender": "female", "language": "French", "accent": "France", "style": "calm", "description": "Polished French editorial narrator.", "available": True, "provider": "edge-tts"},
    {"voice_id": "de-DE-ConradNeural", "name": "Conrad", "initials": "CN", "avatar_color": "#374151", "gender": "male", "language": "German", "accent": "Germany", "style": "educational", "description": "Crisp German voice for engineering & science.", "available": True, "provider": "edge-tts"},
    {"voice_id": "de-DE-KatjaNeural", "name": "Katja", "initials": "KJ", "avatar_color": "#0F766E", "gender": "female", "language": "German", "accent": "Germany", "style": "documentary", "description": "Clear German documentary presenter.", "available": True, "provider": "edge-tts"},
    {"voice_id": "ja-JP-KeitaNeural", "name": "Keita", "initials": "KT", "avatar_color": "#B91C1C", "gender": "male", "language": "Japanese", "accent": "Japan", "style": "energetic", "description": "Dynamic Japanese anime & gaming narration.", "available": True, "provider": "edge-tts"},
    {"voice_id": "ja-JP-NanamiNeural", "name": "Nanami", "initials": "NN", "avatar_color": "#A21CAF", "gender": "female", "language": "Japanese", "accent": "Japan", "style": "conversational", "description": "Natural Japanese storyteller voice.", "available": True, "provider": "edge-tts"},
]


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
