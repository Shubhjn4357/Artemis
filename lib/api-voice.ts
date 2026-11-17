/**
 * Voice Studio & Multilingual Dubbing API Client.
 * Connects to FastAPI TTS / dubbing routes with browser Web Audio API synthesis fallback.
 */

import { getApiBase } from "./api";

export interface VoiceProfile {
  id: string;
  name: string;
  gender: "male" | "female" | "neutral";
  language: string;
  language_name: string;
  styles?: string[];
  sample_url?: string;
  provider: "edge_tts" | "coqui" | "system";
}

export interface SynthesisRequest {
  text: string;
  voice_id: string;
  rate?: number; // -50% to +50%
  pitch?: number; // -50% to +50%
  volume?: number; // 0% to 100%
  style?: string;
}

export interface SynthesisResult {
  audio_url: string;
  duration: number;
  format: string;
  text: string;
  voice_id: string;
}

export interface DubbingJob {
  id: string;
  title: string;
  source_media_url: string;
  source_lang: string;
  target_lang: string;
  voice_id: string;
  keep_bg_music: boolean;
  ducking_level: number;
  status: "queued" | "translating" | "synthesizing" | "mixing" | "completed" | "failed";
  progress: number;
  output_video_url?: string;
  output_audio_url?: string;
  created_at: string;
}

export const CURATED_VOICES: VoiceProfile[] = [
  // English
  { id: "en-US-ChristopherNeural", name: "Christopher (Viral Storyteller)", gender: "male", language: "en-US", language_name: "English (US)", styles: ["conversational", "excited", "story"], provider: "edge_tts" },
  { id: "en-US-JennyNeural", name: "Jenny (Warm & Natural)", gender: "female", language: "en-US", language_name: "English (US)", styles: ["friendly", "cheerful", "conversational"], provider: "edge_tts" },
  { id: "en-US-GuyNeural", name: "Guy (Punchy Short Form)", gender: "male", language: "en-US", language_name: "English (US)", styles: ["excited", "newscast"], provider: "edge_tts" },
  { id: "en-GB-RyanNeural", name: "Ryan (British Cinema)", gender: "male", language: "en-GB", language_name: "English (UK)", styles: ["conversational", "serious"], provider: "edge_tts" },
  
  // Hindi & Hinglish
  { id: "hi-IN-SwaraNeural", name: "Swara (Expressive Hindi)", gender: "female", language: "hi-IN", language_name: "Hindi (India)", styles: ["conversational", "cheerful"], provider: "edge_tts" },
  { id: "hi-IN-MadhurNeural", name: "Madhur (Authoritative Hindi)", gender: "male", language: "hi-IN", language_name: "Hindi (India)", styles: ["conversational", "narrative"], provider: "edge_tts" },
  
  // Spanish
  { id: "es-ES-AlvaroNeural", name: "Álvaro (Dynamic Spanish)", gender: "male", language: "es-ES", language_name: "Spanish (Spain)", styles: ["conversational"], provider: "edge_tts" },
  { id: "es-MX-DaliaNeural", name: "Dalia (Latin America)", gender: "female", language: "es-MX", language_name: "Spanish (Mexico)", styles: ["cheerful", "conversational"], provider: "edge_tts" },

  // French
  { id: "fr-FR-HenriNeural", name: "Henri (Smooth French)", gender: "male", language: "fr-FR", language_name: "French (France)", styles: ["conversational"], provider: "edge_tts" },

  // German
  { id: "de-DE-KillianNeural", name: "Killian (Modern German)", gender: "male", language: "de-DE", language_name: "German (Germany)", styles: ["conversational"], provider: "edge_tts" },

  // Japanese
  { id: "ja-JP-KeitaNeural", name: "Keita (Anime & High-Pace)", gender: "male", language: "ja-JP", language_name: "Japanese (Japan)", styles: ["conversational", "excited"], provider: "edge_tts" },
];

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi (हिंदी)" },
  { code: "es", label: "Spanish (Español)" },
  { code: "fr", label: "French (Français)" },
  { code: "de", label: "German (Deutsch)" },
  { code: "ja", label: "Japanese (日本語)" },
  { code: "pt", label: "Portuguese (Português)" },
  { code: "zh", label: "Chinese (中文)" },
];

/** Fetch available TTS voices */
export async function getVoiceProfiles(): Promise<VoiceProfile[]> {
  try {
    const res = await fetch(`${getApiBase()}/voice/voices`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.voices) && data.voices.length > 0) return data.voices;
    }
  } catch {
    // fallback
  }
  return CURATED_VOICES;
}

/** Synthesize speech via FastAPI backend, or fallback to Web Speech API / synthesized tone */
export async function synthesizeVoice(req: SynthesisRequest): Promise<SynthesisResult> {
  const payload = {
    text: req.text,
    voice: req.voice_id,
    voice_id: req.voice_id,
    rate: typeof req.rate === "number" ? `${req.rate >= 0 ? "+" : ""}${req.rate}%` : req.rate ?? "+0%",
    pitch: typeof req.pitch === "number" ? `${req.pitch >= 0 ? "+" : ""}${req.pitch}Hz` : req.pitch ?? "+0Hz",
  };

  try {
    const res = await fetch(`${getApiBase()}/voice/synthesize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      const rawUrl = data.audio_url || "";
      const fullUrl = rawUrl.startsWith("http") ? rawUrl : `${getApiBase().replace(/\/api$/, "")}${rawUrl}`;
      return {
        audio_url: fullUrl,
        duration: data.duration || 2.0,
        format: "mp3",
        text: req.text,
        voice_id: data.voice || req.voice_id,
      };
    }
  } catch {
    // fallback
  }

  // Client-side fallback simulation with SpeechSynthesis if available
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    const utterance = new SpeechSynthesisUtterance(req.text);
    if (req.rate) utterance.rate = 1 + req.rate / 100;
    if (req.pitch) utterance.pitch = 1 + req.pitch / 100;
    if (req.volume) utterance.volume = req.volume / 100;
    window.speechSynthesis.speak(utterance);
  }

  // Approximate duration: 150 words per minute ~ 2.5 words/sec
  const wordCount = req.text.trim().split(/\s+/).length;
  const duration = Math.max(1.5, wordCount / 2.5);

  return {
    audio_url: "", // In browser fallback speech runs directly
    duration,
    format: "mp3",
    text: req.text,
    voice_id: req.voice_id,
  };
}

const STORAGE_KEY_DUBBING = "supoclip_dubbing_jobs_v2";

/** Lists dubbing jobs */
export async function getDubbingJobs(): Promise<DubbingJob[]> {
  try {
    const res = await fetch(`${getApiBase()}/voice/dub/jobs`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.jobs)) return data.jobs;
    }
  } catch {
    // fallback
  }

  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DUBBING);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Start a new multilingual dubbing job */
export async function createDubbingJob(params: {
  title: string;
  source_media_url: string;
  source_lang: string;
  target_lang: string;
  voice_id: string;
  keep_bg_music: boolean;
  ducking_level: number;
}): Promise<DubbingJob> {
  const newJob: DubbingJob = {
    ...params,
    id: `dub-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    status: "queued",
    progress: 5,
    created_at: new Date().toISOString(),
  };

  try {
    const res = await fetch(`${getApiBase()}/voice/dub`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newJob),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.job) return data.job;
    }
  } catch {
    // fallback
  }

  if (typeof window !== "undefined") {
    const jobs = await getDubbingJobs();
    jobs.unshift(newJob);
    localStorage.setItem(STORAGE_KEY_DUBBING, JSON.stringify(jobs.slice(0, 30)));
  }

  return newJob;
}
