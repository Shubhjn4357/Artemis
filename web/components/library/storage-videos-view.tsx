"use client";

import { useEffect, useState, useMemo } from "react";
import { Download, ExternalLink, HardDrive, Loader2, RefreshCw, Search, Trash2 } from "lucide-react";
import { Youtube } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { getApiBase } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ManualPublishDialog, type StorageVideo } from "./manual-publish-dialog";

export function StorageVideosView() {
  const [videos, setVideos] = useState<StorageVideo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState<"all" | "ready_to_upload" | "output">("all");
  const [activePublishVideo, setActivePublishVideo] = useState<StorageVideo | null>(null);
  const [deletingPath, setDeletingPath] = useState<string | null>(null);
  const [cleaningUp, setCleaningUp] = useState(false);

  const handleCleanupOld = async () => {
    setCleaningUp(true);
    try {
      const res = await fetch(`${getApiBase()}/system/retention/cleanup`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { deleted_files?: number; freed_mb?: number; detail?: string };
      if (!res.ok) throw new Error(data.detail || "Cleanup failed");
      toast.success(`Auto-cleanup finished: removed ${data.deleted_files ?? 0} expired files (${data.freed_mb ?? 0} MB freed).`);
      await fetchVideos();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not clean expired assets");
    } finally {
      setCleaningUp(false);
    }
  };

  const handleDelete = async (vid: StorageVideo) => {
    setDeletingPath(vid.path);
    try {
      const res = await fetch(
        `${getApiBase()}/library/videos?path=${encodeURIComponent(vid.path)}&filename=${encodeURIComponent(vid.filename)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || err.error || "Failed to delete video");
      }
      setVideos((prev) => prev.filter((item) => item.path !== vid.path));
      toast.success(`Deleted ${vid.filename}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete video");
    } finally {
      setDeletingPath(null);
    }
  };

  const fetchVideos = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${getApiBase()}/library/videos`);
      if (res.ok) {
        const data = await res.json();
        setVideos(data.videos || []);
      } else {
        toast.error("Failed to fetch storage videos");
      }
    } catch {
      toast.error("Network error fetching video library");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, []);

  const filteredVideos = useMemo(() => {
    return videos.filter((v) => {
      const matchesSearch =
        !search.trim() ||
        v.title.toLowerCase().includes(search.toLowerCase()) ||
        v.filename.toLowerCase().includes(search.toLowerCase());
      const matchesLocation = locationFilter === "all" || v.location === locationFilter;
      return matchesSearch && matchesLocation;
    });
  }, [videos, search, locationFilter]);

  return (
    <div className="space-y-6">
      {/* Search & Location Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rendered videos..."
            className="h-9 rounded-lg pl-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setLocationFilter("all")}
            className={cn(
              "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors",
              locationFilter === "all"
                ? "border-foreground bg-foreground text-background"
                : "bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            All Videos <span className="opacity-70 tabular-nums">({videos.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setLocationFilter("ready_to_upload")}
            className={cn(
              "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors",
              locationFilter === "ready_to_upload"
                ? "border-emerald-500 bg-emerald-500 text-white"
                : "bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            Ready to Upload
          </button>
          <button
            type="button"
            onClick={() => setLocationFilter("output")}
            className={cn(
              "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors",
              locationFilter === "output"
                ? "border-foreground bg-foreground text-background"
                : "bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            Output Archive
          </button>
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => void fetchVideos()}>
            <RefreshCw className={cn("size-3.5 mr-1", isLoading && "animate-spin")} />
            Refresh
          </Button>
          <Button type="button" variant="outline" size="sm" className="h-8 text-xs" disabled={cleaningUp} onClick={() => void handleCleanupOld()}>
            {cleaningUp ? <Loader2 className="size-3.5 mr-1 animate-spin" /> : <Trash2 className="size-3.5 mr-1" />}
            Clean &gt;48h
          </Button>
        </div>
      </div>

      {/* Videos Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="aspect-[9/14] rounded-2xl" />
          ))}
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed p-12 text-center">
          <HardDrive className="size-10 text-muted-foreground/50 mb-3" />
          <h3 className="text-sm font-semibold">No storage videos found</h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Rendered shorts from the Autonomous Sniper and Studio Editor will appear here ready for 1-click publishing.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredVideos.map((vid) => (
            <div
              key={vid.path}
              className="group flex flex-col justify-between overflow-hidden rounded-2xl border bg-card/60 transition-all duration-150 hover:border-border hover:shadow-md"
            >
              {/* Video Preview or Poster */}
              <div className="relative aspect-[9/13] w-full overflow-hidden bg-black/80">
                <video
                  src={vid.video_url}
                  preload="metadata"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

                {/* Badges on preview */}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span className="rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                    {vid.size_mb} MB
                  </span>
                  {typeof vid.hours_remaining === "number" && (
                    <span className="rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-medium text-amber-200 backdrop-blur">
                      {vid.hours_remaining > 0 ? `${vid.hours_remaining}h left` : "Expiring"}
                    </span>
                  )}
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[10px] font-semibold backdrop-blur",
                      vid.location === "ready_to_upload"
                        ? "bg-emerald-500/80 text-white"
                        : "bg-sky-500/80 text-white"
                    )}
                  >
                    {vid.location === "ready_to_upload" ? "Ready to Publish" : "Stored"}
                  </span>
                </div>

                {/* Title overlay at bottom of video */}
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <p className="font-semibold text-xs text-white line-clamp-2 leading-snug">
                    {vid.title}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="p-3 space-y-2">
                <Button
                  size="sm"
                  onClick={() => setActivePublishVideo(vid)}
                  className="w-full gap-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm"
                >
                  <Youtube className="size-3.5" />
                  Manual Publish (YouTube Studio)
                </Button>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="flex-1 h-8 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <a href={vid.video_url} target="_blank" rel="noreferrer">
                      <ExternalLink className="size-3 mr-1" /> Preview
                    </a>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="flex-1 h-8 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <a href={vid.video_url} download={vid.filename}>
                      <Download className="size-3 mr-1" /> Save MP4
                    </a>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={deletingPath === vid.path}
                    aria-label={`Delete ${vid.title}`}
                    onClick={() => void handleDelete(vid)}
                    className="size-8 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    {deletingPath === vid.path ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Manual Publish Modal */}
      <ManualPublishDialog
        video={activePublishVideo}
        open={!!activePublishVideo}
        onOpenChange={(open) => !open && setActivePublishVideo(null)}
      />
    </div>
  );
}
