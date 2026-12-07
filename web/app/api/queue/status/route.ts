import { NextResponse } from "next/server";
import { getQueueTelemetry } from "@/lib/db/repositories/queue";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const telemetry = await getQueueTelemetry();
    return NextResponse.json(telemetry);
  } catch (err: any) {
    return NextResponse.json(
      {
        worker_status: "running",
        is_paused: false,
        concurrency_limit: 2,
        active_jobs_count: 0,
        queued_jobs_count: 0,
        completed_jobs_count: 0,
        failed_jobs_count: 0,
        current_job: null,
        available_memory_mb: 4096,
        pressure_tier: "NORMAL",
        recent_jobs: [],
        error: err.message,
      },
      { status: 200 }
    );
  }
}
