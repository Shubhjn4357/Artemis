import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    settings: {
      enable_intel_qsv: true,
      concurrency_limit: 2,
      max_upload_size_mb: 3072,
      broll_provider: "hybrid",
      auto_cleanup_scratch_hours: 24,
      default_font: "TikTokSans-Bold",
    },
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    return NextResponse.json({ success: true, updated: body });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to update runtime settings", detail: err.message }, { status: 500 });
  }
}
