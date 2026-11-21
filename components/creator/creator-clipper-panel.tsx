"use client";

import React, { useState } from "react";
import { Link2, Loader2, Sparkles, Upload, Video, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiBase } from "@/lib/api";

interface Props {
  onTaskStarted?: (taskId: string) => void;
}

export function CreatorClipperPanel({ onTaskStarted }: Props) {
  const [url, setUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);

  const handleStartClipper = async () => {
    if (!url.trim()) {
      toast.error("Please enter a YouTube, Twitch, or Kick URL.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${getApiBase()}/pipeline/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input_source: url.trim(),
          style: "hormozi",
          aspect: "9:16",
          reframe: true,
          reframe_mode: "cupoftrending",
          extract_shorts: true,
          top_k: 5,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to start AI clipping pipeline");
      }

      const data = await res.json();
      const newId = data.task_id || data.job_id || "clip_task";
      setTaskId(newId);
      onTaskStarted?.(newId);
      toast.success("AI Viral Clipping pipeline started!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error initiating clipping pipeline");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border bg-card/60 p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-purple-500/10 text-purple-400">
            <Video className="size-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold">AI Video Ingest & Viral Clipping</h3>
            <p className="text-xs text-muted-foreground">
              Paste any long-form video URL to extract 9:16 Shorts with Hormozi subtitles
            </p>
          </div>
        </div>
        <span className="hidden sm:inline-flex rounded-full bg-purple-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-purple-400 border border-purple-500/20">
          Auto Reframe 9:16
        </span>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste YouTube, Twitch, or Kick URL (e.g. https://youtube.com/watch?v=...)"
            disabled={isSubmitting}
            className="h-10 pl-9 text-xs"
          />
        </div>
        <Button
          onClick={handleStartClipper}
          disabled={isSubmitting || !url.trim()}
          className="h-10 gap-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs shrink-0"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-3.5 animate-spin" /> Analyzing Video...
            </>
          ) : (
            <>
              <Sparkles className="size-3.5" /> Start AI Clipping
            </>
          )}
        </Button>
      </div>

      {taskId && (
        <div className="flex items-center justify-between rounded-xl bg-purple-950/20 p-3 border border-purple-500/20 text-xs">
          <div className="flex items-center gap-2 text-purple-300">
            <Zap className="size-4 text-purple-400" />
            <span>Pipeline active (Task: <code>{taskId}</code>). Highlights will appear in the Vault below.</span>
          </div>
        </div>
      )}
    </div>
  );
}
