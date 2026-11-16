"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { ClipCard } from "@/components/clips/ClipCard";
import { listClips, ClipItem } from "@/lib/api";
import { Star } from "lucide-react";

export default function FavoritesPage() {
  const [clips, setClips] = useState<ClipItem[]>([]);

  useEffect(() => {
    listClips().then((all) => {
      // Filter clips with virality score >= 85 as top favorites
      setClips(all.filter((c) => c.virality_score >= 85));
    });
  }, []);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-dark-900">
      <Header title="Favorites" breadcrumb="Favorites" />

      <main className="flex-1 overflow-y-auto p-8 space-y-6 max-w-5xl mx-auto w-full text-xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
            <Star className="w-4 h-4 fill-amber-400" />
          </div>
          <div>
            <h2 className="text-xl font-black text-white">Favorite Viral Shorts</h2>
            <p className="text-gray-400 mt-0.5">Top-rated clips starred for high retention and scheduled release.</p>
          </div>
        </div>

        <div className="space-y-6">
          {clips.length === 0 ? (
            <div className="p-12 text-center text-gray-500 font-mono glass-card rounded-2xl">
              No favorites saved yet. High-scoring clips automatically appear here.
            </div>
          ) : (
            clips.map((clip, idx) => <ClipCard key={clip.id} clip={clip} rank={idx + 1} />)
          )}
        </div>
      </main>
    </div>
  );
}
