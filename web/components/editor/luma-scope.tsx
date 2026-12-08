"use client";

import { useEffect, useState } from "react";

/**
 * Real-time theme-tokenized Luma Waveform Histogram sampled from the preview canvas.
 */
export function LumaScope({
  canvasRef,
  tick,
}: {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  tick: number;
}) {
  const [bins, setBins] = useState<number[]>(() => Array(24).fill(8));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    try {
      const sampleW = Math.min(canvas.width, 96);
      const sampleH = Math.min(canvas.height, 96);
      const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
      const counts = new Array<number>(24).fill(0);
      for (let i = 0; i < data.length; i += 16) {
        const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        const bucket = Math.min(23, Math.floor((luma / 256) * 24));
        counts[bucket]++;
      }
      const peak = Math.max(1, ...counts);
      const nextBins = counts.map((c) => Math.max(6, Math.round((c / peak) * 100)));
      const raf = requestAnimationFrame(() => setBins(nextBins));
      return () => cancelAnimationFrame(raf);
    } catch {
      // Ignore cross-origin canvas taint
    }
  }, [canvasRef, tick]);

  return (
    <div className="rounded-xl bg-background/70 p-2.5 space-y-1.5">
      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
        <span>Luma Scope (Live)</span>
        <span>0 — 100 IRE</span>
      </div>
      <div className="flex items-end gap-0.5 h-12">
        {bins.map((pct, i) => (
          <span
            key={i}
            className="flex-1 rounded-t bg-primary/80 transition-all duration-150"
            style={{ height: `${pct}%` }}
          />
        ))}
      </div>
    </div>
  );
}
