"use client";

import { useState } from "react";
import { Check, CheckCircle2, Copy, ExternalLink, Loader2 } from "lucide-react";
import { Youtube } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getApiBase } from "@/lib/api";

export interface StorageVideo {
  id: string;
  filename: string;
  path: string;
  size_mb: number;
  title: string;
  description: string;
  tags: string[];
  thumbnail_url?: string | null;
  video_url: string;
  location: string;
  status: string;
  modified_at: string;
  expires_at?: string;
  hours_remaining?: number;
}

interface Props {
  video: StorageVideo | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ManualPublishDialog({ video, open, onOpenChange }: Props) {
  const [title, setTitle] = useState(video?.title || "");
  const [description, setDescription] = useState(video?.description || "");
  const [tags, setTags] = useState(video?.tags?.join(", ") || "");
  const [isLaunching, setIsLaunching] = useState(false);
  const [statusStep, setStatusStep] = useState<string | null>(null);
  const [isReadyInBrowser, setIsReadyInBrowser] = useState(false);

  // Sync state when video prop changes
  const prevId = video?.id;
  const [syncedId, setSyncedId] = useState(prevId);
  if (prevId !== syncedId) {
    setSyncedId(prevId);
    setTitle(video?.title || "");
    setDescription(video?.description || "");
    setTags(video?.tags?.join(", ") || "");
    setIsLaunching(false);
    setStatusStep(null);
    setIsReadyInBrowser(false);
  }

  if (!video) return null;

  const handleLaunch = async () => {
    setIsLaunching(true);
    setStatusStep("Launching Chrome browser session...");
    setIsReadyInBrowser(false);

    try {
      const res = await fetch(`${getApiBase()}/library/manual-publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          video_path: video.path,
          title: title.trim() || video.title,
          description: description.trim() || video.description,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to start YouTube Studio assistant");
      }

      const data = await res.json();
      const jobId = data.job_id;

      // Poll status until ready or error
      const pollInterval = setInterval(async () => {
        try {
          const pollRes = await fetch(`${getApiBase()}/library/manual-publish/status/${jobId}`);
          if (pollRes.ok) {
            const job = await pollRes.json();
            if (job.step) setStatusStep(job.step);
            if (job.status === "ready_for_manual_publish") {
              clearInterval(pollInterval);
              setIsLaunching(false);
              setIsReadyInBrowser(true);
              toast.success("YouTube Studio opened with details filled! Review & click Publish in Chrome.");
            } else if (job.status === "failed") {
              clearInterval(pollInterval);
              setIsLaunching(false);
              toast.error(job.error || "Assistant encountered an error.");
            }
          }
        } catch {
          // Ignore transient poll drops
        }
      }, 1500);

      // Failsafe timeout after 2 minutes
      setTimeout(() => clearInterval(pollInterval), 120000);
    } catch (err) {
      setIsLaunching(false);
      setStatusStep(null);
      toast.error(err instanceof Error ? err.message : "Failed to launch YouTube Studio assistant");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="flex size-7 items-center justify-center rounded-lg bg-red-500/10 text-red-500">
              <Youtube className="size-4" />
            </span>
            Manual Publish to YouTube Studio
          </DialogTitle>
          <DialogDescription className="text-xs">
            The assistant opens YouTube Studio in genuine Chrome, attaches this video from storage, and auto-fills all metadata.
            You only need to review and click <strong className="text-foreground">Publish</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* File summary pill with 1-click path copy */}
          <div className="flex items-center justify-between rounded-lg bg-muted/40 p-3 text-xs border">
            <div className="truncate pr-2">
              <p className="font-semibold truncate">{video.filename}</p>
              <p className="text-[11px] text-muted-foreground">{video.size_mb} MB · Stored in {video.location}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                type="button"
                className="h-7 text-[11px] gap-1 px-2"
                onClick={() => {
                  navigator.clipboard.writeText(video.path);
                  toast.success("File path copied! In YouTube upload picker, press Ctrl+V to select.");
                }}
              >
                <Copy className="size-3" /> Copy Path
              </Button>
              <span className="rounded bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-500">
                Ready
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Short Title (Auto-Formatted)</Label>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(title);
                  toast.success("Title copied to clipboard!");
                }}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
              >
                <Copy className="size-3" /> Copy
              </button>
            </div>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isLaunching}
              className="h-9 text-xs"
              placeholder="Title for YouTube Short"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Description & Hashtags</Label>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(description);
                  toast.success("Description copied to clipboard!");
                }}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
              >
                <Copy className="size-3" /> Copy
              </button>
            </div>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isLaunching}
              rows={4}
              className="text-xs leading-relaxed"
              placeholder="Caption and hashtags"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Tags (comma-separated)</Label>
            <Input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              disabled={isLaunching}
              className="h-9 text-xs"
              placeholder="Shorts, Gaming, Viral"
            />
          </div>

          {/* Assistant Live Step Progress */}
          {(isLaunching || isReadyInBrowser) && (
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-xs">
              <div className="flex items-center gap-2">
                {isLaunching ? (
                  <Loader2 className="size-4 animate-spin text-red-500" />
                ) : (
                  <CheckCircle2 className="size-4 text-emerald-500" />
                )}
                <span className="font-medium text-foreground">
                  {isReadyInBrowser ? "YouTube Studio Form Filled!" : statusStep || "Processing..."}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {isReadyInBrowser
                  ? "Look at the open Chrome window: Title, Description, and Audience are set. Click Publish to release!"
                  : "Chrome is launching. Please keep the window visible while video is attached."}
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2 sm:justify-between items-stretch sm:items-center pt-2">
          <Button
            variant="default"
            size="sm"
            type="button"
            className="gap-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-950 font-medium"
            onClick={() => {
              navigator.clipboard.writeText(title);
              window.open("https://studio.youtube.com", "_blank");
              toast.success("Title copied! YouTube Studio opened in your active Chrome.");
            }}
          >
            <ExternalLink className="size-3.5 text-red-500" /> Open in My Chrome Tab
          </Button>

          <div className="flex items-center gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={isLaunching}>
              Close
            </Button>
            <Button
              size="sm"
              onClick={handleLaunch}
              disabled={isLaunching}
              className="gap-2 bg-red-600 hover:bg-red-700 text-white font-medium"
            >
              {isLaunching ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" /> Auto-Filling...
                </>
              ) : isReadyInBrowser ? (
                <>
                  <Check className="size-3.5" /> Re-open Chrome Assistant
                </>
              ) : (
                <>
                  <Youtube className="size-3.5" /> Launch Chrome Assistant Window
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
