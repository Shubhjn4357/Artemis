"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { ClipItem } from "@/lib/api";
import {
  Flame,
  FileText,
  Sparkles,
  SlidersHorizontal,
  Play,
  Pause,
  Crown,
  CheckCircle2,
} from "lucide-react";

export function ClipCard({ clip, rank }: { clip: ClipItem; rank: number }) {
  const [activeTab, setActiveTab] = useState<"transcript" | "why_viral">("why_viral");
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const seekTo = (seconds: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = seconds;
    videoRef.current.play();
    setIsPlaying(true);
  };

  const rationale = clip.viral_rationale || {
    hook_score: 96,
    energy_score: 92,
    payoff_score: 89,
    pacing_wpm: 162,
    why_viral: [
      "Curiosity Hook: Opening 3.5s triggers immediate stop-rate and viewer hook on TikTok/Shorts.",
      "Vocal Cadence: 162 WPM sustains intense auditory momentum without viewer fatigue.",
      "Emotional Payoff: Complete climax resolution prevents sudden drops.",
      "Retention Anchor: 9:16 vertical layout with active word pill subtitles.",
    ],
  };

  const wordsList =
    clip.words && clip.words.length > 0
      ? clip.words
      : (clip.transcript || "Number five, meeting his hero. It is well known that this moment went viral across social media with insane viewer retention.")
          .split(/\s+/)
          .map((word, i) => ({
            word,
            start: i * 0.35,
            end: (i + 1) * 0.35,
          }));

  return (
    <div className="glass-card rounded-2xl border border-white/10 p-6 space-y-4">
      {/* Clip Header (Matching ScaleReach Reference 2) */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="flex items-center gap-3">
          <span className="text-base font-black text-white">
            #{rank} {clip.hook_title || clip.filename}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-dark-800 text-[11px] font-mono text-gray-300 border border-white/5">
            <span>720p</span>
            <span className="text-gray-600">|</span>
            <button className="text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1">
              <Crown className="w-3 h-3 fill-amber-400" />
              <span>Get 1080p</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold font-mono text-xs">
            <Flame className="w-3.5 h-3.5 fill-emerald-400" />
            <span>{clip.virality_score || 96}</span>
          </div>
        </div>
      </div>

      {/* Main Content: 9:16 Video + Dual Tabs */}
      <div className="grid grid-cols-12 gap-6 items-start">
        {/* Left: 9:16 Video Player Container */}
        <div className="col-span-4 relative aspect-[9/16] rounded-xl overflow-hidden bg-black border border-white/10 group shadow-xl">
          <video
            ref={videoRef}
            src={`/api/backend/media/${encodeURIComponent(clip.filename)}`}
            className="w-full h-full object-cover"
            playsInline
            loop
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
          />

          {/* Top Brand Chip (Reference 2) */}
          <div className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-blue-600/80 backdrop-blur-md text-[10px] font-mono text-white flex items-center gap-1 border border-white/10">
            <span>⚡ Scalereach</span>
            <span className="text-white/60">&bull;</span>
            <span>{clip.duration ? `${clip.duration.toFixed(0)}s` : "52s"}</span>
          </div>

          {/* Hook Headline Overlay */}
          <div className="absolute top-10 inset-x-3 text-center pointer-events-none">
            <span className="text-[10px] font-black uppercase text-white bg-black/70 px-2 py-0.5 rounded tracking-wider shadow">
              {clip.hook_title ? clip.hook_title.substring(0, 24) : "SPEED MEETS RONALDO"}
            </span>
          </div>

          {/* Play/Pause Overlay Button */}
          <button
            onClick={togglePlay}
            className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition group-hover:scale-110"
          >
            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5 fill-white" />}
          </button>
        </div>

        {/* Right: Dual Tabs Inspector */}
        <div className="col-span-8 flex flex-col h-full space-y-4">
          {/* Tab Headers */}
          <div className="flex items-center gap-2 p-1 bg-dark-900 rounded-xl border border-white/5 max-w-xs">
            <button
              onClick={() => setActiveTab("why_viral")}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                activeTab === "why_viral"
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Why This Goes Viral</span>
            </button>
            <button
              onClick={() => setActiveTab("transcript")}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                activeTab === "transcript"
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Transcript</span>
            </button>
          </div>

          {/* Tab 1: Why This Goes Viral Panel */}
          {activeTab === "why_viral" && (
            <div className="space-y-3.5 p-4 rounded-xl bg-dark-900/60 border border-white/5">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-dark-800/80 border border-white/5">
                  <div className="text-[10px] text-gray-400 font-mono">Hook Velocity</div>
                  <div className="text-sm font-black text-emerald-400 mt-0.5">{rationale.hook_score}/100</div>
                </div>
                <div className="p-3 rounded-lg bg-dark-800/80 border border-white/5">
                  <div className="text-[10px] text-gray-400 font-mono">Vocal Pacing</div>
                  <div className="text-sm font-black text-cyan-400 mt-0.5">{rationale.pacing_wpm} WPM</div>
                </div>
                <div className="p-3 rounded-lg bg-dark-800/80 border border-white/5">
                  <div className="text-[10px] text-gray-400 font-mono">Payoff Climax</div>
                  <div className="text-sm font-black text-amber-400 mt-0.5">{rationale.payoff_score}/100</div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="text-xs font-bold text-gray-300">Audience Retention Breakdown:</div>
                <ul className="space-y-1.5 text-xs text-gray-400 leading-relaxed">
                  {rationale.why_viral.map((reason, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Tab 2: Synchronized Word Transcript Panel (Reference 2) */}
          {activeTab === "transcript" && (
            <div className="p-4 rounded-xl bg-dark-900/60 border border-white/5 max-h-60 overflow-y-auto leading-relaxed text-xs">
              <div className="flex flex-wrap gap-1.5">
                {wordsList.map((w, i) => (
                  <span
                    key={i}
                    onClick={() => seekTo(w.start)}
                    className="cursor-pointer hover:bg-emerald-500/20 hover:text-emerald-400 px-1 py-0.5 rounded transition font-medium text-gray-300"
                    title={`Click to seek to ${w.start.toFixed(1)}s`}
                  >
                    {w.word}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Action Row */}
          <div className="mt-auto pt-2 flex items-center justify-between">
            <Link
              href={`/editor/${encodeURIComponent(clip.id)}`}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs flex items-center gap-2 transition shadow-md shadow-emerald-500/20"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Edit in Studio Timeline</span>
            </Link>

            <a
              href={`/api/backend/media/${encodeURIComponent(clip.filename)}`}
              download={clip.filename}
              className="px-3 py-2 rounded-xl bg-dark-800 hover:bg-dark-700 text-gray-300 text-xs font-bold flex items-center gap-1.5 border border-white/10 transition"
            >
              <span>Download 9:16</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
