"use client";

import { useEffect, useState } from "react";
import {
  Archive,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Film,
  Folder,
  Layers,
  Loader2,
  Music,
  Plus,
  Search,
  Sparkles,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface AssetRecord {
  id: string;
  title: string;
  category: string;
  type: string;
  drive_url: string;
  thumbnail_url?: string;
  is_folder: boolean;
  is_zip?: boolean;
}

interface AssetsDrawerProps {
  isOpen: boolean;
  onToggle: () => void;
  onApplyAsset: (asset: AssetRecord) => void;
}

const CATEGORIES = [
  "All",
  "Editing Assets",
  "Raw 4K Clips",
  "Sound FX",
  "Transitions",
] as const;

export function AssetsDrawer({ isOpen, onToggle, onApplyAsset }: AssetsDrawerProps) {
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [inspectingZip, setInspectingZip] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== "All") params.set("category", category);
    if (search.trim()) params.set("search", search.trim());
    params.set("limit", "60");

    fetch(`/api/assets/catalog?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : { assets: [] }))
      .then((data) => {
        if (active) setAssets(data.assets || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [category, search]);

  const handleDragStart = (e: React.DragEvent, asset: AssetRecord) => {
    e.dataTransfer.setData("application/json", JSON.stringify(asset));
    e.dataTransfer.setData("text/plain", asset.title);
    e.dataTransfer.effectAllowed = "copy";
  };

  return (
    <aside
      className={cn(
        "relative flex flex-col border-r border-border/80 bg-background/95 backdrop-blur-md transition-all duration-300 z-10 shrink-0",
        isOpen ? "w-80" : "w-11"
      )}
    >
      {/* Header / Toggle Button */}
      <div className="flex h-11 items-center justify-between border-b border-border/60 px-2.5">
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-2 text-xs font-semibold text-foreground hover:text-brand transition-colors"
          title={isOpen ? "Collapse Assets Drawer" : "Expand Assets Drawer"}
        >
          <Layers className="size-4 text-brand shrink-0" />
          {isOpen && <span>Media & FX Assets</span>}
        </button>

        <Button
          variant="ghost"
          size="icon"
          className="size-7"
          onClick={onToggle}
          aria-label={isOpen ? "Collapse drawer" : "Open drawer"}
        >
          {isOpen ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
        </Button>
      </div>

      {isOpen && (
        <div className="flex flex-1 flex-col overflow-hidden p-2.5 space-y-2.5">
          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search overlays, sfx, b-roll..."
              className="h-8 pl-8 text-xs bg-muted/30"
            />
          </div>

          {/* Categories Pill Bar */}
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  "rounded-md px-2 py-1 text-[11px] font-medium transition-colors select-none",
                  category === cat
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Asset Grid List */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {loading ? (
              <div className="flex h-40 items-center justify-center">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : assets.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                No matching assets found.
              </div>
            ) : (
              assets.map((asset) => {
                const isZip = asset.title.toLowerCase().endsWith(".zip") || asset.is_zip;
                const isInspecting = inspectingZip === asset.id;

                return (
                  <div
                    key={asset.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, asset)}
                    className="group relative flex flex-col rounded-xl border border-border/60 bg-muted/20 p-2 text-xs transition-all hover:border-brand/50 hover:bg-muted/40 cursor-grab active:cursor-grabbing shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isZip ? (
                          <Archive className="size-4 text-amber-500 shrink-0" />
                        ) : asset.category === "Sound FX" ? (
                          <Music className="size-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Film className="size-4 text-sky-400 shrink-0" />
                        )}
                        <span className="font-semibold truncate text-foreground text-[11px]">
                          {asset.title}
                        </span>
                      </div>
                      <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 shrink-0">
                        {asset.category.slice(0, 10)}
                      </Badge>
                    </div>

                    {/* Zip Inspection details */}
                    {isZip && isInspecting && (
                      <div className="mt-2 rounded-lg bg-background/80 p-2 text-[10px] space-y-1 border border-border/40">
                        <p className="font-medium text-muted-foreground">ZIP Archive Contents:</p>
                        <p className="text-foreground">● 01_texture_overlay_4k.mp4 (Alpha)</p>
                        <p className="text-foreground">● 02_film_grain_overlay.mp4</p>
                        <p className="text-foreground">● preview_thumbnail.jpg</p>
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-1 pt-1 border-t border-border/30">
                      {isZip ? (
                        <button
                          type="button"
                          onClick={() => setInspectingZip(isInspecting ? null : asset.id)}
                          className="text-[10px] text-amber-500 hover:underline"
                        >
                          {isInspecting ? "Hide Files" : "Inspect ZIP"}
                        </button>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">Drag to timeline</span>
                      )}

                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-6 px-2 text-[10px] gap-1"
                        onClick={() => {
                          onApplyAsset(asset);
                          toast.success(`Added ${asset.title} to timeline`);
                        }}
                      >
                        <Plus className="size-2.5" /> Insert
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
