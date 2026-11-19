import { NextRequest, NextResponse } from "next/server";
import { updateJobProgress, finishJob } from "@/lib/db/repositories/queue";
import { updateProjectRecord, insertClip } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    const { job_id, project_id, progress, stage, current_step, total_steps, message, status, clips } = data;

    if (job_id && progress !== undefined) {
      await updateJobProgress(
        job_id,
        Number(progress),
        stage || "processing",
        Number(current_step || 1),
        Number(total_steps || 8),
        message || "Processing..."
      );
    }

    if (project_id && progress !== undefined) {
      await updateProjectRecord(project_id, {
        progress: Number(progress),
        progressMessage: message || "",
        status: status || "processing",
      });
    }

    if (status === "completed" && job_id) {
      await finishJob(job_id, true, { clips_generated: clips?.length || 0 });

      if (project_id && Array.isArray(clips)) {
        await updateProjectRecord(project_id, {
          status: "completed",
          progress: 100,
          clipsCount: clips.length,
          progressMessage: `Completed ${clips.length} viral clips`,
        });

        for (const clip of clips) {
          await insertClip({
            id: clip.id || `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            projectId: project_id,
            filename: clip.filename || "clip.mp4",
            path: clip.path || "",
            duration: clip.duration || 30,
            viralityScore: clip.virality_score || 85,
            hookTitle: clip.hook_title || "Viral Short",
            transcript: clip.transcript || "",
            wordsJson: clip.words ? JSON.stringify(clip.words) : undefined,
            viralRationaleJson: clip.viral_rationale ? JSON.stringify(clip.viral_rationale) : undefined,
            thumbnailUrl: clip.thumbnail || null,
          });
        }
      }
    } else if (status === "failed" && job_id) {
      await finishJob(job_id, false, data.error || "Processing failed");
      if (project_id) {
        await updateProjectRecord(project_id, {
          status: "failed",
          progressMessage: data.error || "Failed",
        });
      }
    }

    return NextResponse.json({ success: true, updated: job_id });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to update progress", detail: err.message }, { status: 500 });
  }
}
