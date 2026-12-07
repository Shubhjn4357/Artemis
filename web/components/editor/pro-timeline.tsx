"use client";

import { Captions, Film, Mic, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface TimelineShot {
  id: string;
  index: number;
  start: number;
  duration: number;
  visual_prompt: string;
  narration: string;
  caption: string;
  color: string;
  editing?: boolean;
}

const WAVE_BARS = [20, 42, 68, 35, 84, 58, 28, 74, 90, 46, 30, 62, 78, 52, 24, 66, 86, 40, 26, 56, 72, 34];

interface ProTimelineProps {
  shots: TimelineShot[];
  activeShotId?: string;
  currentTime: number;
  totalDuration: number;
  editSummary: string;
  waveformBars?: number[];
  onSeek: (timeSec: number) => void;
  onSplitAtPlayhead: () => void;
}

/**
 * Reusable 4-track NLE Timeline (Shots, Narration, Audio Waveform, Captions)
 * with scrubbable playhead and real shot splitting.
 */
export function ProTimeline({
  shots,
  activeShotId,
  currentTime,
  totalDuration,
  editSummary,
  waveformBars,
  onSeek,
  onSplitAtPlayhead,
}: ProTimelineProps) {
  const bars = waveformBars && waveformBars.length > 0 ? waveformBars : WAVE_BARS;
  const progressPct = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  return (
    <section className="director-panel p-4 space-y-2.5 overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-white">Timeline</span>
          <span className="size-2 rounded-full bg-blue-400 shrink-0" />
          <span className="text-slate-300 truncate">{editSummary}</span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={onSplitAtPlayhead}
          className="h-7 px-2.5 text-[11px] text-slate-200 bg-white/8 hover:bg-white/15"
        >
          <Scissors className="size-3 mr-1" /> Split Shot
        </Button>
      </div>

      <div className="min-w-[680px] relative space-y-2 pt-1">
        <div
          className="grid grid-cols-[88px_1fr] items-center text-[11px] text-slate-400 font-mono cursor-pointer"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - 88) / Math.max(1, rect.width - 88)));
            onSeek(ratio * totalDuration);
          }}
        >
          <span />
          <div className="flex justify-between">
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i}>0:{String(i).padStart(2, "0")}</span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-[88px_1fr] pointer-events-none absolute inset-x-0 top-5 bottom-0 z-20">
          <div />
          <div className="relative">
            <div className="absolute top-0 bottom-0 w-0.5 bg-white" style={{ left: `${progressPct}%` }}>
              <span className="absolute -top-1 -left-[5px] size-3 rounded-full bg-white" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[88px_1fr] items-center gap-2">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <Film className="size-3.5" /> Shots
          </span>
          <div className="flex gap-1.5">
            {shots.map((shot) => (
              <button
                key={shot.id}
                type="button"
                onClick={() => onSeek(shot.start + 0.05)}
                style={{ flex: shot.duration, background: `linear-gradient(135deg, ${shot.color}cc, #1e293b)` }}
                className={`h-11 rounded-xl p-1.5 text-left ${
                  activeShotId === shot.id ? "director-shot-active" : "opacity-85 hover:opacity-100"
                }`}
              >
                <span className="inline-flex size-4 items-center justify-center rounded bg-black/60 text-[10px] font-bold text-white">
                  {shot.index}
                </span>
                {shot.editing && (
                  <span className="ml-1 rounded-full bg-blue-500 px-1.5 py-0.5 text-[9px] text-white">
                    Editing
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-[88px_1fr] items-center gap-2">
          <span className="text-xs text-slate-400">≡ Narration</span>
          <div className="flex gap-1.5">
            {shots.map((shot) => (
              <div
                key={shot.id}
                style={{ flex: shot.duration }}
                className="director-narration-pill h-7 rounded-full px-3 text-[11px] flex items-center truncate"
              >
                {shot.narration}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-[88px_1fr] items-center gap-2">
          <span className="text-xs text-slate-400">小 Audio</span>
          <div className="flex items-center gap-2 h-8 rounded-full bg-[#181b24] px-2.5 border border-blue-500/30">
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-blue-500 text-white">
              <Mic className="size-3" />
            </span>
            <div className="flex-1 flex items-center justify-between gap-1 h-4">
              {bars.map((h, i) => (
                <span key={i} className="w-1 rounded-full bg-blue-400/80" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[88px_1fr] items-center gap-2">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <Captions className="size-3.5" /> Captions
          </span>
          <div className="flex gap-1.5">
            {shots.map((shot) => (
              <div
                key={shot.id}
                style={{ flex: shot.duration }}
                className="h-6 rounded-md bg-white/5 px-2 text-[10px] text-slate-300 flex items-center truncate"
              >
                {shot.caption}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
