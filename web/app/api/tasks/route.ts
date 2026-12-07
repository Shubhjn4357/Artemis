import { NextRequest, NextResponse } from "next/server";
import { listAllProjects, insertProject } from "@/lib/db/repositories/projects";
import { enqueueNewJob } from "@/lib/db/repositories/queue";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const raw = await listAllProjects();
    const tasks = raw.map((p) => ({
      id: p.id,
      user_id: p.userId || "usr_default",
      source_id: p.id,
      source_title: p.title,
      source_type: p.source,
      source_url: p.sourcePath,
      status: p.status === "completed" ? "ready" : p.status,
      clips_count: p.clipsCount || 0,
      progress: p.progress,
      progress_message: p.progressMessage,
      top_virality_score: 94,
      cover_clip_id: null,
      created_at: p.createdAt,
      updated_at: p.updatedAt,
      workflow: "clips",
      output_format: p.aspectRatio || "9:16",
    }));

    // Merge projects from FastAPI backend
    try {
      const backendBase = await resolveBackendUrl(req);
    const pyRes = await fetch(`${backendBase}/api/projects`);
      if (pyRes.ok) {
        const pyData = await pyRes.json();
        const pyProjects = Array.isArray(pyData) ? pyData : (pyData.projects || []);
        const seenIds = new Set(tasks.map((t) => t.id));
        for (const p of pyProjects) {
          if (!seenIds.has(p.id)) {
            tasks.push({
              id: p.id,
              user_id: "usr_default",
              source_id: p.id,
              source_title: p.title,
              source_type: p.source,
              source_url: p.source_path,
              status: p.status === "completed" ? "ready" : p.status,
              clips_count: p.clips_count || 0,
              progress: p.progress,
              progress_message: p.progress_message,
              top_virality_score: 95,
              cover_clip_id: null,
              created_at: p.created_at,
              updated_at: p.created_at,
              workflow: "clips",
              output_format: p.aspect_ratio || "9:16",
            });
            seenIds.add(p.id);
          }
        }
      }
    } catch {
      // Backend optional
    }

    return NextResponse.json({ tasks, total: tasks.length });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to list tasks", detail: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sourceUrl = body.source_url || body.file_path || body.input_source;
    if (!sourceUrl) {
      return NextResponse.json({ error: "source_url or file_path is required" }, { status: 400 });
    }

    const taskId = body.id || `task_${Date.now()}`;
    const reelCount = Math.max(1, Math.min(50, Number(body.reel_count || body.top_k || 3)));
    const title = sourceUrl.includes("://") ? sourceUrl : sourceUrl.split(/[\\/]/).pop() || "Video Project";

    // Insert task project into Drizzle DB
    await insertProject({
      id: taskId,
      title,
      source: sourceUrl.includes("youtu") ? "YouTube" : "File",
      sourcePath: sourceUrl,
      videoType: body.reframe_mode === "split_gameplay" ? "Gameplay Split" : "Viral Clips",
      aspectRatio: body.output_format || "9:16",
      status: "processing",
      progress: 5,
      progressMessage: "Queued for AI speech and face analysis...",
      clipsCount: 0,
    });

    await enqueueNewJob({
      id: `job_${taskId}`,
      projectId: taskId,
      type: body.workflow || "long_to_shorts",
      title: `Task: ${title}`,
      params: { ...body, reel_count: reelCount },
    });

    // Notify Python pipeline worker in background
    const backendBase = await resolveBackendUrl(req);
    fetch(`${backendBase}/api/pipeline/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input_source: sourceUrl,
        project_id: taskId,
        reel_count: reelCount,
        ...body,
      }),
    }).catch((err) => {
      console.warn("Python worker dispatch async warning:", err.message);
    });

    return NextResponse.json({
      status: "started",
      task_id: taskId,
      id: taskId,
      message: "Task scheduled successfully",
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to create task", detail: err.message }, { status: 500 });
  }
}
