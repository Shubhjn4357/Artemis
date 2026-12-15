import { NextRequest, NextResponse } from "next/server";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const backendBase = await resolveBackendUrl(req);
    const res = await fetch(`${backendBase}/api/status`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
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
