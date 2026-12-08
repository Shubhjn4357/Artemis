import { eq, desc } from "drizzle-orm";
import { db } from "../client";
import { ensureDatabase } from "../init";
import { queueJobs } from "../schema";

export interface QueueJobPayload {
  id: string;
  projectId?: string;
  type?: string;
  title?: string;
  priority?: number;
  params?: Record<string, any>;
}

export async function listRecentQueueJobs(limit = 20) {
  await ensureDatabase();
  return await db.select().from(queueJobs).orderBy(desc(queueJobs.createdAt)).limit(limit);
}

export async function findJobById(id: string) {
  await ensureDatabase();
  const rows = await db.select().from(queueJobs).where(eq(queueJobs.id, id)).limit(1);
  return rows[0] || null;
}

export async function enqueueNewJob(data: QueueJobPayload) {
  await ensureDatabase();
  const now = new Date().toISOString();
  await db.insert(queueJobs).values({
    id: data.id,
    projectId: data.projectId || null,
    type: data.type || "long_to_shorts",
    title: data.title || "AI Video Reel Processing",
    status: "queued",
    priority: data.priority || 0,
    progress: 0,
    stage: "initializing",
    currentStep: 0,
    totalSteps: 8,
    message: "Enqueued in task scheduler",
    paramsJson: data.params ? JSON.stringify(data.params) : null,
    createdAt: now,
    updatedAt: now,
  });
  return await findJobById(data.id);
}

export async function updateJobProgress(
  id: string,
  progress: number,
  stage: string,
  currentStep: number,
  totalSteps: number,
  message: string
) {
  await ensureDatabase();
  await db
    .update(queueJobs)
    .set({
      progress,
      stage,
      currentStep,
      totalSteps,
      message,
      status: "running",
      updatedAt: new Date().toISOString(),
    })
    .where(eq(queueJobs.id, id));
  return await findJobById(id);
}

export async function finishJob(id: string, success: boolean, resultOrError: any) {
  await ensureDatabase();
  const now = new Date().toISOString();
  await db
    .update(queueJobs)
    .set({
      status: success ? "completed" : "failed",
      progress: success ? 100 : 0,
      resultJson: success ? JSON.stringify(resultOrError) : null,
      error: !success ? String(resultOrError) : null,
      updatedAt: now,
    })
    .where(eq(queueJobs.id, id));
  return await findJobById(id);
}

export async function cancelJobById(id: string) {
  await ensureDatabase();
  await db
    .update(queueJobs)
    .set({
      status: "cancelled",
      message: "Cancelled by user",
      updatedAt: new Date().toISOString(),
    })
    .where(eq(queueJobs.id, id));
  return true;
}

export async function deleteJobById(id: string) {
  await ensureDatabase();
  await db.delete(queueJobs).where(eq(queueJobs.id, id));
  return true;
}

export async function getQueueTelemetry() {
  await ensureDatabase();
  const all = await db.select().from(queueJobs).orderBy(desc(queueJobs.createdAt)).limit(50);

  // Auto-recover truly abandoned jobs, while allowing long-running YouTube Live / Sniper streams up to 12 hours
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  for (const job of all) {
    if (job.status === "running" || job.status === "queued") {
      const isLiveJob =
        /live|sniper/i.test(job.type || "") ||
        /live|sniper/i.test(job.title || "") ||
        /live|sniper/i.test(job.paramsJson || "");
      const maxAgeMs = isLiveJob ? 12 * 60 * 60 * 1000 : 60 * 60 * 1000;
      const updatedMs = Date.parse(job.updatedAt || job.createdAt || "");
      if (Number.isFinite(updatedMs) && nowMs - updatedMs > maxAgeMs) {
        await db
          .update(queueJobs)
          .set({
            status: "failed",
            error: "Backend restarted or timed out — click Retry to restart",
            message: "Backend restarted or timed out",
            updatedAt: nowIso,
          })
          .where(eq(queueJobs.id, job.id));
        job.status = "failed";
        job.error = "Backend restarted or timed out — click Retry to restart";
      }
    }
  }

  const active = all.filter((j) => j.status === "running");
  const queued = all.filter((j) => j.status === "queued");
  const completed = all.filter((j) => j.status === "completed");
  const failed = all.filter((j) => j.status === "failed");

  return {
    worker_status: "running",
    is_paused: false,
    concurrency_limit: 2,
    active_jobs_count: active.length,
    queued_jobs_count: queued.length,
    completed_jobs_count: completed.length,
    failed_jobs_count: failed.length,
    current_job: active[0] || queued[0] || null,
    available_memory_mb: 4096,
    pressure_tier: "NORMAL",
    recent_jobs: all.slice(0, 10),
  };
}
