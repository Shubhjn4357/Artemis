import type { VoiceOption } from "@/lib/video-studio-types";

function v(
  voice_id: string,
  name: string,
  language: string,
  accent: string,
  gender: "male" | "female" | "neutral",
  style: string,
  avatar_color: string,
  description: string,
): VoiceOption {
  const parts = name.trim().split(/\s+/);
  const initials = (parts[0]?.[0] ?? "A") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "I");
  return {
    voice_id,
    name,
    initials: initials.toUpperCase(),
    avatar_color,
    gender,
    language,
    accent,
    style,
    description,
    available: true,
  };
}

export const DEFAULT_VOICES: VoiceOption[] = [
  // English (14 voices)
  v("en-US-AndrewMultilingualNeural", "Andrew", "English", "US Neutral", "male", "documentary", "#2563EB", "Warm, articulate storytelling tone for explainers."),
  v("en-US-AvaMultilingualNeural", "Ava", "English", "US Warm", "female", "calm", "#DB2777", "Clear, calm female narrator for educational stories."),
  v("en-US-GuyNeural", "Guy", "English", "US Broadcast", "male", "energetic", "#0284C7", "Punchy creator-style hook delivery."),
  v("en-US-JennyNeural", "Jenny", "English", "US Crisp", "female", "educational", "#9333EA", "Upbeat presenter voice for fast explainers."),
  v("en-US-BrianMultilingualNeural", "Brian", "English", "US Deep", "male", "cinematic", "#1D4ED8", "Rich baritone for trailers and mystery stories."),
  v("en-US-EmmaMultilingualNeural", "Emma", "English", "US Natural", "female", "conversational", "#EC4899", "Warm conversational cadence for storytelling shorts."),
  v("en-US-ChristopherNeural", "Christopher", "English", "US Host", "male", "energetic", "#0369A1", "Clear, upbeat host voice for tech and creators."),
  v("en-US-AriaNeural", "Aria", "English", "US Dynamic", "female", "storytelling", "#C026D3", "Expressive modern voice for narrative reels."),
  v("en-GB-RyanNeural", "Ryan", "English", "British", "male", "cinematic", "#4F46E5", "Measured British documentary voice for history & science."),
  v("en-GB-SoniaNeural", "Sonia", "English", "British", "female", "editorial", "#7C3AED", "Refined British narrator for investigative essays."),
  v("en-AU-WilliamMultilingualNeural", "William", "English", "Australian", "male", "documentary", "#15803D", "Relaxed Australian narrator for nature & science."),
  v("en-AU-NatashaNeural", "Natasha", "English", "Australian", "female", "calm", "#BE123C", "Smooth, clear Australian voice for lifestyle & travel."),
  v("en-CA-LiamNeural", "Liam", "English", "Canadian", "male", "educational", "#0F766E", "Balanced, trustworthy voice for product & finance."),
  v("en-IN-PrabhatNeural", "Prabhat", "English", "Indian English", "male", "educational", "#059669", "Crisp Indian English voice for tech & explainers."),

  // Hinglish (12 voices)
  v("hi-IN-MadhurNeural", "Madhur", "Hinglish", "Hindi / Hinglish", "male", "conversational", "#EA580C", "Natural Hinglish pronunciation for reels & stories."),
  v("hi-IN-SwaraNeural", "Swara", "Hinglish", "Hindi / Hinglish", "female", "energetic", "#E11D48", "Expressive female narrator for dynamic Hinglish reels."),
  v("hi-IN-MadhurNeural::fast_reels", "Aarav Fast", "Hinglish", "Fast Hinglish", "male", "energetic", "#F97316", "Rapid punchy cadence built for 30s comedy explainers."),
  v("hi-IN-SwaraNeural::calm_doc", "Meera Calm", "Hinglish", "Documentary Hinglish", "female", "documentary", "#BE185D", "Steady documentary pacing for history & mystery reels."),
  v("hi-IN-MadhurNeural::deep_mystery", "Vikram Deep", "Hinglish", "Deep Baritone", "male", "cinematic", "#9A3412", "Deeper chest resonance for crime & suspense stories."),
  v("hi-IN-SwaraNeural::storyteller", "Ananya Warm", "Hinglish", "Storytelling", "female", "conversational", "#EC4899", "Warm conversational tone with expressive lift."),
  v("en-IN-PrabhatNeural::hinglish", "Prabhat Tech", "Hinglish", "Indian Bilingual", "male", "educational", "#059669", "Crisp Indian English-Hindi code-switching voice."),
  v("en-IN-NeerjaNeural", "Neerja", "Hinglish", "Indian Bilingual", "female", "conversational", "#0D9488", "Friendly Indian voice for smooth Hinglish tutorials."),
  v("en-IN-NeerjaExpressiveNeural", "Rhea Expressive", "Hinglish", "Expressive India", "female", "energetic", "#14B8A6", "Modern expressive delivery for creator breakdowns."),
  v("en-US-AndrewMultilingualNeural::hinglish", "Kabir Multi", "Hinglish", "Global Hinglish", "male", "documentary", "#2563EB", "Multilingual neural voice for smooth Hindi-English flow."),
  v("en-US-AvaMultilingualNeural::hinglish", "Tara Multi", "Hinglish", "Global Hinglish", "female", "calm", "#7C3AED", "Clear bilingual narrator for long-form explainers."),
  v("en-US-BrianMultilingualNeural::hinglish", "Rohan Multi", "Hinglish", "Deep Bilingual", "male", "cinematic", "#1E40AF", "Rich cinematic narration across English & Hindi terms."),

  // Hindi (10 voices)
  v("hi-IN-MadhurNeural::hindi_std", "Madhur Hindi", "Hindi", "Standard Hindi", "male", "documentary", "#D97706", "Clear Hindi documentary voice with natural pronunciation."),
  v("hi-IN-SwaraNeural::hindi_std", "Swara Hindi", "Hindi", "Standard Hindi", "female", "storytelling", "#E11D48", "Warm, natural female Hindi narrator."),
  v("hi-IN-MadhurNeural::hindi_deep", "Rudra Deep", "Hindi", "Epic History", "male", "cinematic", "#B45309", "Gravitas baritone for ancient civilizations & mysteries."),
  v("hi-IN-SwaraNeural::hindi_calm", "Kavya Calm", "Hindi", "Calm Documentary", "female", "calm", "#9D174D", "Measured, thoughtful Hindi narration."),
  v("hi-IN-MadhurNeural::hindi_fast", "Arjun Fast", "Hindi", "Short-Form", "male", "energetic", "#EA580C", "Crisp upbeat Hindi tempo for Reels & Shorts."),
  v("hi-IN-SwaraNeural::hindi_bright", "Diya Energetic", "Hindi", "Explainer", "female", "educational", "#F43F5E", "Bright, clear educational Hindi delivery."),
  v("en-US-AndrewMultilingualNeural::hindi", "Dev Multi", "Hindi", "Multilingual", "male", "documentary", "#2563EB", "Multilingual neural baritone speaking fluent Hindi."),
  v("en-US-AvaMultilingualNeural::hindi", "Neha Multi", "Hindi", "Multilingual", "female", "editorial", "#9333EA", "Crisp multilingual Hindi editorial presenter."),
  v("en-US-BrianMultilingualNeural::hindi", "Samar Deep", "Hindi", "Multilingual", "male", "cinematic", "#1E3A8A", "Deep cinematic Hindi voiceover for documentaries."),
  v("en-US-EmmaMultilingualNeural::hindi", "Isha Soft", "Hindi", "Multilingual", "female", "calm", "#DB2777", "Soft storytelling Hindi voice for folklore & essays."),

  // Spanish (12 voices)
  v("es-ES-AlvaroNeural", "Alvaro", "Spanish", "Spain", "male", "documentary", "#B45309", "Authoritative Castilian Spanish documentary narrator."),
  v("es-MX-DaliaNeural", "Dalia", "Spanish", "Mexican", "female", "conversational", "#C2410C", "Warm Mexican Spanish storyteller."),
  v("es-ES-ElviraNeural", "Elvira", "Spanish", "Spain", "female", "editorial", "#D97706", "Clear Castilian Spanish editorial voice."),
  v("es-ES-XimenaNeural", "Ximena", "Spanish", "Spain", "female", "energetic", "#E11D48", "Crisp modern Spanish narrator for shorts."),
  v("es-MX-JorgeNeural", "Jorge", "Spanish", "Mexican", "male", "energetic", "#EA580C", "Dynamic Mexican Spanish host for explainers."),
  v("es-AR-TomasNeural", "Tomas", "Spanish", "Argentina", "male", "storytelling", "#0284C7", "Expressive Rioplatense storyteller."),
  v("es-AR-ElenaNeural", "Elena", "Spanish", "Argentina", "female", "calm", "#0D9488", "Calm Argentinian narrator for long-form stories."),
  v("es-CO-GonzaloNeural", "Gonzalo", "Spanish", "Colombia", "male", "educational", "#15803D", "Neutral Colombian Spanish voice for tutorials."),
  v("es-CO-SalomeNeural", "Salome", "Spanish", "Colombia", "female", "conversational", "#16A34A", "Warm Colombian storyteller."),
  v("es-CL-LorenzoNeural", "Lorenzo", "Spanish", "Chile", "male", "cinematic", "#4F46E5", "Deep Chilean voice for history & documentaries."),
  v("es-CL-CatalinaNeural", "Catalina", "Spanish", "Chile", "female", "documentary", "#7C3AED", "Clear Chilean documentary presenter."),
  v("es-CR-JuanNeural", "Juan", "Spanish", "Costa Rica", "male", "conversational", "#0369A1", "Relaxed Latin American narrator."),

  // French (12 voices)
  v("fr-FR-YvesNeural", "Yves", "French", "France", "male", "cinematic", "#1E40AF", "Rich French documentary and cinema narrator."),
  v("fr-FR-YvetteNeural", "Yvette", "French", "France", "female", "editorial", "#9D174D", "Polished Parisian French editorial voice."),
  v("fr-CA-SylvieNeural", "Sylvie", "French", "Canada", "female", "conversational", "#7C3AED", "Warm French-Canadian storyteller."),
  v("fr-CA-AntoineNeural", "Antoine", "French", "Canada", "male", "documentary", "#2563EB", "Clear French-Canadian documentary voice."),
  v("fr-CA-JeanNeural", "Jean", "French", "Canada", "male", "educational", "#0284C7", "Articulate Canadian French presenter."),
  v("fr-CA-ThierryNeural", "Thierry", "French", "Canada", "male", "energetic", "#0369A1", "Dynamic Québecois short-form host."),
  v("fr-BE-CharlineNeural", "Charline", "French", "Belgium", "female", "calm", "#DB2777", "Smooth Belgian French calm voice."),
  v("fr-BE-GerardNeural", "Gerard", "French", "Belgium", "male", "documentary", "#4338CA", "Classic Belgian French narrator."),
  v("fr-CH-ArianeNeural", "Ariane", "French", "Switzerland", "female", "editorial", "#BE123C", "Crisp Swiss French voice for essays."),
  v("fr-CH-FabriceNeural", "Fabrice", "French", "Switzerland", "male", "cinematic", "#3730A3", "Measured Swiss French storytelling tone."),
  v("en-US-AndrewMultilingualNeural::fr", "Henri Multi", "French", "Multilingual FR", "male", "documentary", "#1D4ED8", "Multilingual neural French storyteller."),
  v("en-US-AvaMultilingualNeural::fr", "Camille Multi", "French", "Multilingual FR", "female", "calm", "#A21CAF", "Multilingual neural French calm narrator."),

  // German (10 voices)
  v("de-DE-ChristophNeural", "Christoph", "German", "Germany", "male", "educational", "#374151", "Crisp German voice for science & engineering."),
  v("de-DE-TanjaNeural", "Tanja", "German", "Germany", "female", "documentary", "#0F766E", "Clear German documentary presenter."),
  v("de-AT-JonasNeural", "Jonas", "German", "Austria", "male", "conversational", "#0369A1", "Warm Austrian German storyteller."),
  v("de-AT-IngridNeural", "Ingrid", "German", "Austria", "female", "calm", "#0D9488", "Calm Austrian German documentary narrator."),
  v("de-CH-JanNeural", "Jan", "German", "Switzerland", "male", "editorial", "#4B5563", "Steady Swiss German factual presenter."),
  v("de-CH-LeniNeural", "Leni", "German", "Switzerland", "female", "energetic", "#059669", "Clear Swiss German explainer voice."),
  v("en-US-AndrewMultilingualNeural::de", "Lukas Multi", "German", "Multilingual DE", "male", "documentary", "#1E40AF", "Deep multilingual German narration."),
  v("en-US-AvaMultilingualNeural::de", "Hannah Multi", "German", "Multilingual DE", "female", "calm", "#7C3AED", "Warm multilingual German voice."),
  v("en-US-BrianMultilingualNeural::de", "Maximilian Deep", "German", "Multilingual DE", "male", "cinematic", "#1F2937", "Rich baritone German history voice."),
  v("en-US-EmmaMultilingualNeural::de", "Sophie Multi", "German", "Multilingual DE", "female", "storytelling", "#BE185D", "Expressive multilingual German storyteller."),

  // Japanese (10 voices)
  v("ja-JP-KeitaNeural", "Keita", "Japanese", "Japan", "male", "energetic", "#B91C1C", "Dynamic Japanese anime & gaming narration."),
  v("ja-JP-NanamiNeural", "Nanami", "Japanese", "Japan", "female", "conversational", "#A21CAF", "Natural Japanese storyteller voice."),
  v("ja-JP-KeitaNeural::deep", "Kenji Deep", "Japanese", "Deep Documentary", "male", "cinematic", "#7F1D1D", "Deeper Japanese narrator for history & mystery."),
  v("ja-JP-NanamiNeural::calm", "Yuna Calm", "Japanese", "Calm Story", "female", "calm", "#86198F", "Soft, measured Japanese documentary pacing."),
  v("ja-JP-KeitaNeural::fast", "Haruto Fast", "Japanese", "Fast Shorts", "male", "energetic", "#DC2626", "Fast-paced anime recap & explainer cadence."),
  v("ja-JP-NanamiNeural::bright", "Aoi Bright", "Japanese", "Upbeat Explainer", "female", "educational", "#DB2777", "Bright, upbeat Japanese tutorial narrator."),
  v("en-US-AndrewMultilingualNeural::ja", "Ren Multi", "Japanese", "Multilingual JA", "male", "documentary", "#2563EB", "Multilingual neural Japanese documentary tone."),
  v("en-US-AvaMultilingualNeural::ja", "Mina Multi", "Japanese", "Multilingual JA", "female", "editorial", "#9333EA", "Polished multilingual Japanese presenter."),
  v("en-US-BrianMultilingualNeural::ja", "Takumi Multi", "Japanese", "Multilingual JA", "male", "cinematic", "#1E3A8A", "Deep multilingual Japanese trailer voice."),
  v("en-US-EmmaMultilingualNeural::ja", "Sakura Multi", "Japanese", "Multilingual JA", "female", "storytelling", "#E11D48", "Warm multilingual Japanese narrator."),
];

export function voiceMatchesLanguage(voice: VoiceOption, language?: string | null): boolean {
  const target = (language || "").trim().toLowerCase();
  if (!target || target === "all") return true;
  const vLang = voice.language.toLowerCase();
  if (target === "english") return vLang.startsWith("english");
  if (target === "hinglish") return vLang === "hinglish";
  if (target === "hindi") return vLang === "hindi";
  return vLang === target || vLang.includes(target);
}

export function pickBestVoiceForLanguage(
  voices: VoiceOption[],
  language: string,
  currentVoiceId?: string,
): VoiceOption | undefined {
  const matching = voices.filter((item) => voiceMatchesLanguage(item, language));
  const current = matching.find((item) => item.voice_id === currentVoiceId);
  return current ?? matching[0] ?? voices[0];
}

export function voiceSampleForLanguage(language: string, name: string): string {
  const low = language.toLowerCase();
  if (low === "hindi") return `नमस्ते, मैं ${name} हूँ। सुनिए आपकी कहानी इस आवाज़ में कैसी लगती है।`;
  if (low === "hinglish") return `Namaste creator, main ${name} hoon. Dekho yeh story kitni natural lagti hai.`;
  if (low === "spanish") return `Hola, soy ${name}. Así sonará tu próxima historia animada.`;
  if (low === "french") return `Bonjour, je suis ${name}. Voici comment sonnera votre prochaine vidéo.`;
  if (low === "german") return `Hallo, ich bin ${name}. So klingt deine nächste animierte Geschichte.`;
  if (low === "japanese") return `こんにちは、${name}です。次のストーリーはこの声でお届けします。`;
  return `Hi, I am ${name}. Here is how your next animated story will sound.`;
}
