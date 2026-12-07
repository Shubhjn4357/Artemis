import { NextRequest, NextResponse } from "next/server";
import { updateProjectRecord } from "@/lib/db/repositories/projects";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await updateProjectRecord(id, {
      status: "processing",
      progressMessage: "Resumed by user...",
    });
    return NextResponse.json({ success: true, message: `Task ${id} resumed` });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to resume task", detail: err.message }, { status: 500 });
  }
}
