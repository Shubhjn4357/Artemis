import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    return NextResponse.json({
      success: true,
      announcement: { id: `ann_${Date.now()}`, ...body, created_at: new Date().toISOString() },
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to create announcement", detail: err.message }, { status: 500 });
  }
}
