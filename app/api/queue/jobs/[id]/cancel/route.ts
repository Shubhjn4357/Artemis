import { NextRequest, NextResponse } from "next/server";
import { cancelJobById } from "@/lib/db/repositories/queue";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await cancelJobById(id);
    return NextResponse.json({ success: true, message: `Job ${id} cancelled` });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to cancel job", detail: err.message }, { status: 500 });
  }
}
