import { NextRequest, NextResponse } from "next/server";
import { getQueueTelemetry } from "@/lib/db/repositories/queue";
import { resolveBackendUrl } from "@/lib/backend-url";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const telemetry = await getQueueTelemetry();
    const recentJobs = Array.isArray(telemetry.recent_jobs) ? [...telemetry.recent_jobs] : [];
    let activeCount = Number(telemetry.active_jobs_count || 0);
    let currentJob = telemetry.current_job;

    try {
      const backendBase = await resolveBackendUrl(req);
      const [studioRes, autoRes] = await Promise.all([
        fetch(`${backendBase}/api/video-projects`, { cache: "no-store" }).catch(() => null),
        fetch(`${backendBase}/api/automation/status`, { cache: "no-store" }).catch(() => null),
      ]);

      if (studioRes && studioRes.ok) {
        const sData = (await studioRes.json()) as { projects?: Array<Record<string, any>> };
        for (const sp of sData.projects ?? []) {
          if (sp.status === "generating") {
            activeCount += 1;
            const jobObj = {
              id: sp.id,
              title: sp.title || "Chat Studio Video",
              status: "running",
              progress: 55,
              stage: "RENDER",
            };
            if (!currentJob) currentJob = jobObj as any;
            recentJobs.unshift(jobObj as any);
          }
        }
      }

      if (autoRes && autoRes.ok) {
        const aData = (await autoRes.json()) as { latest_job?: Record<string, any> | null; cycle_running?: boolean };
        if (aData.cycle_running || aData.latest_job?.status === "running") {
          activeCount += 1;
          const jobObj = {
            id: aData.latest_job?.id || "autopilot",
            title: `Autopilot (${aData.latest_job?.stage || "RENDER"})`,
            status: "running",
            progress: 60,
            stage: aData.latest_job?.stage || "RENDER",
          };
          if (!currentJob) currentJob = jobObj as any;
          recentJobs.unshift(jobObj as any);
        }
      }
    } catch {
      // Backend optional
    }

    return NextResponse.json({
      ...telemetry,
      active_jobs_count: activeCount,
      current_job: currentJob,
      recent_jobs: recentJobs.slice(0, 10),
    });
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
