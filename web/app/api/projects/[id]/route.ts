import { NextRequest, NextResponse } from "next/server";
import { findProjectById, updateProjectRecord, removeProject } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

const BACKEND_BASE = process.env.BACKEND_API_URL || "http://127.0.0.1:8000";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = await findProjectById(id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json(project);
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to fetch project", detail: err.message }, { status: 500 });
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
    return NextResponse.json({ success: true, project: updated });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to update project", detail: err.message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await removeProject(id);

    try {
      const delRes = await fetch(`${BACKEND_BASE}/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!delRes.ok && delRes.status === 404) {
        await fetch(`${BACKEND_BASE}/api/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
      }
    } catch {
      // Backend best-effort
    }

    return NextResponse.json({ success: true, deleted: id });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to delete project", detail: err.message }, { status: 500 });
  }
}
