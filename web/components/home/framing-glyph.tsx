"use client";

import React from "react";
import { type OutputFormat } from "@/lib/create-settings";
import { cn } from "@/lib/utils";

interface FramingGlyphProps {
  kind: OutputFormat;
}

/**
 * Visual aspect ratio framing glyph preview for 9:16 vertical,
 * vertical fit, dynamic pan, split screen, and original format.
 */
export function FramingGlyph({ kind }: FramingGlyphProps) {
  return (
    <span className="flex h-12 items-center justify-center rounded-lg bg-muted/60" aria-hidden>
      {kind === "original" ? (
        <span className="h-6 w-10 rounded-[3px] border-2 border-foreground/70" />
      ) : kind === "vertical_fit" ? (
        <span className="flex h-9 w-5 items-center rounded-[3px] border-2 border-foreground/70">
          <span className="h-3 w-full bg-foreground/30" />
        </span>
      ) : kind === "vertical_split" ? (
        <span className="flex h-9 w-5 flex-col gap-0.5 rounded-[3px] border-2 border-foreground/70 p-0.5">
          <span className="flex-1 rounded-[1px] bg-foreground/30" />
          <span className="flex-1 rounded-[1px] bg-foreground/30" />
        </span>
      ) : (
        <span className="relative flex h-9 w-5 items-center justify-center rounded-[3px] border-2 border-foreground/70">
          <span
            className={cn(
              "size-2 rounded-full bg-brand",
              kind === "vertical_pan" && "motion-safe:animate-[pulse_1.4s_ease-in-out_infinite]"
            )}
          />
        </span>
      )}
    </span>
  );
}
