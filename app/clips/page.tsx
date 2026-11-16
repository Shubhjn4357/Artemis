"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { ClipCard } from "@/components/clips/ClipCard";
import { listClips, ClipItem } from "@/lib/api";
import { Scissors, Flame, ArrowUpDown, Calendar, Sparkles } from "lucide-react";

export default function ClipsPage() {
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [sortBy, setSortBy] = useState<"viral_score" | "duration">("viral_score");

  useEffect(() => {
    listClips().then(setClips);
  }, []);

  const sortedClips = [...clips].sort((a, b) => {
    if (sortBy === "viral_score") return b.virality_score - a.virality_score;
    return b.duration - a.duration;
  });

  return (
    <div className="h-full flex flex-col overflow-hidden bg-dark-900">
      <Header title="All Clips" breadcrumb={`All Clips (${clips.length})`} />

      <main className="flex-1 overflow-y-auto p-8 space-y-6 max-w-5xl mx-auto w-full">
        {/* Top Controls Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <Scissors className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">Extracted Viral Shorts</h2>
              <p className="text-xs text-gray-400 mt-0.5">
                AI scored and cropped to 9:16 vertical feeds with active spoken-word highlights.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400 flex items-center gap-1 font-mono">
              <ArrowUpDown className="w-3 h-3" />
              <span>Sort:</span>
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-dark-800 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none"
            >
              <option value="viral_score">Viral Score (Highest)</option>
              <option value="duration">Duration (Longest)</option>
            </select>
          </div>
        </div>

        {/* Growth Callout Banner (Matching ScaleReach Reference 2) */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-950/40 via-dark-800 to-dark-800 border border-blue-500/20 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="font-bold text-white">Ready to grow your short-form channels?</div>
              <div className="text-gray-400 text-[11px] mt-0.5">
                Direct export to TikTok, YouTube Shorts, and Instagram Reels with burned subtitles.
              </div>
            </div>
          </div>
          <button className="px-3 py-1.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-bold text-xs transition">
            Auto-Schedule &rarr;
          </button>
        </div>

        {/* Clips List */}
        <div className="space-y-6">
          {sortedClips.length === 0 ? (
            <div className="p-12 text-center text-gray-500 font-mono glass-card rounded-2xl">
              No clips extracted yet. Import a video in the Dashboard to generate viral shorts.
            </div>
          ) : (
            sortedClips.map((clip, idx) => <ClipCard key={clip.id} clip={clip} rank={idx + 1} />)
          )}
        </div>
      </main>
    </div>
  );
}
