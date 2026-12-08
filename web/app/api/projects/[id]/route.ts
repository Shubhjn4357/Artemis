import { NextRequest, NextResponse } from "next/server";
import { resolveBackendUrl } from "@/lib/backend-url";
import { findProjectById, updateProjectRecord, removeProject } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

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
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await removeProject(id);

    try {
      const backendUrl = await resolveBackendUrl(req);
      const delRes = await fetch(`${backendUrl}/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!delRes.ok && delRes.status === 404) {
        await fetch(`${backendUrl}/api/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
      }
    } catch {
      // Backend best-effort
    }

    return NextResponse.json({ success: true, deleted: id });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to delete project", detail: err.message }, { status: 500 });
  }
}
