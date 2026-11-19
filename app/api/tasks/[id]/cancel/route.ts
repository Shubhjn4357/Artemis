import { NextRequest, NextResponse } from "next/server";
import { updateProjectRecord } from "@/lib/db/repositories/projects";
import { cancelJobById } from "@/lib/db/repositories/queue";

export const dynamic = "force-dynamic";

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
    return NextResponse.json({ success: true, message: `Task ${id} cancelled` });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to cancel task", detail: err.message }, { status: 500 });
  }
}
