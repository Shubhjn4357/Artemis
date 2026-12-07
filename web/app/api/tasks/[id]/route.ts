import { NextRequest, NextResponse } from "next/server";
import { findProjectById, removeProject, updateProjectRecord } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

const BACKEND_BASE = process.env.BACKEND_API_URL || "http://127.0.0.1:8000";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = await findProjectById(id);

    if (project) {
      // If project is still marked processing, check if FastAPI backend has latest progress
      let status = project.status;
      let progress = project.progress;
      let progressMessage = project.progressMessage;
      let clipsCount = project.clipsCount || 0;

      if (status === "processing") {
        try {
          let pyRes = await fetch(`${BACKEND_BASE}/api/projects/${encodeURIComponent(id)}`);
          if (!pyRes.ok) {
            pyRes = await fetch(`${BACKEND_BASE}/api/tasks/${encodeURIComponent(id)}`);
          }
          if (pyRes.ok) {
            const pyProj = await pyRes.json();
            status = pyProj.status === "ready" || pyProj.status === "completed" ? "completed" : pyProj.status;
            progress = pyProj.progress ?? progress;
            progressMessage = pyProj.progress_message ?? progressMessage;
            clipsCount = pyProj.clips_count || clipsCount;
          }
        } catch {
          // Backend call failed, keep existing values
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
      const pyRes = await fetch(`${BACKEND_BASE}/api/projects/${encodeURIComponent(id)}`);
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
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await removeProject(id);

    // Forward deletion to FastAPI backend to purge media, cancel jobs, and remove from projects.json
    try {
      const delRes = await fetch(`${BACKEND_BASE}/api/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!delRes.ok && delRes.status === 404) {
        await fetch(`${BACKEND_BASE}/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
      }
    } catch {
      // Backend best-effort
    }

    return NextResponse.json({ success: true, deleted: id });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to delete task", detail: err.message }, { status: 500 });
  }
}
