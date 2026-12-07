"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { LUT_PRESETS, buildCanvasFilterString, DEFAULT_COLOR_GRADE } from "@/lib/editor/color-grading";
import { MOTION_TEMPLATE_PRESETS } from "@/lib/editor/keyframe-engine";

export interface SubtitleStylePreset {
  id: string;
  name: string;
  sampleWords: string[];
  accentClass: string;
}

export const SUBTITLE_STYLE_PRESETS: SubtitleStylePreset[] = [
  {
    id: "hormozi",
    name: "Hormozi Pop",
    sampleWords: ["WAIT", "FOR", "IT"],
    accentClass: "bg-primary text-primary-foreground font-extrabold uppercase tracking-wide",
  },
  {
    id: "minimal",
    name: "Clean Minimal",
    sampleWords: ["Every", "detail", "counts"],
    accentClass: "bg-background/90 text-foreground font-medium",
  },
  {
    id: "cinema",
    name: "Cinema Gold",
    sampleWords: ["Behind", "The", "Door"],
    accentClass: "bg-amber-500 text-black font-bold tracking-wider uppercase",
  },
  {
    id: "karaoke",
    name: "Karaoke Pulse",
    sampleWords: ["Tap", "To", "Watch"],
    accentClass: "bg-emerald-500 text-white font-bold",
  },
];

/**
 * Live animated Motion Template preview cards using theme tokens.
 */
export function MotionPreviewGrid({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {MOTION_TEMPLATE_PRESETS.map((preset) => {
        const active = selectedId === preset.id;
        const animClass =
          preset.id === "kinetic-hook"
            ? "preview-anim-kinetic"
            : preset.id === "beat-zoom"
              ? "preview-anim-zoom"
              : preset.id === "lower-third"
                ? "preview-anim-lower"
                : "";
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelect(preset.id)}
            className={cn(
              "rounded-xl p-2.5 text-left transition-all space-y-2",
              active
                ? "bg-primary/15 ring-2 ring-primary text-foreground"
                : "bg-muted/40 hover:bg-muted/60 text-foreground",
            )}
          >
            <div className="h-14 rounded-lg bg-background/70 flex items-center justify-center overflow-hidden px-2">
              <span
                className={cn(
                  "rounded-md bg-primary/20 text-primary px-2 py-1 text-[10px] font-bold",
                  animClass,
                )}
              >
                {preset.category === "None" ? "Static" : "Aa Motion"}
              </span>
            </div>
            <div>
              <p className="text-[11px] font-semibold truncate">{preset.name}</p>
              <p className="text-[10px] text-muted-foreground">{preset.easing}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Live word-by-word animated Subtitle Style preview cards.
 */
export function SubtitlePreviewGrid({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [wordIdx, setWordIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setWordIdx((n) => (n + 1) % 3), 750);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="grid grid-cols-2 gap-2">
      {SUBTITLE_STYLE_PRESETS.map((sub) => {
        const active = selectedId === sub.id;
        return (
          <button
            key={sub.id}
            type="button"
            onClick={() => onSelect(sub.id)}
            className={cn(
              "rounded-xl p-2.5 text-left transition-all space-y-2",
              active
                ? "bg-primary/15 ring-2 ring-primary text-foreground"
                : "bg-muted/40 hover:bg-muted/60 text-foreground",
            )}
          >
            <div className="h-14 rounded-lg bg-background/80 flex items-center justify-center gap-1 px-1.5 overflow-hidden">
              {sub.sampleWords.map((w, i) => (
                <span
                  key={w}
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[10px] transition-all",
                    i === wordIdx ? sub.accentClass : "text-muted-foreground",
                  )}
                >
                  {w}
                </span>
              ))}
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold truncate">{sub.name}</span>
              {active && <Badge variant="secondary" className="text-[9px] px-1.5 py-0">On</Badge>}
            </div>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Live Color LUT preview cards rendered with the actual CSS filter preview.
 */
export function LutPreviewGrid({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {LUT_PRESETS.map((lut) => {
        const active = selectedId === lut.id;
        const filterStr = buildCanvasFilterString({ ...DEFAULT_COLOR_GRADE, ...lut.grade });
        return (
          <button
            key={lut.id}
            type="button"
            onClick={() => onSelect(lut.id)}
            className={cn(
              "rounded-xl p-2 text-left transition-all space-y-1.5",
              active
                ? "bg-primary/15 ring-2 ring-primary text-foreground"
                : "bg-muted/40 hover:bg-muted/60 text-foreground",
            )}
          >
            <div
              className="h-10 w-full rounded-lg bg-gradient-to-tr from-sky-500 via-amber-400 to-rose-500"
              style={{ filter: filterStr }}
            />
            <p className="text-[11px] font-medium truncate">{lut.name}</p>
          </button>
        );
      })}
    </div>
  );
}
