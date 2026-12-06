"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Cloud,
  HardDrive,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  Trash2,
  AlertTriangle,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/app-shell";
import { StudioPageFrame } from "@/components/app/studio-primitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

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

const STATUS_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Waiting", variant: "secondary" },
  running: { label: "Running", variant: "default" },
  completed: { label: "Done", variant: "outline" },
  rescheduled: { label: "Will Retry", variant: "secondary" },
  failed: { label: "Stopped", variant: "destructive" },
};

export default function SchedulePage() {
  const [tasks, setTasks] = useState<ScheduledTask[]>([]);
  const [system, setSystem] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningCron, setRunningCron] = useState(false);

  const [title, setTitle] = useState("");
  const [taskType, setTaskType] = useState("upload_drive");
  const [storageProvider, setStorageProvider] = useState<"drive" | "backend">("drive");
  const [targetPlatform, setTargetPlatform] = useState("none");
  const [filePath, setFilePath] = useState("");
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/scheduler");
      if (!res.ok) throw new Error("Failed to load tasks");
      const data = await res.json();
      setTasks(data.tasks || []);
      setSystem(data.system || null);
    } catch {
      toast.error("Could not load your scheduled tasks");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please give this task a simple name");
      return;
    }
    setCreating(true);
    try {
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
      if (!res.ok) throw new Error("Failed to create task");
      toast.success("Task added to your schedule");
      setTitle("");
      setFilePath("");
      await loadData();
    } catch {
      toast.error("Could not add task");
    } finally {
      setCreating(false);
    }
  };

  const handleRunDueNow = async () => {
    setRunningCron(true);
    try {
      const res = await fetch("/api/cron/dispatch", { method: "POST" });
      const data = await res.json();
      toast.success(
        `Checked ${data.processed} task(s): ${data.completed} done, ${data.rescheduled} rescheduled`
      );
      await loadData();
    } catch {
      toast.error("Could not run tasks right now");
    } finally {
      setRunningCron(false);
    }
  };

  const handleRetry = async (id: string) => {
    await fetch("/api/scheduler", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "retry" }),
    });
    toast.success("Task queued to run again");
    await loadData();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/scheduler?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    toast.success("Task removed");
    await loadData();
  };

  return (
    <AppShell>
      <StudioPageFrame
        title="Schedule & Auto-Retry Queue"
        subtitle="Background tasks run every 5 minutes. Failed tasks wait and retry automatically."
        maxWidth="5xl"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadData}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Button size="sm" onClick={handleRunDueNow} disabled={runningCron}>
              <Play className="mr-2 h-4 w-4" />
              {runningCron ? "Running..." : "Run Waiting Tasks"}
            </Button>
          </div>
        }
      >
        <div className="space-y-6">

      {/* System Connection Status */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Server className={`h-5 w-5 ${system?.backendOnline ? "text-emerald-500" : "text-amber-500"}`} />
            <div>
              <p className="text-sm font-medium">Local Studio</p>
              <p className="text-xs text-muted-foreground">
                {system?.backendOnline ? "Connected & Ready" : "Offline (will retry later)"}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Cloud className={`h-5 w-5 ${system?.driveConnected ? "text-emerald-500" : "text-muted-foreground"}`} />
            <div>
              <p className="text-sm font-medium">Google Drive</p>
              <p className="text-xs text-muted-foreground">
                {system?.driveConnected ? "Connected for Storage" : "Connect in Settings"}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <CalendarClock className="h-5 w-5 text-primary" />
            <div>
              <p className="text-sm font-medium">Auto-Schedule</p>
              <p className="text-xs text-muted-foreground">
                {system?.cronSchedule || "Every 5 minutes"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add New Task */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add a New Task</CardTitle>
          <CardDescription>
            Choose what you want to do and where to save or publish it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-title">Task Name</Label>
              <Input
                id="task-title"
                placeholder="e.g. Upload my new reel to Drive"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-action">What should happen?</Label>
              <select
                id="task-action"
                value={taskType}
                onChange={(e) => setTaskType(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="upload_drive">Save Video to Google Drive</option>
                <option value="publish_social">Post Video to Social Media</option>
                <option value="sync_backend">Check & Sync Local Studio</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="storage-provider">Where to store?</Label>
              <select
                id="storage-provider"
                value={storageProvider}
                onChange={(e) => setStorageProvider(e.target.value as "drive" | "backend")}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="drive">Google Drive (Cloud)</option>
                <option value="backend">Local Studio (This PC)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="social-platform">Social Platform (Optional)</Label>
              <select
                id="social-platform"
                value={targetPlatform}
                onChange={(e) => setTargetPlatform(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="none">Don&apos;t post yet</option>
                <option value="youtube">YouTube Shorts</option>
                <option value="instagram">Instagram Reels</option>
                <option value="tiktok">TikTok</option>
              </select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="file-path">Video File Path (Optional)</Label>
              <Input
                id="file-path"
                placeholder="e.g. output/my_video.mp4"
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" disabled={creating}>
                <Plus className="mr-2 h-4 w-4" />
                {creating ? "Adding..." : "Add to Schedule"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Task List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your Tasks ({tasks.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No tasks scheduled yet. Add one above to get started.
            </p>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => {
                const badge = STATUS_LABELS[task.status] || STATUS_LABELS.pending;
                return (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {task.status === "completed" ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : task.status === "failed" ? (
                          <AlertTriangle className="h-4 w-4 text-destructive" />
                        ) : (
                          <HardDrive className="h-4 w-4 text-muted-foreground" />
                        )}
                        <span className="font-medium text-sm">{task.title}</span>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Storage: {task.storageProvider === "drive" ? "Google Drive" : "Local Studio"}
                        {task.targetPlatform !== "none" ? ` • Social: ${task.targetPlatform}` : ""}
                        {task.retryCount > 0 ? ` • Retries: ${task.retryCount}/${task.maxRetries}` : ""}
                      </p>
                      {task.lastError && (
                        <p className="text-xs text-amber-600 dark:text-amber-400">
                          Last note: {task.lastError}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {(task.status === "failed" || task.status === "rescheduled") && (
                        <Button variant="outline" size="sm" onClick={() => handleRetry(task.id)}>
                          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                          Retry
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(task.id)}>
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
        </div>
      </StudioPageFrame>
    </AppShell>
  );
}
