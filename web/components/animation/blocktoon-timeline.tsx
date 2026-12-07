"use client";

import { Diamond, Pause, Play, SkipBack, SkipForward, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { InterpMode, KeyframeItem, StudioScene } from "./blocktoon-types";

interface TimelineProps {
  scenes: StudioScene[];
  activeSceneIdx: number;
  localTime: number;
  playing: boolean;
  fps: number;
  onSelectScene: (idx: number) => void;
  onSeek: (t: number) => void;
  onTogglePlay: () => void;
  onChangeInterp: (kfId: string, interp: InterpMode) => void;
  onDeleteKeyframe: (kfId: string) => void;
}

export function BlocktoonTimeline({
  scenes,
  activeSceneIdx,
  localTime,
  playing,
  fps,
  onSelectScene,
  onSeek,
  onTogglePlay,
  onChangeInterp,
  onDeleteKeyframe,
}: TimelineProps) {
  const scene = scenes[activeSceneIdx];
  const dur = scene?.dur || 4.0;
  const kfs: KeyframeItem[] = scene?.keyframes || [];
  const curFrame = Math.round(localTime * fps);
  const totalFrames = Math.round(dur * fps);

  return (
    <div className="border-t border-border bg-card/90 p-3 space-y-2.5">
      {/* Transport & Timecode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Button size="icon" variant="outline" className="size-7" onClick={() => onSeek(0)}>
            <SkipBack className="size-3.5" />
          </Button>
          <Button size="icon" className="size-7 bg-amber-500 text-black hover:bg-amber-400" onClick={onTogglePlay}>
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          </Button>
          <Button size="icon" variant="outline" className="size-7" onClick={() => onSeek(Math.min(dur, localTime + 1 / fps))}>
            <SkipForward className="size-3.5" />
          </Button>
          <span className="ml-2 font-mono text-xs text-amber-400">
            F:{curFrame}/{totalFrames} ({localTime.toFixed(2)}s / {dur.toFixed(1)}s) @ {fps}fps
          </span>
        </div>

        {/* Scene Pills */}
        <div className="flex flex-wrap gap-1">
          {scenes.map((sc, idx) => (
            <Button
              key={sc.id}
              size="sm"
              variant={idx === activeSceneIdx ? "default" : "outline"}
              className="h-6 px-2 text-[11px]"
              onClick={() => onSelectScene(idx)}
            >
              Sc {idx + 1} ({sc.env.replaceAll("_", " ")})
            </Button>
          ))}
        </div>
      </div>

      {/* Interactive Scrubber & Dope-Sheet Keyframe Tracks */}
      <div className="space-y-1.5 rounded-lg border border-border bg-background/70 p-2">
        <input
          type="range"
          min={0}
          max={dur}
          step={1 / fps}
          value={localTime}
          onChange={(e) => onSeek(parseFloat(e.target.value))}
          className="w-full accent-amber-400 cursor-pointer"
        />

        {/* Keyframe Track */}
        <div className="relative h-8 rounded bg-muted/40 border border-border/50 flex items-center px-2">
          <span className="text-[10px] font-mono text-muted-foreground mr-3">KEYFRAMES ({kfs.length})</span>
          {kfs.map((kf) => (
            <button
              key={kf.id}
              type="button"
              onClick={() => onSeek(kf.t)}
              title={`${kf.prop}=${kf.val} @ ${kf.t.toFixed(2)}s (${kf.interp})`}
              style={{ left: `${Math.min(95, Math.max(8, (kf.t / dur) * 90 + 6))}%` }}
              className="absolute -translate-x-1/2 text-amber-400 hover:text-amber-300"
            >
              <Diamond className="size-3.5 fill-amber-400" />
            </button>
          ))}
        </div>

        {kfs.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {kfs.map((kf) => (
              <div key={kf.id} className="flex items-center gap-1 rounded border border-border bg-card px-2 py-0.5 text-[11px]">
                <span className="font-mono text-amber-400">{kf.prop}@{kf.t.toFixed(1)}s</span>
                <select
                  className="bg-transparent text-[11px] outline-none"
                  value={kf.interp}
                  onChange={(e) => onChangeInterp(kf.id, e.target.value as InterpMode)}
                >
                  <option value="ease_in_out">ease_in_out</option>
                  <option value="linear">linear</option>
                  <option value="spring">spring</option>
                  <option value="step">step</option>
                  <option value="hold">hold</option>
                  <option value="cubic_bezier">cubic_bezier</option>
                </select>
                <button type="button" onClick={() => onDeleteKeyframe(kf.id)} className="text-muted-foreground hover:text-destructive">
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
