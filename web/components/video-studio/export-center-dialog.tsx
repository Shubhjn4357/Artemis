"use client";

import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ExportJobItem } from "@/lib/video-studio-types";

interface ExportCenterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  versionId: string;
}

export function ExportCenterDialog({
  open,
  onOpenChange,
  projectId,
  versionId,
}: ExportCenterDialogProps) {
  const [format, setFormat] = useState<"mp4" | "hevc" | "webm" | "mp3" | "srt" | "vtt">("mp4");
  const [resolution, setResolution] = useState<"480p" | "720p" | "1080p" | "1440p">("1080p");
  const [job, setJob] = useState<ExportJobItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!job || job.status === "completed" || job.status === "failed") return;
    const id = setInterval(async () => {
      try {
        const res = await fetch(`/api/export-jobs/${job.id}`, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { export_job?: ExportJobItem };
          if (data.export_job) setJob(data.export_job);
        } else {
          const err = (await res.json().catch(() => ({}))) as { detail?: string; error?: string };
          setErrorMsg(err.detail || err.error || `Export check failed (${res.status})`);
        }
      } catch {
        // retry next tick
      }
    }, 1500);
    return () => clearInterval(id);
  }, [job]);

  const startExport = async () => {
    setSubmitting(true);
    setJob(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/video-projects/${projectId}/exports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version_id: versionId, format, resolution, fps: 30 }),
      });
      const data = (await res.json().catch(() => ({}))) as { export_job?: ExportJobItem; detail?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(data.detail || data.error || `Export failed (${res.status})`);
        return;
      }
      if (data.export_job) setJob(data.export_job);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not start export.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card text-card-foreground border-border sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export Center</DialogTitle>
          <DialogDescription>
            Export this version into multiple resolutions or subtitle/audio files without re-running AI generation.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Format</Label>
            <Select value={format} onValueChange={(v) => setFormat(v as typeof format)}>
              <SelectTrigger className="bg-background border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mp4">MP4 (H.264 — Universal)</SelectItem>
                <SelectItem value="hevc">MP4 (H.265 / HEVC)</SelectItem>
                <SelectItem value="webm">WebM (VP9)</SelectItem>
                <SelectItem value="mp3">Audio Only (MP3 192k)</SelectItem>
                <SelectItem value="srt">Subtitles (SRT)</SelectItem>
                <SelectItem value="vtt">Subtitles (VTT)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {["mp4", "hevc", "webm"].includes(format) && (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Resolution</Label>
              <Select value={resolution} onValueChange={(v) => setResolution(v as typeof resolution)}>
                <SelectTrigger className="bg-background border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="480p">480p (Fast / Light)</SelectItem>
                  <SelectItem value="720p">720p (HD)</SelectItem>
                  <SelectItem value="1080p">1080p (Full HD)</SelectItem>
                  <SelectItem value="1440p">1440p (Upscaled QHD)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              {errorMsg}
            </div>
          )}

          {job && (
            <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-foreground">
                  Status: {job.asset_deleted ? "expired (auto-cleaned >48h)" : job.status}
                </span>
                {job.status === "running" && <Loader2 className="size-3.5 animate-spin text-primary" />}
              </div>
              {job.status === "failed" && <p className="text-destructive">{job.error_detail}</p>}
              {job.status === "completed" && !job.asset_deleted && job.download_url && (
                <a
                  href={job.download_url}
                  download
                  className="inline-flex items-center gap-1.5 font-semibold text-primary underline underline-offset-4"
                >
                  <Download className="size-3.5" />
                  Download {format.toUpperCase()} File
                </a>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button type="button" disabled={submitting || job?.status === "running"} onClick={startExport}>
            {submitting || job?.status === "running" ? "Exporting..." : "Start Export"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
