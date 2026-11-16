/**
 * Typed API Client for Local-First Python FastAPI Backend.
 * Communicates with http://127.0.0.1:8000 via Next.js backend proxy (/api/backend).
 */

const API_BASE = "/api/backend";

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
    const res = await fetch(`${API_BASE}/status`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.hardware;
  } catch {
    return null;
  }
}

/** Lists all ingested video projects */
export async function listProjects(): Promise<ProjectItem[]> {
  try {
    const res = await fetch(`${API_BASE}/projects`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.projects || [];
  } catch {
    return [];
  }
}

/** Lists all extracted video clips and deliverables */
export async function listClips(): Promise<ClipItem[]> {
  try {
    const res = await fetch(`${API_BASE}/clips`);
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
    const res = await fetch(`${API_BASE}/clips/${encodeURIComponent(clipId)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Streams multipart video upload to workspace */
export async function uploadMedia(file: File): Promise<{ filename: string; path: string; project_id: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/upload`, { method: "POST", body: formData });
  if (!res.ok) throw new Error("Upload failed");
  return await res.json();
}

/** Dispatches background production pipeline */
export async function startPipeline(payload: {
  input_source: string;
  style?: string;
  reframe_mode?: string;
  gameplay_theme?: string;
  extract_shorts?: boolean;
}): Promise<{ status: string; project_id?: string }> {
  const res = await fetch(`${API_BASE}/pipeline/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to start pipeline");
  return await res.json();
}

/** Lists all available animated caption templates */
export async function getTemplates(): Promise<Record<string, any>> {
  try {
    const res = await fetch(`${API_BASE}/templates`);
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
}): Promise<{ output_filename: string; status: string }> {
  const res = await fetch(`${API_BASE}/timeline/render`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Timeline render failed");
  return await res.json();
}
