import { NextRequest, NextResponse } from "next/server";
import { listAllClips } from "@/lib/db/repositories/projects";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";

interface BackendClipRow {
  id?: string;
  clip_id?: string;
  filename?: string;
  path?: string;
  project_id?: string;
  task_id?: string;
  [key: string]: unknown;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("project_id") || undefined;
    const raw = await listAllClips(projectId);

    const dbClips = raw.map((c) => ({
      id: c.id,
      filename: c.filename,
      path: c.path,
      duration: c.duration,
      virality_score: c.viralityScore,
      hook_title: c.hookTitle,
      transcript: c.transcript,
      words: c.wordsJson ? JSON.parse(c.wordsJson) : [],
      viral_rationale: c.viralRationaleJson ? JSON.parse(c.viralRationaleJson) : undefined,
      thumbnail: c.thumbnailUrl,
      type: c.type || "standard",
    }));

    let backendClips: BackendClipRow[] = [];
    try {
      const backendBase = await resolveBackendUrl(req);
      const pyRes = await fetch(`${backendBase}/api/clips`, {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (pyRes.ok) {
        const pyData = (await pyRes.json()) as { clips?: BackendClipRow[] };
        const rawClips = Array.isArray(pyData.clips) ? pyData.clips : [];
        if (projectId) {
          const tokens = projectId
            .split(/[^a-zA-Z0-9]/)
            .filter((t) => t.length >= 4 && t !== "proj" && t !== "task");
          backendClips = rawClips.filter((c) => {
            const cid = String(c.id || "");
            const cpath = String(c.path || "");
            const cproj = String(c.project_id || c.task_id || "");
            return (
              cid === projectId ||
              cproj === projectId ||
              tokens.some((token) => cid.includes(token) || cpath.includes(token) || cproj.includes(token))
            );
          });
        } else {
          backendClips = rawClips;
        }
      }
    } catch {
      // Backend unreachable; continue with D1 rows only
    }

    const seen = new Set<string>();
    const merged = [...backendClips, ...dbClips].filter((clip) => {
      const key = String(clip.filename || clip.id || clip.path || "");
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return NextResponse.json({ clips: merged, total: merged.length });
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: "Failed to list clips", detail }, { status: 500 });
  }
}
