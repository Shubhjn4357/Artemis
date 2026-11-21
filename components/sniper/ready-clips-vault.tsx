"use client";

import React, { useState } from "react";
import { Film, Upload, Download, Play, CheckCircle2, Sparkles, Filter } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ReadyClip } from "./use-sniper-state";

interface ReadyClipsVaultProps {
  clips: ReadyClip[];
  onOpenUploadDialog: (clip: ReadyClip) => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export function ReadyClipsVault({
  clips,
  onOpenUploadDialog,
  onRefresh,
  isLoading,
}: ReadyClipsVaultProps) {
  const [filterType, setFilterType] = useState<"all" | "short" | "long_episode">("all");
  const [activePreviewUrl, setActivePreviewUrl] = useState<string | null>(null);

  const filteredClips = clips.filter((c) => {
    if (filterType === "all") return true;
    return c.type === filterType;
  });

  return (
    <Card className="border-border/60 bg-card/60 backdrop-blur-md shadow-xl">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <Film className="size-5 text-amber-400" />
              Production Vault & Upload Staging
            </CardTitle>
            <CardDescription>
              Rendered clips with 192k AAC stereo audio, mobile-safe safe zones, and zero-quota publishing.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-border/60 p-0.5 bg-background/60">
              <Button
                size="sm"
                variant={filterType === "all" ? "default" : "ghost"}
                onClick={() => setFilterType("all")}
                className="h-7 text-xs px-2.5 font-medium"
              >
                All ({clips.length})
              </Button>
              <Button
                size="sm"
                variant={filterType === "short" ? "default" : "ghost"}
                onClick={() => setFilterType("short")}
                className="h-7 text-xs px-2.5 font-medium"
              >
                Shorts
              </Button>
              <Button
                size="sm"
                variant={filterType === "long_episode" ? "default" : "ghost"}
                onClick={() => setFilterType("long_episode")}
                className="h-7 text-xs px-2.5 font-medium"
              >
                Long Episodes
              </Button>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={onRefresh}
              disabled={isLoading}
              className="h-8 text-xs font-semibold"
            >
              Refresh
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {activePreviewUrl && (
          <div className="mb-4 p-3 rounded-xl bg-black border border-zinc-800 flex flex-col items-center">
            <div className="w-full flex justify-between items-center mb-2 px-1">
              <span className="text-xs font-semibold text-zinc-300">Live Video Preview</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setActivePreviewUrl(null)}
                className="h-6 text-xs text-zinc-400 hover:text-white"
              >
                Close Preview
              </Button>
            </div>
            <video
              src={activePreviewUrl}
              controls
              autoPlay
              className="max-h-[360px] rounded-lg shadow-lg border border-zinc-700"
            />
          </div>
        )}

        {filteredClips.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground border border-dashed rounded-xl border-border/60">
            <Film className="size-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm font-medium">No rendered videos matching filter.</p>
            <p className="text-xs">Trigger a live stream snipe above to generate viral cuts.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredClips.map((clip) => {
              const isLong = clip.type === "long_episode";
              return (
                <div
                  key={clip.filename}
                  className="rounded-xl border border-border/80 bg-background/80 hover:border-primary/50 transition-all p-3.5 flex flex-col justify-between shadow-sm group"
                >
                  <div>
                    <div className="relative aspect-video rounded-lg overflow-hidden bg-black/80 mb-3 border border-border/40 flex items-center justify-center">
                      {clip.thumbnail_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={clip.thumbnail_url}
                          alt={clip.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-zinc-500">
                          <Film className="size-8 mb-1" />
                          <span className="text-[10px] font-mono">1080x1920 MP4</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setActivePreviewUrl(clip.video_url)}
                        className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                        aria-label="Play video preview"
                      >
                        <div className="size-10 rounded-full bg-primary/90 flex items-center justify-center shadow-lg">
                          <Play className="size-5 fill-current ml-0.5" />
                        </div>
                      </button>

                      <div className="absolute top-2 left-2 flex gap-1">
                        <Badge
                          variant={isLong ? "secondary" : "default"}
                          className="text-[10px] py-0 px-1.5 font-bold uppercase tracking-wider"
                        >
                          {isLong ? "16:9 Long Episode" : "9:16 Viral Short"}
                        </Badge>
                      </div>

                      <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-zinc-300">
                        {clip.size_mb} MB
                      </div>
                    </div>

                    <h4 className="font-bold text-sm text-foreground line-clamp-2 mb-1" title={clip.title}>
                      {clip.title}
                    </h4>

                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground mb-3 font-medium">
                      <span className="text-primary font-semibold">{clip.streamer}</span>
                      <span>•</span>
                      <span>Dual HLS 192k AAC</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/40">
                    <Button
                      size="sm"
                      onClick={() => onOpenUploadDialog(clip)}
                      className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5"
                    >
                      <Upload className="size-3.5" />
                      Studio Upload
                    </Button>
                    <a
                      href={clip.video_url}
                      download={clip.filename}
                      className="inline-flex items-center justify-center rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground h-8 text-xs font-semibold gap-1.5 transition-colors"
                    >
                      <Download className="size-3.5" />
                      Download
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
