import { NextRequest, NextResponse } from "next/server";
import { resolveBackendUrl } from "@/lib/backend-url";
import { listAllClips } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const raw = await listAllClips(id);

    if (raw.length > 0) {
      const clips = raw.map((c, idx) => ({
        id: c.id,
        task_id: c.projectId,
        clip_order: idx + 1,
        filename: c.filename,
        path: c.path,
        duration: c.duration,
        text: c.transcript || "",
        video_url: `/api/media/${c.filename}`,
        virality_score: c.viralityScore,
        hook_title: c.hookTitle,
        transcript: c.transcript,
        words: c.wordsJson ? JSON.parse(c.wordsJson) : [],
        viral_rationale: c.viralRationaleJson ? JSON.parse(c.viralRationaleJson) : undefined,
        thumbnail: c.thumbnailUrl,
        type: c.type || "standard",
      }));
      return NextResponse.json({ clips, total: clips.length });
    }

    // Fallback: search clips specifically belonging to this task from FastAPI backend
    try {
      const backendUrl = await resolveBackendUrl(req);
      const taskClipsRes = await fetch(`${backendUrl}/api/tasks/${encodeURIComponent(id)}/clips`);
      if (taskClipsRes.ok) {
        const taskClipsData = await taskClipsRes.json();
        const clips = Array.isArray(taskClipsData.clips) ? taskClipsData.clips : [];
        if (clips.length > 0) {
          const formatted = clips.map((c: any, idx: number) => ({
            ...c,
            clip_order: c.clip_order || idx + 1,
            text: c.text || c.transcript || "",
            video_url: c.video_url || `/api/media/${c.filename || "clip.mp4"}`,
          }));
          return NextResponse.json({ clips: formatted, total: formatted.length });
        }
      }

      const pyRes = await fetch(`${backendUrl}/api/clips`);
      if (pyRes.ok) {
        const pyData = await pyRes.json();
        const allClips = Array.isArray(pyData.clips) ? pyData.clips : [];
        const tokens = id.split(/[^a-zA-Z0-9]/).filter((t: string) => t.length >= 4 && t !== "proj" && t !== "task");
        const matched = allClips.filter((c: any) => {
          const cid = String(c.id || "");
          const cpath = String(c.path || "");
          const cproj = String(c.project_id || c.task_id || "");
          return (
            cid === id ||
            cproj === id ||
            tokens.some((token: string) => cid.includes(token) || cpath.includes(token) || cproj.includes(token))
          );
        });

        // ONLY return matched clips - NEVER return allClips from other projects
        const targetClips = matched.map((c: any, idx: number) => ({
          ...c,
          clip_order: c.clip_order || idx + 1,
          text: c.text || c.transcript || "",
          video_url: c.video_url || `/api/media/${c.filename || "clip.mp4"}`,
        }));
        return NextResponse.json({ clips: targetClips, total: targetClips.length });
      }
    } catch {
      // Backend error fallback
    }

    return NextResponse.json({ clips: [], total: 0 });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to list task clips", detail: err.message }, { status: 500 });
  }
}
