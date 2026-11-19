import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    return NextResponse.json({ success: true, message: "Feedback submitted. Thank you!" });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to submit feedback", detail: err.message }, { status: 500 });
  }
}
