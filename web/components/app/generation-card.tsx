"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, Check, Download, Loader2, Trash2 } from "lucide-react";
import { ClipCover, ScoreRing } from "@/components/app/clip-cover";
import { StatusBadge, ACTIVE_TASK_STATUSES } from "@/components/app/status-badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { VIDEO_SOURCE_LABELS, VideoSourceIcon, videoSourceKind } from "@/components/video-source-icon";
import { coverClipUrl, timeAgoLabel, type GenerationSummary } from "@/lib/generations";
import { cn } from "@/lib/utils";
import { SCORED, taskWorkflow } from "@/lib/workflows";

interface GenerationCardProps {
  generation: GenerationSummary;
  showStatus?: boolean;
  selected?: boolean;
  onToggle?: () => void;
  selectionDisabled?: boolean;
  className?: string;
  onDeleted?: (id: string) => void;
}

export function GenerationCard({
  generation,
  selected,
  onToggle,
  selectionDisabled,
  showStatus,
  className,
  onDeleted,
}: GenerationCardProps) {
  const t = useTranslations("library");
  const locale = useLocale();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);

  const active = ACTIVE_TASK_STATUSES.includes(generation.status);
  const failed = generation.status === "error";
  const completed = generation.status === "completed";
  const selectable = Boolean(onToggle);
  const source = videoSourceKind(generation.source_type);
  const workflow = taskWorkflow(generation);
  const outputs = workflow === "highlights"
    ? t("card.clips", { count: generation.clips_count })
    : t(`card.workflow.${workflow}`, { count: generation.part_count ?? generation.clips_count });

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(generation.id)}`, { method: "DELETE" });
      if (res.ok) {
        setIsDeleted(true);
        onDeleted?.(generation.id);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("generation-deleted", { detail: { id: generation.id } }));
        }
      }
    } catch (e) {
      console.error("Failed to delete project:", e);
    } finally {
      setIsDeleting(false);
      setShowDeleteModal(false);
    }
  };

  if (isDeleted) {
    return null;
  }

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const clipsRes = await fetch(`/api/tasks/${encodeURIComponent(generation.id)}/clips`);
      if (clipsRes.ok) {
        const data = await clipsRes.json();
        const clips = data.clips || [];
        if (clips.length > 0) {
          const first = clips[0];
          const dlUrl = `/api/media/download?path=${encodeURIComponent(first.path || first.video_url || first.filename)}`;
          const a = document.createElement("a");
          a.href = dlUrl;
          a.download = first.filename || `${generation.source_title}.mp4`;
          document.body.appendChild(a);
          a.click();
          a.remove();
        } else {
          window.location.href = `/tasks/${generation.id}`;
        }
      }
    } catch {
      window.location.href = `/tasks/${generation.id}`;
    } finally {
      setIsDownloading(false);
      setShowDownloadModal(false);
    }
  };

  return (
    <>
      <div className={cn("group relative", className)}>
        <Link
          href={`/tasks/${generation.id}`}
          className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <ClipCover
            src={coverClipUrl(generation)}
            className={cn(
              "aspect-[3/4] rounded-xl ring-1 ring-black/5 transition-all duration-200 group-hover:shadow-lg group-hover:ring-black/10",
              selected && "ring-2 ring-foreground",
            )}
          >
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/20" />
            {active && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-3 text-center bg-stone-950/75 text-white backdrop-blur-xs">
                <Loader2 className="size-5 animate-spin text-brand" aria-hidden />
                <span className="text-xs font-semibold leading-tight line-clamp-2">
                  {generation.progress_message || (generation.status === "queued" ? t("card.queued") : t("card.finding"))}
                </span>
                {typeof generation.progress === "number" && (
                  <div className="w-full max-w-[120px] space-y-1 mt-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                      <div
                        className="h-full bg-brand transition-all duration-300 rounded-full"
                        style={{ width: `${Math.max(5, Math.min(100, generation.progress))}%` }}
                      />
                    </div>
                    <span className="text-[10px] tabular-nums font-mono text-white/80">
                      {Math.round(generation.progress)}%
                    </span>
                  </div>
                )}
              </div>
            )}
            {failed && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-stone-950/70 text-white">
                <AlertTriangle className="size-5 text-amber-300" aria-hidden />
                <span className="text-xs font-medium">{t("card.needsAttention")}</span>
              </div>
            )}
            {SCORED.has(workflow) && generation.top_virality_score ? (
              <div className="absolute right-2 top-2 rounded-full bg-black/55 text-white backdrop-blur">
                <ScoreRing score={generation.top_virality_score} size={34} />
              </div>
            ) : null}
            <div className="absolute inset-x-3 bottom-2.5 flex items-center justify-between text-[11px] font-medium text-white/90">
              <span className="flex items-center gap-1.5">
                <VideoSourceIcon source={source} className="size-3.5" aria-hidden />
                {source === "upload" ? t("card.upload") : VIDEO_SOURCE_LABELS[source]}
              </span>
              {generation.clips_count > 0 && <span className="tabular-nums">{outputs}</span>}
            </div>
          </ClipCover>
          <div className="mt-2.5 space-y-1 px-0.5">
            <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{generation.source_title}</h3>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{timeAgoLabel(generation.created_at, locale)}</span>
              {(showStatus || generation.status !== "completed") && <StatusBadge status={generation.status} />}
            </div>
          </div>
        </Link>

        {selectable && (
          <button
            type="button"
            role="checkbox"
            aria-checked={Boolean(selected)}
            aria-label={selected ? t("card.deselect", { title: generation.source_title }) : t("card.select", { title: generation.source_title })}
            disabled={selectionDisabled}
            onClick={onToggle}
            className={cn(
              "absolute left-1 top-1 z-10 flex size-10 items-center justify-center rounded-lg transition-opacity",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/40",
              selected ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100",
              "disabled:cursor-not-allowed disabled:opacity-40",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "flex size-6 items-center justify-center rounded-[7px] border-2 border-white shadow-[0_1px_3px_rgba(0,0,0,0.45)]",
                selected ? "bg-white text-stone-950" : "bg-black",
              )}
            >
              <Check className={cn("size-3.5", selected ? "opacity-100" : "opacity-0")} strokeWidth={3} />
            </span>
          </button>
        )}

        <div className="absolute right-1 top-1 z-10 flex items-center gap-1 opacity-0 transition-opacity md:group-hover:opacity-100 focus-within:opacity-100">
          {completed && (
            <button
              type="button"
              title="Download clip"
              aria-label="Download clip"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowDownloadModal(true);
              }}
              className="flex size-8 items-center justify-center rounded-lg bg-black/60 text-white/80 transition-colors hover:bg-emerald-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <Download className="size-3.5" />
            </button>
          )}

          <button
            type="button"
            title="Delete task and files"
            aria-label="Delete task and files"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowDeleteModal(true);
            }}
            className="flex size-8 items-center justify-center rounded-lg bg-black/60 text-white/80 transition-colors hover:bg-rose-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>

      <AlertDialog open={showDownloadModal} onOpenChange={setShowDownloadModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Download Video Clip</AlertDialogTitle>
            <AlertDialogDescription>
              Download the generated high-retention video short for &ldquo;{generation.source_title}&rdquo; directly to your computer?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDownloading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleDownload();
              }}
              disabled={isDownloading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {isDownloading ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Download className="mr-2 size-4" />}
              Download MP4
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project &amp; Media</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &ldquo;{generation.source_title}&rdquo;? All associated clips, audio files, and exports will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleDelete();
              }}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            >
              {isDeleting ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Trash2 className="mr-2 size-4" />}
              Delete Project
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
