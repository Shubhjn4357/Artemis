import { NextRequest, NextResponse } from "next/server";
import { updateProjectRecord } from "@/lib/db/repositories/projects";
import { cancelJobById } from "@/lib/db/repositories/queue";

export const dynamic = "force-dynamic";

const BACKEND_BASE = process.env.BACKEND_API_URL || "http://127.0.0.1:8000";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await updateProjectRecord(id, {
      status: "cancelled",
      progressMessage: "Cancelled by user",
    });
    await cancelJobById(`job_${id}`);

    // Notify FastAPI backend if running
    try {
      await fetch(`${BACKEND_BASE}/api/tasks/${encodeURIComponent(id)}/cancel`, { method: "POST" });
    } catch {
      // Backend optional
    }

    return NextResponse.json({ success: true, message: `Task ${id} cancelled` });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to cancel task", detail: err.message }, { status: 500 });
  }
}
