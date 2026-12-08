import { NextRequest, NextResponse } from "next/server";
import { and, inArray, lte, eq } from "drizzle-orm";
import { db, activeSchema } from "@/lib/db/client";
import { ensureDatabase } from "@/lib/db/init";
import { syncFrontendTokensToBackend } from "@/lib/automation-sync";
import { resolveBackendUrl } from "@/lib/backend-url";

function getBackoffIso(retryCount: number): string {
  const delaySeconds = Math.min(60 * Math.pow(2, retryCount), 3600);
  return new Date(Date.now() + delaySeconds * 1000).toISOString();
}

async function executeTask(task: {
  id: string;
  taskType: string;
  storageProvider: string;
  targetPlatform: string;
  payloadJson: string | null;
}) {
  const payload = task.payloadJson ? JSON.parse(task.payloadJson) : {};
  const backendUrl = await resolveBackendUrl();

  if (task.taskType === "upload_drive" || task.storageProvider === "drive") {
    const res = await fetch(`${backendUrl}/api/drive/upload`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        file_path: payload.filePath || payload.sourcePath || "",
        title: payload.title || "Studio Video",
        folder_id: payload.folderId || undefined,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      throw new Error(`Drive upload failed (${res.status}): ${await res.text()}`);
    }
    return await res.json();
  }

  if (task.taskType === "publish_social" && task.targetPlatform !== "none") {
    const res = await fetch(`${backendUrl}/api/social/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        platform: task.targetPlatform,
        title: payload.title || "Studio Video",
        caption: payload.caption || "",
        video_path: payload.filePath || payload.sourcePath || "",
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      throw new Error(`Social publish failed (${res.status}): ${await res.text()}`);
    }
    return await res.json();
  }

  // Default: sync_backend or render_video health/task ping
  const res = await fetch(`${backendUrl}/api/health`, {
    method: "GET",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`Backend unreachable (${res.status})`);
  }
  return await res.json();
}

export async function handleCronDispatch(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  await ensureDatabase();
  const now = new Date().toISOString();
  const { scheduledTasks } = activeSchema;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  const dueTasks = await database
    .select()
    .from(scheduledTasks)
    .where(
      and(
        inArray(scheduledTasks.status, ["pending", "rescheduled"]),
        lte(scheduledTasks.nextRunAt, now)
      )
    );

  let completed = 0;
  let rescheduled = 0;
  let failed = 0;

  for (const task of dueTasks) {
    await database
      .update(scheduledTasks)
      .set({ status: "running", updatedAt: new Date().toISOString() })
      .where(eq(scheduledTasks.id, task.id));

    try {
      const result = await executeTask(task);
      await database
        .update(scheduledTasks)
        .set({
          status: "completed",
          resultJson: JSON.stringify(result),
          lastError: null,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(scheduledTasks.id, task.id));
      completed++;
    } catch (err) {
      const nextRetry = (task.retryCount || 0) + 1;
      const maxRetries = task.maxRetries || 5;
      const errorMessage = err instanceof Error ? err.message : "Unknown execution error";

      if (nextRetry < maxRetries) {
        await database
          .update(scheduledTasks)
          .set({
            status: "rescheduled",
            retryCount: nextRetry,
            nextRunAt: getBackoffIso(nextRetry),
            lastError: errorMessage,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(scheduledTasks.id, task.id));
        rescheduled++;
      } else {
        await database
          .update(scheduledTasks)
          .set({
            status: "failed",
            retryCount: nextRetry,
            lastError: errorMessage,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(scheduledTasks.id, task.id));
        failed++;
      }
    }
  }

  // Sync frontend D1 tokens & trigger NEXUS Autopilot cycle on Python backend if Master Switch is ON
  try {
    const backendUrl = await resolveBackendUrl(req);
    await syncFrontendTokensToBackend(backendUrl);
    await fetch(`${backendUrl}/api/automation/cron-tick`, {
      method: "POST",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Backend may be sleeping; next cron tick or manual wake will resume
  }

  return NextResponse.json({
    ok: true,
    processed: dueTasks.length,
    completed,
    rescheduled,
    failed,
    timestamp: now,
  });
}

export async function GET(req: NextRequest) {
  return handleCronDispatch(req);
}

export async function POST(req: NextRequest) {
  return handleCronDispatch(req);
}
