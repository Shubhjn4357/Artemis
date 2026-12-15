import { NextRequest, NextResponse } from "next/server";
import { listAllClips } from "@/lib/db/repositories/projects";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("project_id") || undefined;
    const raw = await listAllClips(projectId);

    if (raw.length > 0) {
      const formatted = raw.map((c) => ({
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
      return NextResponse.json({ clips: formatted, total: formatted.length });
    }

    // Fallback: discover rendered studio clips directly from backend
    try {
      const backendBase = await resolveBackendUrl(req);
      const pyRes = await fetch(`${backendBase}/api/clips`, {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (pyRes.ok) {
        const pyData = await pyRes.json();
        const rawClips = Array.isArray(pyData.clips) ? pyData.clips : [];
        if (projectId) {
          const tokens = projectId.split(/[^a-zA-Z0-9]/).filter((t: string) => t.length >= 4 && t !== "proj" && t !== "task");
          const filtered = rawClips.filter((c: any) => {
            const cid = String(c.id || "");
            const cpath = String(c.path || "");
            const cproj = String(c.project_id || c.task_id || "");
            return (
              cid === projectId ||
              cproj === projectId ||
              tokens.some((token: string) => cid.includes(token) || cpath.includes(token) || cproj.includes(token))
            );
          });
          return NextResponse.json({ clips: filtered, total: filtered.length });
        }
        return NextResponse.json({ clips: rawClips, total: rawClips.length });
      }
    } catch {
      // Backend unreachable; return empty array
    }

    return NextResponse.json({ clips: [], total: 0 });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to list clips", detail: err.message }, { status: 500 });
  }
}
