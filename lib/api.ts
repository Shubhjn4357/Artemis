/**
 * Typed API Client for Local-First Python FastAPI Backend.
 * Connects directly to FastAPI on port 8000 to bypass proxy buffer limits for multi-GB video uploads.
 */

export function getApiBase(): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname || "127.0.0.1";
    return `http://${host}:8000/api`;
  }
  return "http://127.0.0.1:8000/api";
}

export function getMediaUrl(filename: string): string {
  if (!filename) return "";
  const clean = filename.split(/[\\/]/).pop() || filename;
  return `${getApiBase()}/media/${encodeURIComponent(clean)}`;
}

const apiFetch = (path: string, init?: RequestInit) => {
  const base = getApiBase();
  const url = path.startsWith("/") ? `${base}${path}` : `${base}/${path}`;
  return fetch(url, init);
};

export interface ProjectItem {
  id: string;
  title: string;
  source: string;
  source_path: string;
  video_type: string;
  aspect_ratio: string;
  status: "pending" | "processing" | "completed" | "error";
  duration: number;
  created_at: string;
  thumbnail: string | null;
  clips_count: number;
}

export interface ClipItem {
  id: string;
  filename: string;
  path: string;
  duration: number;
  virality_score: number;
  hook_title: string;
  transcript: string;
  words?: Array<{ word: string; start: number; end: number }>;
  viral_rationale?: {
    hook_score: number;
    energy_score: number;
    payoff_score: number;
    novelty_score: number;
    pacing_wpm: number;
    why_viral: string[];
  };
  thumbnail: string | null;
  type: string;
}

export interface SystemTelemetry {
  intel_qsv: boolean;
  directml: boolean;
  active_encoder: string;
  tier: "NORMAL" | "ELEVATED" | "CRITICAL";
  available_ram_mb: number;
  cpu_percent: number;
  throttled: boolean;
  recommended_concurrency: number;
}

/** Fetches real-time hardware acceleration and RAM telemetry */
export async function getTelemetry(): Promise<SystemTelemetry | null> {
  try {
    const res = await apiFetch("/status");
    if (!res.ok) return null;
    const data = await res.json();
    return data.hardware;
  } catch {
    return null;
  }
}

/** Retrieves list of all ingested video projects */
export async function listProjects(): Promise<ProjectItem[]> {
  try {
    const res = await apiFetch("/projects");
    if (!res.ok) return [];
    const data = await res.json();
    return data.projects || [];
  } catch {
    return [];
  }
}

/** Retrieves list of all generated video clips */
export async function listClips(): Promise<ClipItem[]> {
  try {
    const res = await apiFetch("/clips");
    if (!res.ok) return [];
    const data = await res.json();
    return data.clips || [];
  } catch {
    return [];
  }
}

/** Fetches rich metadata, word timestamps, and viral rationale for a single clip */
export async function getClipDetails(clipId: string): Promise<ClipItem | null> {
  try {
    const res = await apiFetch(`/clips/${encodeURIComponent(clipId)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Streams multipart video upload directly to FastAPI with fallback, supporting up to 3GB */
export async function uploadMedia(file: File): Promise<{ filename: string; path: string; project_id: string }> {
  const formData = new FormData();
  formData.append("file", file);
  try {
    const res = await apiFetch("/upload", { method: "POST", body: formData });
    if (!res.ok) {
      const errDetail = await res.text().catch(() => "");
      throw new Error(`Upload failed (${res.status}): ${errDetail || res.statusText}`);
    }
    return await res.json();
  } catch (err: any) {
    try {
      const fallbackRes = await fetch("/api/backend/upload", { method: "POST", body: formData });
      if (fallbackRes.ok) {
        return await fallbackRes.json();
      }
    } catch {
      // Ignore fallback failure and rethrow original error
    }
    if (err.message && err.message.includes("Upload failed")) {
      throw err;
    }
    throw new Error(`Cannot reach pipeline backend at ${getApiBase()}. Ensure 'npm run full:dev' is running.`);
  }
}

/** Deletes an existing project record */
export async function deleteProject(projectId: string): Promise<boolean> {
  try {
    const res = await apiFetch(`/projects/${encodeURIComponent(projectId)}`, { method: "DELETE" });
    return res.ok;
  } catch {
    return false;
  }
}

/** Dispatches background production pipeline */
export async function startPipeline(payload: {
  input_source: string;
  style?: string;
  reframe_mode?: string;
  gameplay_theme?: string;
  extract_shorts?: boolean;
}): Promise<{ status: string; project_id?: string }> {
  try {
    const res = await apiFetch("/pipeline/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Failed to start pipeline (${res.status}): ${errText}`);
    }
    return await res.json();
  } catch (err: any) {
    if (err.message && err.message.includes("Failed to start pipeline")) {
      throw err;
    }
    throw new Error(`Cannot connect to backend: ${err.message}`);
  }
}

/** Lists all available animated caption templates */
export async function getTemplates(): Promise<Record<string, any>> {
  try {
    const res = await apiFetch("/templates");
    if (!res.ok) return {};
    const data = await res.json();
    return data.templates || {};
  } catch {
    return {};
  }
}

/** Compiles multi-track timeline cuts and subtitle styling via Intel QSV */
export async function renderTimeline(payload: {
  clip_id: string;
  cuts?: Array<{ start: number; end: number }>;
  subtitle_style?: string;
  hook_title?: string;
  split_gameplay?: boolean;
  gameplay_theme?: string;
  av_sync_offset_ms?: number;
  motion_easing?: string;
}): Promise<{ output_filename: string; status: string }> {
  const res = await apiFetch("/timeline/render", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Timeline render failed");
  return await res.json();
}

export * from "./api-social";
export * from "./api-voice";
