import { NextRequest, NextResponse } from "next/server";
import { deleteJobById } from "@/lib/db/repositories/queue";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    await deleteJobById(id);
    return NextResponse.json({ success: true, deleted: id });
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: "Failed to delete job", detail }, { status: 500 });
  }
}
