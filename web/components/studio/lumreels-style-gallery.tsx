"use client";

import React, { useMemo, useState } from "react";
import { Check, Search, Sparkles } from "lucide-react";
import catalogData from "@/lib/lumreels-catalog.json";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface LumReelsTemplateItem {
  id: string;
  name: string;
  name_en?: string;
  blurb?: string;
  category?: string;
  genre?: string;
  technique?: string[];
  difficulty?: number;
  narration?: boolean;
  thumb_url?: string | null;
}

interface LumReelsStyleGalleryProps {
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  multiSelect?: boolean;
  maxSelect?: number;
  compact?: boolean;
}

const ALL_TEMPLATES = catalogData as LumReelsTemplateItem[];

export function LumReelsStyleGallery({
  selectedIds,
  onToggleSelect,
  multiSelect = false,
  maxSelect = 12,
  compact = false,
}: LumReelsStyleGalleryProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of ALL_TEMPLATES) {
      if (item.category) set.add(item.category);
    }
    return ["all", ...Array.from(set)];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_TEMPLATES.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      const hay = `${item.id} ${item.name_en || ""} ${item.name} ${item.genre || ""} ${(item.technique || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }, [query, category]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 163 styles (e.g. shader, risograph, pixel, 009)..."
            className="pl-9 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <Button
              key={cat}
              type="button"
              size="sm"
              variant={category === cat ? "default" : "outline"}
              className="h-7 px-2.5 text-[11px] capitalize"
              onClick={() => setCategory(cat)}
            >
              {cat}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Showing {filtered.length} of {ALL_TEMPLATES.length} deterministic styles</span>
        {multiSelect && (
          <span className="font-medium text-foreground">
            {selectedIds.length} / {maxSelect} selected
          </span>
        )}
      </div>

      <div
        className={`grid gap-3 ${
          compact
            ? "max-h-96 grid-cols-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4"
            : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
        }`}
      >
        {filtered.map((item) => {
          const isSelected = selectedIds.includes(item.id);
          const disabled = multiSelect && !isSelected && selectedIds.length >= maxSelect;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onToggleSelect(item.id)}
              className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition ${
                isSelected
                  ? "border-primary bg-primary/5 ring-2 ring-primary"
                  : "border-border/60 bg-card hover:border-primary/50"
              } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              <div className="relative aspect-[9/16] w-full overflow-hidden bg-muted">
                {item.thumb_url ? (
                  <img
                    src={item.thumb_url}
                    alt={item.name_en || item.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    <Sparkles className="size-4" />
                  </div>
                )}
                <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                  #{item.id}
                </span>
                {isSelected && (
                  <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                    <Check className="size-3" />
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col justify-between gap-1.5 p-2.5">
                <div>
                  <p className="line-clamp-1 text-xs font-semibold text-foreground">
                    {item.name_en || item.name}
                  </p>
                  {item.genre && (
                    <p className="line-clamp-1 text-[10px] text-muted-foreground">{item.genre}</p>
                  )}
                </div>
                {item.technique && item.technique.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {item.technique.slice(0, 2).map((tech) => (
                      <Badge key={tech} variant="secondary" className="px-1.5 py-0 text-[9px]">
                        {tech}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
