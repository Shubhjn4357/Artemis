import { NextRequest, NextResponse } from "next/server";
import { resolveBackendUrl } from "@/lib/backend-url";
import { findProjectById, removeProject, updateProjectRecord } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const backendUrl = await resolveBackendUrl(req);
    const project = await findProjectById(id);

    if (project) {
      let status = project.status;
      let progress = project.progress;
      let progressMessage = project.progressMessage;
      let clipsCount = project.clipsCount || 0;

      if (status === "processing") {
        try {
          let pyRes = await fetch(`${backendUrl}/api/projects/${encodeURIComponent(id)}`);
          if (!pyRes.ok) {
            pyRes = await fetch(`${backendUrl}/api/tasks/${encodeURIComponent(id)}`);
          }
          if (pyRes.ok) {
            const pyProj = await pyRes.json();
            status = pyProj.status === "ready" || pyProj.status === "completed" ? "completed" : pyProj.status;
            progress = pyProj.progress ?? progress;
            progressMessage = pyProj.progress_message ?? progressMessage;
            clipsCount = pyProj.clips_count || clipsCount;
          } else if (pyRes.status === 404) {
            const ageMs = Date.now() - Date.parse(project.updatedAt || project.createdAt || "");
            if (Number.isFinite(ageMs) && ageMs > 45_000) {
              status = "failed";
              progressMessage = "Backend restarted or reset — click Retry to restart.";
              await updateProjectRecord(id, { status: "failed", progressMessage });
            }
          }
        } catch {
          // Backend unreachable; keep existing D1 state
        }
      }

      return NextResponse.json({
        id: project.id,
        user_id: project.userId || "usr_default",
        source_id: project.id,
        source_title: project.title,
        source_type: project.source,
        source_url: project.sourcePath,
        status: status === "completed" ? "ready" : status,
        clips_count: clipsCount,
        progress,
        progress_message: progressMessage,
        top_virality_score: 95,
        cover_clip_id: null,
        created_at: project.createdAt,
        updated_at: project.updatedAt,
        workflow: "clips",
        output_format: project.aspectRatio || "9:16",
      });
    }

    // Direct lookup in FastAPI projects
    try {
      const pyRes = await fetch(`${backendUrl}/api/projects/${encodeURIComponent(id)}`);
      if (pyRes.ok) {
        const p = await pyRes.json();
        return NextResponse.json({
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
      }
    } catch {
      // Backend error
    }

    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to fetch task", detail: err.message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const updated = await updateProjectRecord(id, body);
    return NextResponse.json({ success: true, task: updated });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to update task", detail: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await removeProject(id);

    // Forward deletion to FastAPI backend to purge media, cancel jobs, and remove from projects.json / video_projects
    try {
      const backendUrl = await resolveBackendUrl(req);
      if (id.startsWith("proj-")) {
        await fetch(`${backendUrl}/api/video-projects/${encodeURIComponent(id)}`, { method: "DELETE" });
      } else {
        const delRes = await fetch(`${backendUrl}/api/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
        if (!delRes.ok && delRes.status === 404) {
          await fetch(`${backendUrl}/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
        }
      }
    } catch {
      // Backend best-effort
    }

    return NextResponse.json({ success: true, deleted: id });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to delete task", detail: err.message }, { status: 500 });
  }
}
