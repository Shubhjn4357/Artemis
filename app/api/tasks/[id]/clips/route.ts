import { NextRequest, NextResponse } from "next/server";
import { listAllClips } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const raw = await listAllClips(id);
    const clips = raw.map((c) => ({
      id: c.id,
      task_id: c.projectId,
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

    return NextResponse.json({ clips, total: clips.length });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to list task clips", detail: err.message }, { status: 500 });
  }
}
