/**
 * Client for the headless Forma 3D B-rep modeling backend (/api/forma/*).
 */

export interface FormaEvalRequest {
  script: string;
  unit?: "m" | "cm" | "mm" | "um" | "in" | "ft";
  strict?: boolean;
  scene?: boolean;
  out_format?: "glb" | "stl" | "obj" | "3mf" | "step";
  render_png?: boolean;
  draw_svg?: boolean;
}

export interface FormaEvalResponse {
  job_id: string;
  stdout: string;
  model_path: string | null;
  model_format: string;
  model_bytes?: number;
  model_base64?: string;
  preview_png_path?: string;
  preview_png_base64?: string;
  blueprint_svg_path?: string;
  blueprint_svg?: string;
}

import { getClientBackendUrl } from "@/lib/backend-url-client";

const getApiBase = () =>
  getClientBackendUrl() || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export async function getFormaSpec(): Promise<string> {
  const res = await fetch(`${getApiBase()}/api/forma/spec`);
  if (!res.ok) {
    throw new Error(`Failed to fetch Forma spec (${res.status})`);
  }
  const data = (await res.json()) as { spec: string };
  return data.spec;
}

export async function evalFormaScript(payload: FormaEvalRequest): Promise<FormaEvalResponse> {
  const res = await fetch(`${getApiBase()}/api/forma/eval`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `Forma eval failed (${res.status})`);
  }
  return (await res.json()) as FormaEvalResponse;
}

export async function lintFormaScript(script: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${getApiBase()}/api/forma/lint`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ script }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `Forma lint failed (${res.status})`);
  }
  return (await res.json()) as Record<string, unknown>;
}
