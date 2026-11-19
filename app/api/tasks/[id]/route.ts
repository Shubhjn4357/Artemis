import { NextRequest, NextResponse } from "next/server";
import { findProjectById, removeProject, updateProjectRecord } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = await findProjectById(id);
    if (!project) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const task = {
      id: project.id,
      user_id: project.userId || "usr_default",
      source_id: project.id,
      source_title: project.title,
      source_type: project.source,
      source_url: project.sourcePath,
      status: project.status === "completed" ? "ready" : project.status,
      clips_count: project.clipsCount || 0,
      progress: project.progress,
      progress_message: project.progressMessage,
      top_virality_score: 95,
      cover_clip_id: null,
      created_at: project.createdAt,
      updated_at: project.updatedAt,
      workflow: "clips",
      output_format: project.aspectRatio || "9:16",
    };

    return NextResponse.json(task);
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
    return NextResponse.json({ success: true, deleted: id });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to delete task", detail: err.message }, { status: 500 });
  }
}
