import { NextRequest, NextResponse } from "next/server";
import { listAllClips } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

const BACKEND_BASE = process.env.BACKEND_API_URL || "http://127.0.0.1:8000";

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
      const pyRes = await fetch(`${BACKEND_BASE}/api/clips`);
      if (pyRes.ok) {
        const pyData = await pyRes.json();
        return NextResponse.json(pyData);
      }
    } catch {
      // Backend unreachable; return empty array
    }

    return NextResponse.json({ clips: [], total: 0 });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to list clips", detail: err.message }, { status: 500 });
  }
}
