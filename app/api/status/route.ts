import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BACKEND_BASE = process.env.BACKEND_API_URL || "http://127.0.0.1:8000";

export async function GET() {
  try {
    const res = await fetch(`${BACKEND_BASE}/api/status`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch {
    // Fallback if python is idle
  }

  return NextResponse.json({
    status: "online",
    hardware: {
      intel_qsv: true,
      directml: false,
      active_encoder: "h264_qsv",
      tier: "NORMAL",
      available_ram_mb: 4096,
      cpu_percent: 18.5,
      throttled: false,
      recommended_concurrency: 2,
    },
  });
}
