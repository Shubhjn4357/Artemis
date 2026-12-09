"""Verified Neural Voice Catalog (10+ voices per language) and Edge-TTS parameter resolver."""

from __future__ import annotations

from typing import Any, Dict, List, Tuple


def _v(
    voice_id: str,
    name: str,
    language: str,
    accent: str,
    gender: str,
    style: str,
    color: str,
    desc: str,
    tts_voice: str = "",
    tts_rate: str = "+2%",
    tts_pitch: str = "+0Hz",
) -> Dict[str, Any]:
    parts = [p for p in name.split() if p]
    initials = (parts[0][0] + (parts[1][0] if len(parts) > 1 else parts[0][1])).upper() if parts else "AI"
    return {
        "voice_id": voice_id,
        "tts_voice": tts_voice or voice_id.split("::")[0],
        "tts_rate": tts_rate,
        "tts_pitch": tts_pitch,
        "name": name,
        "initials": initials,
        "avatar_color": color,
        "gender": gender,
        "language": language,
        "accent": accent,
        "style": style,
        "description": desc,
        "available": True,
        "provider": "edge-tts",
    }


VOICE_REGISTRY: List[Dict[str, Any]] = [
    # English (14 distinct verified Edge-TTS speakers)
    _v("en-US-AndrewMultilingualNeural", "Andrew", "English", "US Neutral", "male", "documentary", "#2563EB", "Warm, articulate storytelling tone for explainers."),
    _v("en-US-AvaMultilingualNeural", "Ava", "English", "US Warm", "female", "calm", "#DB2777", "Clear, calm female narrator for educational stories."),
    _v("en-US-GuyNeural", "Guy", "English", "US Broadcast", "male", "energetic", "#0284C7", "Punchy creator-style hook delivery.", tts_rate="+6%"),
    _v("en-US-JennyNeural", "Jenny", "English", "US Crisp", "female", "educational", "#9333EA", "Upbeat presenter voice for fast explainers."),
    _v("en-US-BrianMultilingualNeural", "Brian", "English", "US Deep", "male", "cinematic", "#1D4ED8", "Rich baritone for trailers and mystery stories.", tts_pitch="-4Hz"),
    _v("en-US-EmmaMultilingualNeural", "Emma", "English", "US Natural", "female", "conversational", "#EC4899", "Warm conversational cadence for storytelling shorts."),
    _v("en-US-ChristopherNeural", "Christopher", "English", "US Host", "male", "energetic", "#0369A1", "Clear, upbeat host voice for tech and creators."),
    _v("en-US-AriaNeural", "Aria", "English", "US Dynamic", "female", "storytelling", "#C026D3", "Expressive modern voice for narrative reels."),
    _v("en-GB-RyanNeural", "Ryan", "English", "British", "male", "cinematic", "#4F46E5", "Measured British documentary voice for history & science."),
    _v("en-GB-SoniaNeural", "Sonia", "English", "British", "female", "editorial", "#7C3AED", "Refined British narrator for investigative essays."),
    _v("en-AU-WilliamMultilingualNeural", "William", "English", "Australian", "male", "documentary", "#15803D", "Relaxed Australian narrator for nature & science."),
    _v("en-AU-NatashaNeural", "Natasha", "English", "Australian", "female", "calm", "#BE123C", "Smooth, clear Australian voice for lifestyle & travel."),
    _v("en-CA-LiamNeural", "Liam", "English", "Canadian", "male", "educational", "#0F766E", "Balanced, trustworthy voice for product & finance."),
    _v("en-IN-PrabhatNeural", "Prabhat", "English", "Indian English", "male", "educational", "#059669", "Crisp Indian English voice for tech & explainers."),

    # Hinglish (12 distinct profiles across Indian + Multilingual Edge-TTS neural speakers)
    _v("hi-IN-MadhurNeural", "Madhur", "Hinglish", "Hindi / Hinglish", "male", "conversational", "#EA580C", "Natural Hinglish pronunciation for reels & stories."),
    _v("hi-IN-SwaraNeural", "Swara", "Hinglish", "Hindi / Hinglish", "female", "energetic", "#E11D48", "Expressive female narrator for dynamic Hinglish reels."),
    _v("hi-IN-MadhurNeural::fast_reels", "Aarav Fast", "Hinglish", "Fast Hinglish", "male", "energetic", "#F97316", "Rapid punchy cadence built for 30s comedy explainers.", "hi-IN-MadhurNeural", "+14%", "+3Hz"),
    _v("hi-IN-SwaraNeural::calm_doc", "Meera Calm", "Hinglish", "Documentary Hinglish", "female", "documentary", "#BE185D", "Steady documentary pacing for history & mystery reels.", "hi-IN-SwaraNeural", "-2%", "-4Hz"),
    _v("hi-IN-MadhurNeural::deep_mystery", "Vikram Deep", "Hinglish", "Deep Baritone", "male", "cinematic", "#9A3412", "Deeper chest resonance for crime & suspense stories.", "hi-IN-MadhurNeural", "+0%", "-10Hz"),
    _v("hi-IN-SwaraNeural::storyteller", "Ananya Warm", "Hinglish", "Storytelling", "female", "conversational", "#EC4899", "Warm conversational tone with expressive lift.", "hi-IN-SwaraNeural", "+6%", "+4Hz"),
    _v("en-IN-PrabhatNeural::hinglish", "Prabhat Tech", "Hinglish", "Indian Bilingual", "male", "educational", "#059669", "Crisp Indian English-Hindi code-switching voice.", "en-IN-PrabhatNeural", "+4%", "+0Hz"),
    _v("en-IN-NeerjaNeural", "Neerja", "Hinglish", "Indian Bilingual", "female", "conversational", "#0D9488", "Friendly Indian voice for smooth Hinglish tutorials.", "en-IN-NeerjaNeural"),
    _v("en-IN-NeerjaExpressiveNeural", "Rhea Expressive", "Hinglish", "Expressive India", "female", "energetic", "#14B8A6", "Modern expressive delivery for creator breakdowns.", "en-IN-NeerjaExpressiveNeural"),
    _v("en-US-AndrewMultilingualNeural::hinglish", "Kabir Multi", "Hinglish", "Global Hinglish", "male", "documentary", "#2563EB", "Multilingual neural voice for smooth Hindi-English flow.", "en-US-AndrewMultilingualNeural", "+4%", "+0Hz"),
    _v("en-US-AvaMultilingualNeural::hinglish", "Tara Multi", "Hinglish", "Global Hinglish", "female", "calm", "#7C3AED", "Clear bilingual narrator for long-form explainers.", "en-US-AvaMultilingualNeural", "+2%", "+0Hz"),
    _v("en-US-BrianMultilingualNeural::hinglish", "Rohan Multi", "Hinglish", "Deep Bilingual", "male", "cinematic", "#1E40AF", "Rich cinematic narration across English & Hindi terms.", "en-US-BrianMultilingualNeural", "+0%", "-4Hz"),

    # Hindi (10 calibrated Devanagari / Shuddh Hindi neural profiles)
    _v("hi-IN-MadhurNeural::hindi_std", "Madhur Hindi", "Hindi", "Standard Hindi", "male", "documentary", "#D97706", "Clear Hindi documentary voice with natural pronunciation.", "hi-IN-MadhurNeural", "+2%", "+0Hz"),
    _v("hi-IN-SwaraNeural::hindi_std", "Swara Hindi", "Hindi", "Standard Hindi", "female", "storytelling", "#E11D48", "Warm, natural female Hindi narrator.", "hi-IN-SwaraNeural", "+2%", "+0Hz"),
    _v("hi-IN-MadhurNeural::hindi_deep", "Rudra Deep", "Hindi", "Epic History", "male", "cinematic", "#B45309", "Gravitas baritone for ancient civilizations & mysteries.", "hi-IN-MadhurNeural", "-3%", "-10Hz"),
    _v("hi-IN-SwaraNeural::hindi_calm", "Kavya Calm", "Hindi", "Calm Documentary", "female", "calm", "#9D174D", "Measured, thoughtful Hindi narration.", "hi-IN-SwaraNeural", "-4%", "-4Hz"),
    _v("hi-IN-MadhurNeural::hindi_fast", "Arjun Fast", "Hindi", "Short-Form", "male", "energetic", "#EA580C", "Crisp upbeat Hindi tempo for Reels & Shorts.", "hi-IN-MadhurNeural", "+12%", "+4Hz"),
    _v("hi-IN-SwaraNeural::hindi_bright", "Diya Energetic", "Hindi", "Explainer", "female", "educational", "#F43F5E", "Bright, clear educational Hindi delivery.", "hi-IN-SwaraNeural", "+8%", "+4Hz"),
    _v("en-US-AndrewMultilingualNeural::hindi", "Dev Multi", "Hindi", "Multilingual", "male", "documentary", "#2563EB", "Multilingual neural baritone speaking fluent Hindi.", "en-US-AndrewMultilingualNeural", "+0%", "-2Hz"),
    _v("en-US-AvaMultilingualNeural::hindi", "Neha Multi", "Hindi", "Multilingual", "female", "editorial", "#9333EA", "Crisp multilingual Hindi editorial presenter.", "en-US-AvaMultilingualNeural", "+0%", "+0Hz"),
    _v("en-US-BrianMultilingualNeural::hindi", "Samar Deep", "Hindi", "Multilingual", "male", "cinematic", "#1E3A8A", "Deep cinematic Hindi voiceover for documentaries.", "en-US-BrianMultilingualNeural", "-2%", "-4Hz"),
    _v("en-US-EmmaMultilingualNeural::hindi", "Isha Soft", "Hindi", "Multilingual", "female", "calm", "#DB2777", "Soft storytelling Hindi voice for folklore & essays.", "en-US-EmmaMultilingualNeural", "+0%", "+0Hz"),

    # Spanish (12 unique verified Microsoft Spanish speakers)
    _v("es-ES-AlvaroNeural", "Alvaro", "Spanish", "Spain", "male", "documentary", "#B45309", "Authoritative Castilian Spanish documentary narrator."),
    _v("es-MX-DaliaNeural", "Dalia", "Spanish", "Mexican", "female", "conversational", "#C2410C", "Warm Mexican Spanish storyteller."),
    _v("es-ES-ElviraNeural", "Elvira", "Spanish", "Spain", "female", "editorial", "#D97706", "Clear Castilian Spanish editorial voice."),
    _v("es-ES-XimenaNeural", "Ximena", "Spanish", "Spain", "female", "energetic", "#E11D48", "Crisp modern Spanish narrator for shorts."),
    _v("es-MX-JorgeNeural", "Jorge", "Spanish", "Mexican", "male", "energetic", "#EA580C", "Dynamic Mexican Spanish host for explainers."),
    _v("es-AR-TomasNeural", "Tomas", "Spanish", "Argentina", "male", "storytelling", "#0284C7", "Expressive Rioplatense storyteller."),
    _v("es-AR-ElenaNeural", "Elena", "Spanish", "Argentina", "female", "calm", "#0D9488", "Calm Argentinian narrator for long-form stories."),
    _v("es-CO-GonzaloNeural", "Gonzalo", "Spanish", "Colombia", "male", "educational", "#15803D", "Neutral Colombian Spanish voice for tutorials."),
    _v("es-CO-SalomeNeural", "Salome", "Spanish", "Colombia", "female", "conversational", "#16A34A", "Warm Colombian storyteller."),
    _v("es-CL-LorenzoNeural", "Lorenzo", "Spanish", "Chile", "male", "cinematic", "#4F46E5", "Deep Chilean voice for history & documentaries."),
    _v("es-CL-CatalinaNeural", "Catalina", "Spanish", "Chile", "female", "documentary", "#7C3AED", "Clear Chilean documentary presenter."),
    _v("es-CR-JuanNeural", "Juan", "Spanish", "Costa Rica", "male", "conversational", "#0369A1", "Relaxed Latin American narrator."),

    # French (10 verified French speakers + 2 Multilingual)
    _v("fr-FR-YvesNeural", "Yves", "French", "France", "male", "cinematic", "#1E40AF", "Rich French documentary and cinema narrator."),
    _v("fr-FR-YvetteNeural", "Yvette", "French", "France", "female", "editorial", "#9D174D", "Polished Parisian French editorial voice."),
    _v("fr-CA-SylvieNeural", "Sylvie", "French", "Canada", "female", "conversational", "#7C3AED", "Warm French-Canadian storyteller."),
    _v("fr-CA-AntoineNeural", "Antoine", "French", "Canada", "male", "documentary", "#2563EB", "Clear French-Canadian documentary voice."),
    _v("fr-CA-JeanNeural", "Jean", "French", "Canada", "male", "educational", "#0284C7", "Articulate Canadian French presenter."),
    _v("fr-CA-ThierryNeural", "Thierry", "French", "Canada", "male", "energetic", "#0369A1", "Dynamic Québécois short-form host."),
    _v("fr-BE-CharlineNeural", "Charline", "French", "Belgium", "female", "calm", "#DB2777", "Smooth Belgian French calm voice."),
    _v("fr-BE-GerardNeural", "Gerard", "French", "Belgium", "male", "documentary", "#4338CA", "Classic Belgian French narrator."),
    _v("fr-CH-ArianeNeural", "Ariane", "French", "Switzerland", "female", "editorial", "#BE123C", "Crisp Swiss French voice for essays."),
    _v("fr-CH-FabriceNeural", "Fabrice", "French", "Switzerland", "male", "cinematic", "#3730A3", "Measured Swiss French storytelling tone."),
    _v("en-US-AndrewMultilingualNeural::fr", "Henri Multi", "French", "Multilingual FR", "male", "documentary", "#1D4ED8", "Multilingual neural French storyteller.", "en-US-AndrewMultilingualNeural"),
    _v("en-US-AvaMultilingualNeural::fr", "Camille Multi", "French", "Multilingual FR", "female", "calm", "#A21CAF", "Multilingual neural French calm narrator.", "en-US-AvaMultilingualNeural"),

    # German (6 native de-* speakers + 4 Multilingual DE speakers = 10 voices)
    _v("de-DE-ChristophNeural", "Christoph", "German", "Germany", "male", "educational", "#374151", "Crisp German voice for science & engineering."),
    _v("de-DE-TanjaNeural", "Tanja", "German", "Germany", "female", "documentary", "#0F766E", "Clear German documentary presenter."),
    _v("de-AT-JonasNeural", "Jonas", "German", "Austria", "male", "conversational", "#0369A1", "Warm Austrian German storyteller."),
    _v("de-AT-IngridNeural", "Ingrid", "German", "Austria", "female", "calm", "#0D9488", "Calm Austrian German documentary narrator."),
    _v("de-CH-JanNeural", "Jan", "German", "Switzerland", "male", "editorial", "#4B5563", "Steady Swiss German factual presenter."),
    _v("de-CH-LeniNeural", "Leni", "German", "Switzerland", "female", "energetic", "#059669", "Clear Swiss German explainer voice."),
    _v("en-US-AndrewMultilingualNeural::de", "Lukas Multi", "German", "Multilingual DE", "male", "documentary", "#1E40AF", "Deep multilingual German narration.", "en-US-AndrewMultilingualNeural"),
    _v("en-US-AvaMultilingualNeural::de", "Hannah Multi", "German", "Multilingual DE", "female", "calm", "#7C3AED", "Warm multilingual German voice.", "en-US-AvaMultilingualNeural"),
    _v("en-US-BrianMultilingualNeural::de", "Maximilian Deep", "German", "Multilingual DE", "male", "cinematic", "#1F2937", "Rich baritone German history voice.", "en-US-BrianMultilingualNeural", "+0%", "-4Hz"),
    _v("en-US-EmmaMultilingualNeural::de", "Sophie Multi", "German", "Multilingual DE", "female", "storytelling", "#BE185D", "Expressive multilingual German storyteller.", "en-US-EmmaMultilingualNeural"),

    # Japanese (10 distinct profiles across verified Japanese & Multilingual speakers)
    _v("ja-JP-KeitaNeural", "Keita", "Japanese", "Japan", "male", "energetic", "#B91C1C", "Dynamic Japanese anime & gaming narration."),
    _v("ja-JP-NanamiNeural", "Nanami", "Japanese", "Japan", "female", "conversational", "#A21CAF", "Natural Japanese storyteller voice."),
    _v("ja-JP-KeitaNeural::deep", "Kenji Deep", "Japanese", "Deep Documentary", "male", "cinematic", "#7F1D1D", "Deeper Japanese narrator for history & mystery.", "ja-JP-KeitaNeural", "-3%", "-8Hz"),
    _v("ja-JP-NanamiNeural::calm", "Yuna Calm", "Japanese", "Calm Story", "female", "calm", "#86198F", "Soft, measured Japanese documentary pacing.", "ja-JP-NanamiNeural", "-4%", "-4Hz"),
    _v("ja-JP-KeitaNeural::fast", "Haruto Fast", "Japanese", "Fast Shorts", "male", "energetic", "#DC2626", "Fast-paced anime recap & explainer cadence.", "ja-JP-KeitaNeural", "+12%", "+4Hz"),
    _v("ja-JP-NanamiNeural::bright", "Aoi Bright", "Japanese", "Upbeat Explainer", "female", "educational", "#DB2777", "Bright, upbeat Japanese tutorial narrator.", "ja-JP-NanamiNeural", "+8%", "+4Hz"),
    _v("en-US-AndrewMultilingualNeural::ja", "Ren Multi", "Japanese", "Multilingual JA", "male", "documentary", "#2563EB", "Multilingual neural Japanese documentary tone.", "en-US-AndrewMultilingualNeural"),
    _v("en-US-AvaMultilingualNeural::ja", "Mina Multi", "Japanese", "Multilingual JA", "female", "editorial", "#9333EA", "Polished multilingual Japanese presenter.", "en-US-AvaMultilingualNeural"),
    _v("en-US-BrianMultilingualNeural::ja", "Takumi Multi", "Japanese", "Multilingual JA", "male", "cinematic", "#1E3A8A", "Deep multilingual Japanese trailer voice.", "en-US-BrianMultilingualNeural"),
    _v("en-US-EmmaMultilingualNeural::ja", "Sakura Multi", "Japanese", "Multilingual JA", "female", "storytelling", "#E11D48", "Warm multilingual Japanese narrator.", "en-US-EmmaMultilingualNeural"),
]

_LEGACY_ALIASES: Dict[str, str] = {
    "fr-FR-HenriNeural": "fr-FR-YvesNeural",
    "fr-FR-DeniseNeural": "fr-FR-YvetteNeural",
    "de-DE-ConradNeural": "de-DE-ChristophNeural",
    "de-DE-KatjaNeural": "de-DE-TanjaNeural",
}

_VOICE_LOOKUP: Dict[str, Dict[str, Any]] = {v["voice_id"]: v for v in VOICE_REGISTRY}


def resolve_tts_voice(voice_id: str) -> Tuple[str, str, str]:
    """Maps any registered voice_id (or legacy alias) to a live Edge-TTS (speaker, rate, pitch)."""
    clean = _LEGACY_ALIASES.get((voice_id or "").strip(), (voice_id or "").strip())
    entry = _VOICE_LOOKUP.get(clean)
    if entry:
        return str(entry["tts_voice"]), str(entry["tts_rate"]), str(entry["tts_pitch"])
    base = clean.split("::")[0] if clean else "en-US-AndrewMultilingualNeural"
    return base, "+2%", "+0Hz"
