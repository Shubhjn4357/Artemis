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
 * Theme-tokenized B-Roll Search Panel with live video/image card previews.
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
      <p className="font-semibold text-foreground">B-Roll Library</p>
      <form onSubmit={handleSearch} className="flex gap-1.5">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search stock B-roll (e.g. neon city)..."
          className="h-8 border-0 bg-background/70 text-xs"
        />
        <Button type="submit" size="sm" className="h-8 px-2.5" disabled={loading}>
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
        </Button>
      </form>

      {searched && results.length === 0 && !loading && (
        <p className="text-muted-foreground">No B-roll clips returned for &ldquo;{query}&rdquo;.</p>
      )}

      <div className="grid grid-cols-2 gap-2">
        {results.map((item, idx) => (
          <button
            key={item.id || idx}
            type="button"
            onClick={() => onAttachBroll(item)}
            className="group rounded-xl bg-muted/40 hover:bg-muted/65 p-2 text-left space-y-1.5 transition-colors"
          >
            <div className="aspect-video rounded-lg bg-background/80 flex items-center justify-center overflow-hidden">
              {item.url && /\.(mp4|webm|mov)$/i.test(item.url) ? (
                <video
                  src={item.url}
                  muted
                  loop
                  playsInline
                  onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})}
                  onMouseLeave={(e) => e.currentTarget.pause()}
                  className="w-full h-full object-cover"
                />
              ) : item.preview ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={item.preview} alt={item.title || "B-roll"} loading="lazy" className="w-full h-full object-cover" />
              ) : (
                <Film className="size-4 text-muted-foreground" />
              )}
            </div>
            <p className="truncate text-[11px] font-medium text-foreground">{item.title || `Clip ${idx + 1}`}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
