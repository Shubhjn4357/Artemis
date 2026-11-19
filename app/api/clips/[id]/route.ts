import { NextRequest, NextResponse } from "next/server";
import { findClipById } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const clip = await findClipById(id);
    if (!clip) {
      return NextResponse.json({ error: "Clip not found" }, { status: 404 });
    }
    return NextResponse.json({
      id: clip.id,
      filename: clip.filename,
      path: clip.path,
      duration: clip.duration,
      virality_score: clip.viralityScore,
      hook_title: clip.hookTitle,
      transcript: clip.transcript,
      words: clip.wordsJson ? JSON.parse(clip.wordsJson) : [],
      viral_rationale: clip.viralRationaleJson ? JSON.parse(clip.viralRationaleJson) : undefined,
      thumbnail: clip.thumbnailUrl,
      type: clip.type || "standard",
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to fetch clip", detail: err.message }, { status: 500 });
  }
}
