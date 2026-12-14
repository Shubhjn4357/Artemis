"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Layers,
  Pause,
  Play,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { getBackendRequestHeaders } from "@/lib/backend-url-client";

interface QueueJob {
  id: string;
  type: string;
  title?: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  progress?: number;
  message?: string;
  created_at: string;
}

interface QueueTelemetry {
  worker_status: "running" | "paused";
  is_paused: boolean;
  concurrency_limit: number;
  active_jobs_count: number;
  queued_jobs_count: number;
  completed_jobs_count: number;
  failed_jobs_count: number;
  current_job?: QueueJob | null;
  available_memory_mb: number;
  pressure_tier: string;
  recent_jobs?: QueueJob[];
}

let inflightTelemetryPromise: Promise<QueueTelemetry | null> | null = null;
let lastTelemetryFetchAt = 0;
let lastTelemetryValue: QueueTelemetry | null = null;

async function fetchQueueTelemetryShared(force = false): Promise<QueueTelemetry | null> {
  const now = Date.now();
  if (!force && lastTelemetryValue && now - lastTelemetryFetchAt < 1200) {
    return lastTelemetryValue;
  }
  if (inflightTelemetryPromise) {
    return inflightTelemetryPromise;
  }
  inflightTelemetryPromise = (async () => {
    try {
      const res = await fetch("/api/queue/status", {
        headers: getBackendRequestHeaders(),
        cache: "no-store",
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as QueueTelemetry;
      lastTelemetryValue = data;
      lastTelemetryFetchAt = Date.now();
      return data;
    } catch {
      return null;
    } finally {
      inflightTelemetryPromise = null;
    }
  })();
  return inflightTelemetryPromise;
}

export function QueueStatusBar({ compact = false }: { compact?: boolean }) {
  const [telemetry, setTelemetry] = useState<QueueTelemetry | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchStatus = useCallback(async (force = false) => {
    if (!force && typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    const data = await fetchQueueTelemetryShared(force);
    if (data) {
      setTelemetry(data);
    }
  }, []);

  useEffect(() => {
    const initTimer = setTimeout(() => void fetchStatus(), 0);
    return () => clearTimeout(initTimer);
  }, [fetchStatus]);

  const isActive = (telemetry?.active_jobs_count ?? 0) > 0;
  const isReachable = (telemetry as { backend_reachable?: boolean } | null)?.backend_reachable !== false;
  const intervalMs = isActive ? 2500 : isReachable ? 8000 : 15_000;

  useEffect(() => {
    const interval = setInterval(() => void fetchStatus(), intervalMs);
    return () => clearInterval(interval);
  }, [fetchStatus, intervalMs]);

  const togglePause = async () => {
    if (!telemetry) return;
    setLoading(true);
    try {
      const endpoint = telemetry.is_paused ? "/api/queue/resume" : "/api/queue/pause";
      const res = await fetch(endpoint, { method: "POST" });
      if (res.ok) {
        toast.success(telemetry.is_paused ? "Queue worker resumed" : "Queue worker paused");
        void fetchStatus(true);
      }
    } catch {
      toast.error("Failed to toggle queue worker");
    } finally {
      setLoading(false);
    }
  };

  const cancelJob = async (jobId: string) => {
    try {
      const res = await fetch(`/api/queue/jobs/${jobId}/cancel`, { method: "POST" });
      if (res.ok) {
        toast.success(`Job ${jobId.slice(0, 8)} cancelled`);
        void fetchStatus(true);
      }
    } catch {
      toast.error("Failed to cancel job");
    }
  };

  const clearCompleted = async () => {
    try {
      const res = await fetch("/api/queue/clear", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Cleared ${data.purged_count} completed jobs`);
        void fetchStatus(true);
      }
    } catch {
      toast.error("Failed to clear completed jobs");
    }
  };

  if (!telemetry) return null;

  const isRunning = (telemetry.active_jobs_count ?? 0) > 0;
  const isPaused = telemetry.is_paused;
  const tierColor =
    telemetry.pressure_tier === "CRITICAL"
      ? "text-rose-500"
      : telemetry.pressure_tier === "TIGHT"
      ? "text-amber-500"
      : "text-emerald-500";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center gap-2 rounded-lg border border-sidebar-border bg-background/80 px-2.5 py-1.5 text-xs font-medium backdrop-blur transition-all hover:bg-accent",
            isRunning && "border-emerald-500/50 shadow-sm shadow-emerald-500/10",
            compact ? "justify-center px-2" : "w-full justify-between"
          )}
          title="Inbuilt Queue Engine & Hardware Headroom"
        >
          <div className="flex items-center gap-2">
            <span className="relative flex size-2">
              {isRunning && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={cn(
                  "relative inline-flex size-2 rounded-full",
                  isPaused ? "bg-amber-400" : isRunning ? "bg-emerald-500" : "bg-zinc-400"
                )}
              />
            </span>
            {!compact && (
              <span className="font-semibold text-foreground">
                Queue: {isRunning ? "Processing" : isPaused ? "Paused" : "Idle"}
              </span>
            )}
          </div>

          {!compact && (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              {isRunning && (
                <Badge variant="outline" className="h-5 border-emerald-500/30 px-1.5 text-[10px] text-emerald-400">
                  {telemetry.active_jobs_count} run
                </Badge>
              )}
              {(telemetry.queued_jobs_count ?? 0) > 0 && (
                <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                  {telemetry.queued_jobs_count} queued
                </Badge>
              )}
              <span className={cn("text-[10px] font-mono", tierColor)}>
                {(telemetry.available_memory_mb / 1024).toFixed(1)}GB
              </span>
            </div>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="start" side="top" className="w-80 p-3 shadow-xl">
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b pb-2">
            <div className="flex items-center gap-2">
              <Layers className="size-4 text-brand" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Queue Engine
              </h4>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={togglePause}
                disabled={loading}
                title={isPaused ? "Resume worker" : "Pause worker"}
              >
                {isPaused ? <Play className="size-3.5 text-emerald-400" /> : <Pause className="size-3.5 text-amber-400" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-rose-400"
                onClick={clearCompleted}
                title="Clear completed jobs"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded border bg-accent/30 p-2">
              <span className="text-muted-foreground">Active / Queued</span>
              <p className="mt-0.5 font-bold text-foreground">
                {telemetry.active_jobs_count} / {telemetry.queued_jobs_count}
              </p>
            </div>
            <div className="rounded border bg-accent/30 p-2">
              <span className="text-muted-foreground">RAM Headroom</span>
              <p className={cn("mt-0.5 font-bold font-mono", tierColor)}>
                {(telemetry.available_memory_mb / 1024).toFixed(1)} GB ({telemetry.pressure_tier})
              </p>
            </div>
          </div>

          {telemetry.current_job && (
            <div className="rounded-md border border-emerald-500/20 bg-emerald-500/5 p-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-400 truncate max-w-[190px]">
                  {telemetry.current_job.title || telemetry.current_job.type}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {Math.round(telemetry.current_job.progress || 0)}%
                </span>
              </div>
              <Progress value={telemetry.current_job.progress || 0} className="mt-1.5 h-1.5 bg-emerald-950" />
              {telemetry.current_job.message && (
                <p className="mt-1 text-[10px] text-muted-foreground truncate">
                  {telemetry.current_job.message}
                </p>
              )}
            </div>
          )}

          <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase">
              Recent Queue Tasks
            </span>
            {(telemetry.recent_jobs ?? []).length === 0 ? (
              <p className="py-2 text-center text-xs text-muted-foreground">Queue is empty</p>
            ) : (
              (telemetry.recent_jobs ?? []).slice(0, 5).map((job) => (
                <div key={job.id} className="flex items-center justify-between rounded border bg-card px-2 py-1.5 text-xs">
                  <div className="min-w-0 flex-1 pr-2">
                    <p className="truncate font-medium text-foreground text-[11px]">
                      {job.title || job.type}
                    </p>
                    <span className="text-[10px] text-muted-foreground capitalize">
                      {job.status}
                    </span>
                  </div>
                  {job.status === "queued" && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-6 text-muted-foreground hover:text-rose-400"
                      onClick={() => cancelJob(job.id)}
                    >
                      <XCircle className="size-3.5" />
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
