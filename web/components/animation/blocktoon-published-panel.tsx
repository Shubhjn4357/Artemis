"use client";

import { ExternalLink, PlayCircle, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { PublishedRecord } from "./blocktoon-types";

export function BlocktoonPublishedPanel({ records }: { records: PublishedRecord[] }) {
  if (!records || records.length === 0) {
    return (
      <div className="p-4 text-xs text-muted-foreground">
        No published YouTube records yet. Render & publish to auto-clean local storage and preview via YouTube URL.
      </div>
    );
  }

  return (
    <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3 overflow-y-auto max-h-[340px]">
      {records.map((rec) => (
        <div key={rec.video_id} className="rounded-lg border border-border bg-card overflow-hidden flex flex-col">
          <iframe
            src={rec.embed_url}
            title={rec.title}
            className="w-full aspect-video border-0 bg-black"
            allowFullScreen
          />
          <div className="p-2.5 space-y-1.5 text-xs">
            <div className="font-semibold line-clamp-1">{rec.title}</div>
            <div className="flex items-center justify-between gap-2">
              <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-400">
                <Trash2 className="mr-1 size-2.5" /> Local Cleaned
              </Badge>
              <a
                href={rec.watch_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-amber-400 hover:underline font-medium"
              >
                <PlayCircle className="size-3.5" /> Watch <ExternalLink className="size-3" />
              </a>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
