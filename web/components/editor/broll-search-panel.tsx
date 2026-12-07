"use client";

import { useState } from "react";
import { Film, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface BrollAsset {
  id: string;
  title?: string;
  url: string;
  preview?: string;
  duration?: number;
}

/**
 * Real B-Roll Search Panel wired to /api/broll/search.
 */
export function BrollSearchPanel({
  onAttachBroll,
}: {
  onAttachBroll: (asset: BrollAsset) => void;
}) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<BrollAsset[]>([]);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || loading) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/broll/search?q=${encodeURIComponent(query.trim())}&limit=8`);
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data.results) ? data.results : Array.isArray(data.videos) ? data.videos : [];
        setResults(items);
      } else {
        setResults([]);
      }
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3 text-xs">
      <p className="font-semibold text-white">B-Roll Library</p>
      <form onSubmit={handleSearch} className="flex gap-1.5">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search stock B-roll (e.g. neon city)..."
          className="h-8 border-0 bg-white/8 text-xs text-white placeholder:text-slate-500"
        />
        <Button type="submit" size="sm" className="h-8 px-2.5 bg-blue-600 hover:bg-blue-500" disabled={loading}>
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
        </Button>
      </form>

      {searched && results.length === 0 && !loading && (
        <p className="text-slate-400">No B-roll clips returned for &ldquo;{query}&rdquo;.</p>
      )}

      <div className="grid grid-cols-2 gap-2">
        {results.map((item, idx) => (
          <button
            key={item.id || idx}
            type="button"
            onClick={() => onAttachBroll(item)}
            className="rounded-xl bg-white/6 hover:bg-white/12 p-2 text-left space-y-1 transition-colors"
          >
            <div className="aspect-video rounded-lg bg-black/50 flex items-center justify-center overflow-hidden">
              {item.preview ? (
                <img src={item.preview} alt={item.title || "B-roll"} className="w-full h-full object-cover" />
              ) : (
                <Film className="size-4 text-slate-400" />
              )}
            </div>
            <p className="truncate text-[11px] font-medium text-slate-200">{item.title || `Clip ${idx + 1}`}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
