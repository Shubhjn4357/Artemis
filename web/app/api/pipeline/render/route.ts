import { NextRequest, NextResponse } from "next/server";
import { insertProject, updateProjectRecord } from "@/lib/db/repositories/projects";
import { enqueueNewJob, updateJobProgress, finishJob } from "@/lib/db/repositories/queue";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const projectId = body.project_id || `proj_${Date.now()}`;
    const jobId = `job_${Date.now()}`;

    // 1. Persist Project in Drizzle DB
    await insertProject({
      id: projectId,
      title: body.title || "AI Reel Generation",
      source: body.source || "url",
      sourcePath: body.source_path || body.url || "",
      videoType: body.video_type || "talking_head",
      aspectRatio: body.aspect_ratio || "9:16",
      status: "processing",
      progress: 5,
      progressMessage: "Queued for AI speech and face analysis...",
    });

    // 2. Enqueue in Task Scheduler
    await enqueueNewJob({
      id: jobId,
      projectId,
      type: "long_to_shorts",
      title: `Generate Reels for ${body.title || "Project"}`,
      params: body,
    });

    // 3. Dispatch to Python Heavy Rendering Engine asynchronously
    const renderPayload = {
      job_id: jobId,
      project_id: projectId,
      ...body,
    };

    const pythonWorkerUrl = await resolveBackendUrl(req);
    fetch(`${pythonWorkerUrl}/api/pipeline/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(renderPayload),
    }).catch((err) => {
      console.warn("Python worker dispatch async notification:", err.message);
    });

    return NextResponse.json({
      success: true,
      job_id: jobId,
      project_id: projectId,
      status: "queued",
      message: "Render task enqueued in TypeScript scheduler and dispatched to Python pipeline worker",
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to schedule render job", detail: err.message }, { status: 500 });
  }
}
