"use client";

import React from "react";
import { Camera, Film } from "lucide-react";

export type CameraAspectMode = "9:16" | "16:9" | "1:1" | "free";

interface ReelCameraOverlayProps {
  aspect: CameraAspectMode;
  onChangeAspect: (next: CameraAspectMode) => void;
  fps: number;
  currentTimeSec: number;
  showFrameGuide: boolean;
  onToggleFrameGuide: () => void;
}

/**
 * Renders a non-destructive Reel (9:16) / Landscape (16:9) / Square (1:1) camera crop guide
 * over the full 3D world viewport so the world remains 100% reusable without rebuilding scenes.
 */
export function ReelCameraOverlay({
  aspect,
  onChangeAspect,
  fps,
  currentTimeSec,
  showFrameGuide,
  onToggleFrameGuide,
}: ReelCameraOverlayProps) {
  const frameNumber = Math.round(currentTimeSec * fps);

  return (
    <>
      {showFrameGuide && aspect !== "free" && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div
            className="relative rounded-lg border-2 border-sky-400/80 shadow-[0_0_0_9999px_rgba(5,7,12,0.42)]"
            style={{
              height: aspect === "9:16" ? "84%" : aspect === "1:1" ? "76%" : "68%",
              aspectRatio: aspect.replace(":", " / "),
            }}
          >
            <div className="absolute -top-6 left-0 flex items-center gap-2 rounded bg-sky-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-950">
              <Camera className="h-3 w-3" />
              {aspect === "9:16" ? "Reel Camera 1080×1920" : aspect === "16:9" ? "Widescreen 1920×1080" : "Square 1080×1080"}
            </div>
            <div className="absolute bottom-2 right-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
              f:{frameNumber} @ {fps}fps
            </div>
          </div>
        </div>
      )}

      <div className="absolute bottom-3 left-1/2 z-20 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-full border border-border bg-card/90 px-2.5 py-1 shadow-lg backdrop-blur-md">
        <Film className="mr-1 h-3.5 w-3.5 text-primary" />
        {(["9:16", "16:9", "1:1", "free"] as CameraAspectMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => onChangeAspect(mode)}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
              aspect === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {mode === "free" ? "Full World" : mode}
          </button>
        ))}
        <button
          type="button"
          onClick={onToggleFrameGuide}
          className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            showFrameGuide ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-zinc-400"
          }`}
        >
          {showFrameGuide ? "Guide ON" : "Guide OFF"}
        </button>
      </div>
    </>
  );
}
