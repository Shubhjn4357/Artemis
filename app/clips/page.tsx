"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { ClipCard } from "@/components/clips/ClipCard";
import { listClips, ClipItem } from "@/lib/api";
import { Scissors, Flame, ArrowUpDown, Calendar, Sparkles, Filter, ChevronDown } from "lucide-react";

export function PromoBanner() {
  return (
    <div className="bg-gradient-to-r from-purple-900 via-pink-700 to-amber-600 px-6 py-2 flex items-center justify-between text-xs text-white shrink-0 select-none">
      <div className="flex items-center gap-2 font-medium">
        <span className="text-amber-300">★★★★★</span>
        <span className="font-bold">GTA 6 LAUNCH OFFER</span>
        <span className="text-white/60">|</span>
        <span>Pro for $99/year <s className="text-white/60">$348</s></span>
        <span className="text-white/60">&bull;</span>
        <span className="text-white/90">extended till 17 Nov</span>
        <span className="text-white/60">&bull;</span>
        <span className="text-emerald-300 font-bold">2 days left</span>
      </div>
      <button className="px-3 py-1 rounded-full bg-black/60 hover:bg-black text-white font-bold text-[11px] transition">
        Grab the deal &rarr;
      </button>
    </div>
  );
}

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
      {/* Reference 2 Top Promo Strip */}
      <PromoBanner />

      <Header title="All Clips" breadcrumb={`All Clips (${clips.length})`} />

      <main className="flex-1 overflow-y-auto p-8 space-y-6 max-w-5xl mx-auto w-full">
        {/* Top Controls Bar (Matching Reference 2) */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <Scissors className="w-5 h-5 text-emerald-400" />
              <span>All Clips</span>
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-gray-300 text-xs font-mono">
                {clips.length}
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Filter Dropdown */}
            <div className="px-3 py-1.5 rounded-xl bg-dark-800 border border-white/10 text-gray-300 text-xs flex items-center gap-2 cursor-pointer hover:border-white/20">
              <Filter className="w-3.5 h-3.5 text-gray-400" />
              <span>All Clips</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2 bg-dark-800 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white font-mono">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="viral_score" className="bg-dark-900">Viral Score</option>
                <option value="duration" className="bg-dark-900">Duration</option>
              </select>
            </div>
          </div>
        </div>

        {/* Growth Callout Banner (Matching ScaleReach Reference 2) */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-950/40 via-dark-800 to-dark-800 border border-blue-500/20 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="font-bold text-white">Ready to grow? Schedule your clips to TikTok, Instagram, YouTube Shorts & more.</div>
            </div>
          </div>
          <button className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition">
            Schedule &rarr;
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
