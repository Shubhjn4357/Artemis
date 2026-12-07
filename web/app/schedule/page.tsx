"use client";

import { useCallback, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  HardDrive,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { AppShell } from "@/components/app/app-shell";
import {
  CollapsiblePanel,
  InteractiveReply,
  PageSkeleton,
  StudioPageHeader,
  StudioSurface,
} from "@/components/studio/studio-surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAsyncAction } from "@/hooks/use-async-action";
import { usePollingResource } from "@/hooks/use-polling-resource";
import "@/styles/schedule.css";

interface ScheduledTask {
  id: string;
  title: string;
  taskType: string;
  status: "pending" | "running" | "completed" | "rescheduled" | "failed";
  storageProvider: "drive" | "backend";
  targetPlatform: string;
  retryCount: number;
  maxRetries: number;
  nextRunAt: string;
  lastError: string | null;
  createdAt: string;
}

interface SystemInfo {
  database: string;
  backendOnline: boolean;
  driveConnected: boolean;
  backendUrl: string;
  cronSchedule: string;
}

interface SchedulerResponse {
  tasks: ScheduledTask[];
  system: SystemInfo | null;
}

const STATUS_LABELS: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  pending: { label: "Waiting", variant: "secondary" },
  running: { label: "Running", variant: "default" },
  completed: { label: "Done", variant: "outline" },
  rescheduled: { label: "Will Retry", variant: "secondary" },
  failed: { label: "Stopped", variant: "destructive" },
};

export default function SchedulePage() {
  const [title, setTitle] = useState("");
  const [taskType, setTaskType] = useState("upload_drive");
  const [storageProvider, setStorageProvider] = useState<"drive" | "backend">("drive");
  const [targetPlatform, setTargetPlatform] = useState("none");
  const [filePath, setFilePath] = useState("");

  const fetchScheduler = useCallback(async (): Promise<SchedulerResponse> => {
    const res = await fetch("/api/scheduler");
    if (!res.ok) throw new Error("Could not load scheduled tasks.");
    return res.json();
  }, []);

  const { data, loading, refreshing, refresh } = usePollingResource(fetchScheduler, {
    pollIntervalMs: 15000,
  });

  const tasks = data?.tasks ?? [];
  const system = data?.system ?? null;

  const createAction = useAsyncAction(
    async ({ setProgress }) => {
      if (!title.trim()) throw new Error("Please give this task a simple name.");
      setProgress(45);
      const res = await fetch("/api/scheduler", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          taskType,
          storageProvider,
          targetPlatform,
          payload: { filePath: filePath.trim(), title: title.trim() },
        }),
      });
      if (!res.ok) throw new Error("Failed to add task to queue.");
      setProgress(85);
      setTitle("");
      setFilePath("");
      await refresh(true);
    },
    { successMessage: "Task added to automation queue.", autoClearMs: 4000 },
  );

  const dispatchAction = useAsyncAction(
    async ({ setProgress }) => {
      setProgress(40);
      const res = await fetch("/api/cron/dispatch", { method: "POST" });
      if (!res.ok) throw new Error("Could not dispatch waiting tasks.");
      const out = await res.json();
      setProgress(90);
      await refresh(true);
      return out as { processed: number; completed: number; rescheduled: number };
    },
    {
      successMessage: (out) =>
        `Checked ${out.processed} task(s): ${out.completed} done, ${out.rescheduled} rescheduled.`,
      autoClearMs: 5000,
    },
  );

  const rowAction = useAsyncAction(
    async ({ setProgress }, payload: { id: string; mode: "retry" | "delete" }) => {
      setProgress(50);
      if (payload.mode === "retry") {
        await fetch("/api/scheduler", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: payload.id, action: "retry" }),
        });
      } else {
        await fetch(`/api/scheduler?id=${encodeURIComponent(payload.id)}`, { method: "DELETE" });
      }
      await refresh(true);
      return payload.mode;
    },
    {
      successMessage: (mode) => (mode === "retry" ? "Task queued to retry." : "Task removed from queue."),
      autoClearMs: 3500,
    },
  );

  const activeReply = dispatchAction.reply || rowAction.reply || createAction.reply;
  const activeRunning = dispatchAction.running || rowAction.running || createAction.running;
  const activeProgress = dispatchAction.running
    ? dispatchAction.progress
    : rowAction.running
      ? rowAction.progress
      : createAction.progress;

  return (
    <AppShell>
      <main className="page-schedule flex-1 overflow-y-auto">
        {loading ? (
          <PageSkeleton variant="list" cards={4} />
        ) : (
          <div className="mx-auto w-full max-w-5xl px-4 py-8 space-y-6">
            <StudioPageHeader
              title="Queue Automation"
              subtitle="Background tasks run every 5 minutes. Failed tasks wait and retry automatically."
              icon={<CalendarClock className="size-5" />}
              actions={
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void refresh()}
                    disabled={refreshing}
                  >
                    <RefreshCw className={`mr-1.5 size-4 ${refreshing ? "animate-spin" : ""}`} />
                    Refresh
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void dispatchAction.run()}
                    disabled={dispatchAction.running}
                  >
                    <Play className="mr-1.5 size-4" />
                    {dispatchAction.running ? "Running..." : "Run Waiting Tasks"}
                  </Button>
                </>
              }
            />

            <InteractiveReply
              running={activeRunning}
              progress={activeProgress}
              loadingLabel={
                dispatchAction.running
                  ? "Running due automation tasks..."
                  : createAction.running
                    ? "Adding task to queue..."
                    : "Updating queue..."
              }
              reply={activeReply}
              onDismiss={() => {
                dispatchAction.clearReply();
                rowAction.clearReply();
                createAction.clearReply();
              }}
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <StudioSurface className="flex items-center gap-3 py-4">
                <Server
                  className={`size-5 shrink-0 ${system?.backendOnline ? "text-emerald-500" : "text-amber-500"}`}
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Backend Engine</p>
                  <p className="text-sm font-semibold truncate">
                    {system?.backendOnline ? "Online" : "Offline (Auto-Retry Ready)"}
                  </p>
                </div>
              </StudioSurface>

              <StudioSurface className="flex items-center gap-3 py-4">
                <HardDrive
                  className={`size-5 shrink-0 ${system?.driveConnected ? "text-emerald-500" : "text-muted-foreground"}`}
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Google Drive</p>
                  <p className="text-sm font-semibold truncate">
                    {system?.driveConnected ? "Connected" : "Not Connected"}
                  </p>
                </div>
              </StudioSurface>

              <StudioSurface className="flex items-center gap-3 py-4">
                <CheckCircle2 className="size-5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Cron Schedule</p>
                  <p className="text-sm font-semibold truncate">
                    {system?.cronSchedule || "Every 5 minutes"}
                  </p>
                </div>
              </StudioSurface>
            </div>

            <CollapsiblePanel
              title="Add Task to Queue"
              subtitle="Schedule a Drive upload, AI video job, or social post"
              icon={<Plus className="size-4" />}
              defaultOpen={tasks.length === 0}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void createAction.run();
                }}
                className="grid gap-4 sm:grid-cols-2 pt-2"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="queue-title">Task Name</Label>
                  <Input
                    id="queue-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Upload daily highlight reel"
                    className="border-0 bg-background/70"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="queue-type">Action</Label>
                  <select
                    id="queue-type"
                    value={taskType}
                    onChange={(e) => setTaskType(e.target.value)}
                    className="flex h-9 w-full rounded-md bg-background/70 px-3 text-sm outline-none"
                  >
                    <option value="upload_drive">Save Video to Google Drive</option>
                    <option value="generate_video">Create AI Video</option>
                    <option value="publish_social">Post to Social Media</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="queue-storage">Storage</Label>
                  <select
                    id="queue-storage"
                    value={storageProvider}
                    onChange={(e) => setStorageProvider(e.target.value as "drive" | "backend")}
                    className="flex h-9 w-full rounded-md bg-background/70 px-3 text-sm outline-none"
                  >
                    <option value="drive">Google Drive</option>
                    <option value="backend">Backend Workspace</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="queue-platform">Social Target</Label>
                  <select
                    id="queue-platform"
                    value={targetPlatform}
                    onChange={(e) => setTargetPlatform(e.target.value)}
                    className="flex h-9 w-full rounded-md bg-background/70 px-3 text-sm outline-none"
                  >
                    <option value="none">None (Storage only)</option>
                    <option value="youtube">YouTube Shorts</option>
                    <option value="instagram">Instagram Reels</option>
                    <option value="tiktok">TikTok</option>
                  </select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="queue-path">Video File Path (Optional)</Label>
                  <Input
                    id="queue-path"
                    value={filePath}
                    onChange={(e) => setFilePath(e.target.value)}
                    placeholder="output/ready_to_upload/my-short.mp4"
                    className="border-0 bg-background/70"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <Button type="submit" disabled={createAction.running}>
                    <Plus className="mr-1.5 size-4" />
                    {createAction.running ? "Adding..." : "Queue Task"}
                  </Button>
                </div>
              </form>
            </CollapsiblePanel>

            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-foreground">
                  Queued Tasks ({tasks.length})
                </h2>
              </div>

              {tasks.length === 0 ? (
                <StudioSurface className="py-10 text-center text-sm text-muted-foreground">
                  No queued tasks yet. Expand &ldquo;Add Task to Queue&rdquo; above to schedule one.
                </StudioSurface>
              ) : (
                <div className="space-y-2.5">
                  {tasks.map((task) => {
                    const st = STATUS_LABELS[task.status] || STATUS_LABELS.pending;
                    return (
                      <div
                        key={task.id}
                        className="schedule-task-row flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm truncate">{task.title}</span>
                            <Badge variant={st.variant}>{st.label}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {task.taskType} • {task.storageProvider}
                            {task.targetPlatform !== "none" ? ` → ${task.targetPlatform}` : ""} • Retries{" "}
                            {task.retryCount}/{task.maxRetries}
                          </p>
                          {task.lastError && (
                            <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                              <AlertTriangle className="size-3.5 shrink-0" />
                              <span className="truncate">{task.lastError}</span>
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void rowAction.run({ id: task.id, mode: "retry" })}
                            disabled={rowAction.running}
                            title="Retry now"
                          >
                            <RotateCcw className="size-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void rowAction.run({ id: task.id, mode: "delete" })}
                            disabled={rowAction.running}
                            title="Remove"
                          >
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </AppShell>
  );
}
