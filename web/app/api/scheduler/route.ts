import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, activeSchema, getIsD1 } from "@/lib/db/client";
import { ensureDatabase } from "@/lib/db/init";
import { resolveBackendUrl } from "@/lib/backend-url";

async function checkBackendHealth(backendUrl: string) {
  try {
    const res = await fetch(`${backendUrl}/api/health`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return { online: false, driveConnected: false };
    const data = await res.json();
    return {
      online: true,
      driveConnected: Boolean(data.drive_connected ?? data.driveConnected),
      version: data.version || "1.0",
    };
  } catch {
    return { online: false, driveConnected: false };
  }
}

export async function GET(req: NextRequest) {
  await ensureDatabase();
  const { scheduledTasks } = activeSchema;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  const tasks = await database
    .select()
    .from(scheduledTasks)
    .orderBy(desc(scheduledTasks.createdAt));

  const backendUrl = await resolveBackendUrl(req);
  const backend = await checkBackendHealth(backendUrl);

  return NextResponse.json({
    tasks,
    system: {
      database: getIsD1() ? "cloudflare-d1" : "local-sqlite",
      backendOnline: backend.online,
      driveConnected: backend.driveConnected,
      backendUrl,
      cronSchedule: "Every 5 minutes (Cloudflare Worker)",
    },
  });
}

export async function POST(req: NextRequest) {
  await ensureDatabase();
  const body = await req.json();
  const { scheduledTasks } = activeSchema;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;

  const now = new Date().toISOString();
  const id = `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const newTask = {
    id,
    title: String(body.title || "Untitled Studio Task").trim(),
    taskType: String(body.taskType || "upload_drive"),
    status: "pending",
    storageProvider: String(body.storageProvider || "drive"),
    targetPlatform: String(body.targetPlatform || "none"),
    payloadJson: JSON.stringify(body.payload || {}),
    retryCount: 0,
    maxRetries: Number(body.maxRetries || 5),
    nextRunAt: body.nextRunAt ? new Date(body.nextRunAt).toISOString() : now,
    lastError: null,
    resultJson: null,
    createdAt: now,
    updatedAt: now,
  };

  await database.insert(scheduledTasks).values(newTask);
  return NextResponse.json({ ok: true, task: newTask }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  await ensureDatabase();
  const body = await req.json();
  const { id, action } = body;
  if (!id) {
    return NextResponse.json({ error: "Task id is required" }, { status: 400 });
  }

  const { scheduledTasks } = activeSchema;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  const now = new Date().toISOString();

  if (action === "retry") {
    await database
      .update(scheduledTasks)
      .set({
        status: "pending",
        nextRunAt: now,
        lastError: null,
        updatedAt: now,
      })
      .where(eq(scheduledTasks.id, id));
  } else if (action === "cancel") {
    await database
      .update(scheduledTasks)
      .set({
        status: "failed",
        lastError: "Cancelled by user",
        updatedAt: now,
      })
      .where(eq(scheduledTasks.id, id));
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  await ensureDatabase();
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Task id is required" }, { status: 400 });
  }
  const { scheduledTasks } = activeSchema;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  await database.delete(scheduledTasks).where(eq(scheduledTasks.id, id));
  return NextResponse.json({ ok: true });
}
