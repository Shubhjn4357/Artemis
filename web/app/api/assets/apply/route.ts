import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    return NextResponse.json({
      success: true,
      message: "Asset applied to timeline draft",
      asset_id: body.asset_id,
      track: body.track || "overlay",
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to apply asset", detail: err.message }, { status: 500 });
  }
}
