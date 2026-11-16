"use client";

import { useState } from "react";
import { Play, Pause, RotateCcw, RotateCw, Volume2, Gamepad2, ZoomIn, ZoomOut, Scissors } from "lucide-react";

export function MultiTrackTimeline({
  currentTime,
  duration,
  isPlaying,
  trimStart,
  trimEnd,
  splitGameplay,
  activeStyle,
  activeEffect,
  duckingDb,
  onTogglePlay,
  onSeek,
  onSetIn,
  onSetOut,
  onToggleSplit,
}: {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  trimStart: number;
  trimEnd: number | null;
  splitGameplay: boolean;
  activeStyle: string;
  activeEffect: string;
  duckingDb: number;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onSetIn: () => void;
  onSetOut: () => void;
  onToggleSplit: () => void;
}) {
  const [zoomLevel, setZoomLevel] = useState(100);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const timeRulerMarks = [0, 0.25, 0.5, 0.75, 1.0].map((pct) => formatTime(duration * pct));

  return (
    <div className="h-64 border-t border-white/10 glass-panel flex flex-col shrink-0 select-none z-10 text-xs">
      {/* Top Playback Transport Bar (Matching Simple Tool Reference 1) */}
      <div className="h-12 border-b border-white/5 px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={onTogglePlay}
            className="w-8 h-8 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black flex items-center justify-center transition shadow-md shadow-emerald-500/20"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5 fill-black" />}
          </button>
          <button
            onClick={() => onSeek(Math.max(0, currentTime - 5))}
            className="p-1.5 rounded-lg bg-dark-800 text-gray-400 hover:text-white"
            title="Rewind 5s"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onSeek(Math.min(duration, currentTime + 5))}
            className="p-1.5 rounded-lg bg-dark-800 text-gray-400 hover:text-white"
            title="Forward 5s"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <div className="font-mono text-[11px] text-gray-400 ml-2">
            <span className="text-white font-bold">{formatTime(currentTime)}</span> / {formatTime(duration)}
          </div>
        </div>

        {/* Center Zoom Scrubber (Reference 1) */}
        <div className="flex items-center gap-2 text-gray-400">
          <ZoomOut className="w-3.5 h-3.5" />
          <input
            type="range"
            min="50"
            max="200"
            value={zoomLevel}
            onChange={(e) => setZoomLevel(Number(e.target.value))}
            className="w-24 accent-emerald-500 h-1 cursor-pointer"
          />
          <ZoomIn className="w-3.5 h-3.5" />
        </div>

        {/* Trim Controls & Split Gameplay */}
        <div className="flex items-center gap-2">
          <button
            onClick={onSetIn}
            className="px-2.5 py-1 rounded bg-dark-800 text-emerald-400 border border-white/5 font-mono text-[11px] hover:bg-dark-700"
            title="Set In Trim Point"
          >
            [ IN: {trimStart.toFixed(1)}s
          </button>
          <button
            onClick={onSetOut}
            className="px-2.5 py-1 rounded bg-dark-800 text-rose-400 border border-white/5 font-mono text-[11px] hover:bg-dark-700"
            title="Set Out Trim Point"
          >
            OUT: {trimEnd !== null ? `${trimEnd.toFixed(1)}s` : "End"} ]
          </button>
          <button
            onClick={onToggleSplit}
            className={`px-3 py-1 rounded-lg font-bold text-[11px] flex items-center gap-1.5 border transition ${
              splitGameplay
                ? "bg-cyan-500/20 text-cyan-400 border-cyan-500/40"
                : "bg-dark-800 text-gray-400 border-white/5"
            }`}
          >
            <Gamepad2 className="w-3 h-3" />
            <span>Split Gameplay</span>
          </button>
        </div>
      </div>

      {/* Layered Multi-Track Lanes (Reference 1) */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 relative bg-dark-950/60">
        {/* Time Marks Ruler */}
        <div className="flex justify-between px-16 text-[9px] font-mono text-gray-600 select-none">
          {timeRulerMarks.map((mark, i) => (
            <span key={i}>{mark}</span>
          ))}
        </div>

        {/* Playhead Cursor */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-rose-500 z-30 pointer-events-none transition-all"
          style={{ left: `${Math.min(99, Math.max(1, progressPercent))}%` }}
        >
          <div className="w-2.5 h-2.5 bg-rose-500 rounded-full -ml-1 -mt-1 shadow-lg" />
        </div>

        {/* Track 1: Effects Lane */}
        <div className="h-8 rounded-lg bg-dark-900 border border-white/5 flex items-center px-3 relative">
          <span className="text-[10px] font-mono text-gray-500 w-16 shrink-0">FX Layer</span>
          <div className="flex-1 h-6 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 px-3 flex items-center justify-between text-[10px] font-bold">
            <span>{activeEffect || "Retro Shake 3"}</span>
            <span className="text-cyan-400/80 font-mono text-[9px]">00:00 - 03:50</span>
          </div>
        </div>

        {/* Track 2: Subtitle & Hook Lane */}
        <div className="h-8 rounded-lg bg-dark-900 border border-white/5 flex items-center px-3 relative">
          <span className="text-[10px] font-mono text-gray-500 w-16 shrink-0">Captions</span>
          <div className="flex-1 h-6 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 px-3 flex items-center justify-between text-[10px] font-bold uppercase">
            <span>{activeStyle} Style Subtitles</span>
            <span className="text-emerald-400/80 font-mono text-[9px]">Word Pill Synced</span>
          </div>
        </div>

        {/* Track 3: Master Video Track */}
        <div className="h-10 rounded-lg bg-dark-900 border border-white/5 flex items-center px-3 relative">
          <span className="text-[10px] font-mono text-gray-500 w-16 shrink-0">Master 9:16</span>
          <div
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = (e.clientX - rect.left) / rect.width;
              onSeek(pct * duration);
            }}
            className="flex-1 h-8 rounded bg-gradient-to-r from-emerald-950/60 via-dark-800 to-emerald-950/60 border border-white/10 px-3 flex items-center justify-between text-[10px] font-mono text-gray-300 cursor-pointer"
          >
            <span>Primary Video Sequence</span>
            <span className="text-gray-500">30.0 FPS &bull; CFR</span>
          </div>
        </div>

        {/* Track 4: Audio & Ducking Lane */}
        <div className="h-8 rounded-lg bg-dark-900 border border-white/5 flex items-center px-3 relative">
          <span className="text-[10px] font-mono text-gray-500 w-16 shrink-0 flex items-center gap-1">
            <Volume2 className="w-3 h-3 text-emerald-400" />
            <span>Audio</span>
          </span>
          <div className="flex-1 h-6 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 px-3 flex items-center justify-between text-[10px] font-mono">
            <span>Master Vocal Warmth (-14 LUFS)</span>
            <span>Lo-Fi Ducking: {duckingDb}dB</span>
          </div>
        </div>
      </div>
    </div>
  );
}
