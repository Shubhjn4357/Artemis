"use client";

import React, { useRef, useState } from "react";
import { Check, FileVideo, Film, Link2, Loader2, Sparkles, Upload, Video, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getApiBase } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Props {
  onTaskStarted?: (taskId: string) => void;
}

const STYLES = [
  { id: "hormozi", name: "Hormozi", desc: "High-contrast yellow word highlight" },
  { id: "minimal", name: "Minimal", desc: "Clean white centered typography" },
  { id: "cinema", name: "Cinema", desc: "Dark backdrop box with sharp contrast" },
  { id: "karaoke", name: "Karaoke", desc: "Word-by-word bouncing highlight" },
];

export function CreatorClipperPanel({ onTaskStarted }: Props) {
  const [url, setUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedStyle, setSelectedStyle] = useState("hormozi");
  const [reelsCount, setReelsCount] = useState(5);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setUrl("");
      toast.success(`Selected local video: ${file.name} (${Math.round(file.size / (1024 * 1024))} MB)`);
    }
  };

  const handleStartClipper = async () => {
    if (!url.trim() && !selectedFile) {
      toast.error("Please enter a video URL or select a local video file.");
      return;
    }

    setIsSubmitting(true);
    try {
      let sourceInput = url.trim();

      // If local file is selected, upload it first to the backend media staging
      if (selectedFile) {
        const formData = new FormData();
        formData.append("file", selectedFile);
        const upRes = await fetch(`${getApiBase()}/media/upload`, {
          method: "POST",
          body: formData,
        });
        if (!upRes.ok) throw new Error("Failed to upload local video file");
        const upData = await upRes.json();
        sourceInput = upData.path || upData.filename || selectedFile.name;
      }

      const res = await fetch(`${getApiBase()}/pipeline/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input_source: sourceInput,
          style: selectedStyle,
          aspect: "9:16",
          reframe: true,
          reframe_mode: "cupoftrending",
          extract_shorts: true,
          top_k: reelsCount,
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
              Paste any URL or upload local video to extract 9:16 Shorts with animated subtitles
            </p>
          </div>
        </div>
        <span className="hidden sm:inline-flex rounded-full bg-purple-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-purple-400 border border-purple-500/20">
          Auto Reframe 9:16
        </span>
      </div>

      {/* Input Options: URL or File */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setSelectedFile(null);
            }}
            placeholder={selectedFile ? `Using local file: ${selectedFile.name}` : "Paste YouTube, Twitch, or Kick URL..."}
            disabled={isSubmitting}
            className="h-10 pl-9 text-xs"
          />
        </div>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="video/mp4,video/quicktime,video/x-matroska"
          className="hidden"
        />

        <Button
          variant="outline"
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isSubmitting}
          className="h-10 text-xs gap-1.5 shrink-0"
        >
          <Upload className="size-3.5" />
          {selectedFile ? "Change File" : "Upload MP4"}
        </Button>

        <Button
          onClick={handleStartClipper}
          disabled={isSubmitting || (!url.trim() && !selectedFile)}
          className="h-10 gap-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs shrink-0"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-3.5 animate-spin" /> Processing Video...
            </>
          ) : (
            <>
              <Sparkles className="size-3.5" /> Start AI Clipping
            </>
          )}
        </Button>
      </div>

      {/* Subtitle Style & Reels Count Selector */}
      <div className="grid gap-3 sm:grid-cols-2 pt-1 border-t border-border/40">
        <div className="space-y-1.5">
          <Label className="text-[11px] text-muted-foreground font-medium">Subtitle Preset</Label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedStyle(st.id)}
                className={cn(
                  "flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all text-left",
                  selectedStyle === st.id
                    ? "border-purple-500 bg-purple-500/10 text-purple-300"
                    : "border-border/60 hover:bg-muted/40 text-muted-foreground"
                )}
              >
                <span>{st.name}</span>
                {selectedStyle === st.id && <Check className="size-3 text-purple-400" />}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-[11px] text-muted-foreground font-medium">Extract Highlights</Label>
          <div className="flex items-center gap-1.5">
            {[3, 5, 10].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setReelsCount(num)}
                className={cn(
                  "flex-1 rounded-lg border py-1.5 text-xs font-semibold transition-all",
                  reelsCount === num
                    ? "border-purple-500 bg-purple-500/10 text-purple-300"
                    : "border-border/60 hover:bg-muted/40 text-muted-foreground"
                )}
              >
                {num} Shorts
              </button>
            ))}
          </div>
        </div>
      </div>

      {taskId && (
        <div className="flex items-center justify-between rounded-xl bg-purple-950/20 p-3 border border-purple-500/20 text-xs">
          <div className="flex items-center gap-2 text-purple-300">
            <Zap className="size-4 text-purple-400" />
            <span>Pipeline active (Task: <code>{taskId}</code>). Highlights will appear in the Production Vault below.</span>
          </div>
        </div>
      )}
    </div>
  );
}
