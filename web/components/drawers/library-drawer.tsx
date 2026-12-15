"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Film, RefreshCw, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { backendFetch, getBackendUrl } from "@/lib/backend-url-client";
import { VideoProjectItem } from "@/lib/video-studio-types";
import { DrawerFrame } from "./drawer-frame";

interface LibraryDrawerProps {
  open: boolean;
  onPublishItem: (title: string, videoUrl: string) => void;
  onClose: () => void;
}

interface ClipSummary {
  id?: string;
  clip_id?: string;
  title?: string;
  hook_title?: string;
  filename?: string;
  video_url?: string;
  preview_url?: string;
  stream_url?: string;
  duration?: number;
  duration_seconds?: number;
}

export function LibraryDrawer({ open, onPublishItem, onClose }: LibraryDrawerProps) {
  const [projects, setProjects] = useState<VideoProjectItem[]>([]);
  const [clips, setClips] = useState<ClipSummary[]>([]);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        backendFetch("/api/video-projects"),
        backendFetch("/api/clips"),
      ]);
      if (pRes.ok) {
        const pj = (await pRes.json()) as { projects?: VideoProjectItem[] };
        setProjects(pj.projects ?? []);
      }
      if (cRes.ok) {
        const cj = (await cRes.json()) as { clips?: ClipSummary[] };
        setClips(cj.clips ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const kick = window.setTimeout(() => void loadLibrary(), 0);
    return () => window.clearTimeout(kick);
  }, [open, loadLibrary]);

  const deleteProject = async (id: string) => {
    try {
      const res = await backendFetch(`/api/video-projects/${id}`, { method: "DELETE" });
      if (res.ok) {
        setProjects((prev) => prev.filter((p) => p.id !== id));
        toast.success("Deleted project");
      }
    } catch {
      toast.error("Failed to delete project");
    }
  };

  const baseUrl = getBackendUrl().replace(/\/$/, "");

  return (
    <DrawerFrame
      open={open}
      title="My Videos & Clips"
      subtitle="All rendered C++20 3D productions and extracted source reels."
      onClose={onClose}
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-xs text-[#bcbcc2]">
            {projects.length} studio projects · {clips.length} rendered clips
          </span>
          <button
            type="button"
            onClick={loadLibrary}
            className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-xs text-[#dfdfe2] hover:text-[#ffdb86]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {activeVideoUrl && (
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-black">
            <video src={activeVideoUrl} controls autoPlay className="aspect-video w-full object-contain" />
          </div>
        )}

        {/* Studio Projects */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-medium uppercase tracking-wider text-[#9d9da6]">3D Studio Films</h3>
          {projects.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-black/25 p-4 text-xs text-[#888891]">
              No studio projects yet. Use &ldquo;Create Film&rdquo; to direct your first C++20 3D production.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {projects.map((p) => {
                const streamUrl = p.active_version_id
                  ? `${baseUrl}/api/video-projects/${p.id}/versions/${p.active_version_id}/stream`
                  : null;
                return (
                  <div key={p.id} className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#121216] p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#ffdb86]">
                        <span>{p.config.visual_style.template_id}</span>
                        <span className="uppercase text-[#a4a4ad]">{p.status}</span>
                      </div>
                      <h4 className="mt-1 truncate font-serif text-base text-[#faf8f2]">{p.title}</h4>
                      <p className="mt-1 line-clamp-2 text-xs text-[#9d9da6]">{p.prompt}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                      <div className="flex items-center gap-2">
                        {streamUrl && (
                          <>
                            <button
                              type="button"
                              onClick={() => setActiveVideoUrl(streamUrl)}
                              className="flex items-center gap-1 rounded-full bg-[#ffdb86] px-3 py-1 text-xs font-semibold text-[#1a1712] hover:bg-[#ffe5ac]"
                            >
                              <Film className="h-3 w-3" /> Play
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onPublishItem(
                                  p.title,
                                  streamUrl.startsWith("http") ? streamUrl : `${window.location.origin}${streamUrl}`,
                                )
                              }
                              className="rounded-full border border-white/15 px-2.5 py-1 text-xs text-[#dfdfe2] hover:text-[#ffdb86]"
                            >
                              <Share2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteProject(p.id)}
                        aria-label={`Delete ${p.title}`}
                        className="rounded-full p-1.5 text-[#9d9da6] hover:bg-red-500/15 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Extracted / Autopilot Clips */}
        {clips.length > 0 && (
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium uppercase tracking-wider text-[#9d9da6]">Rendered Pipeline Clips</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {clips.map((c, idx) => {
                const rawUrl = c.video_url || c.preview_url || c.stream_url || (c.filename ? `/api/media/${c.filename}` : "");
                const fullUrl = rawUrl ? `${baseUrl}${rawUrl}` : "";
                const dur = c.duration_seconds ?? c.duration;
                return (
                  <div key={c.id ?? c.clip_id ?? idx} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#121216] p-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#faf8f2]">{c.hook_title || c.title || c.filename || "Rendered Clip"}</div>
                      {typeof dur === "number" && (
                        <div className="text-xs text-[#9d9da6]">{dur.toFixed(1)}s</div>
                      )}
                    </div>
                    {fullUrl && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveVideoUrl(fullUrl)}
                          className="rounded-full bg-white/10 px-3 py-1 text-xs text-white hover:bg-[#ffdb86] hover:text-[#17171a]"
                        >
                          Watch
                        </button>
                        <a
                          href={fullUrl}
                          download
                          className="grid h-7 w-7 place-items-center rounded-full border border-white/15 text-[#dfdfe2] hover:text-[#ffdb86]"
                          aria-label="Download MP4"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </DrawerFrame>
  );
}
