"use client";

import { useEffect, useState, useMemo } from "react";
import {
  Sparkles,
  ExternalLink,
  Folder,
  FileVideo,
  Music,
  Layers,
  Wand2,
  Search,
  Check,
  Download,
  AlertCircle,
  Loader2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export interface DriveAsset {
  id: string;
  title: string;
  category: string;
  type: string;
  drive_url: string;
  thumbnail_url?: string;
  is_folder: boolean;
  download_status?: string;
}

interface AssetsLibraryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId?: string;
  onApply?: (asset: DriveAsset) => void;
}

const CATEGORIES = [
  "All",
  "Editing Assets",
  "Plugins & Scripts",
  "Raw 4K Clips",
  "Sound FX",
  "Transitions",
] as const;

export function AssetsLibraryDialog({
  open,
  onOpenChange,
  projectId,
  onApply,
}: AssetsLibraryDialogProps) {
  const [assets, setAssets] = useState<DriveAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [applyingId, setApplyingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let isMounted = true;
    setLoading(true);

    const query = new URLSearchParams();
    if (selectedCategory !== "All") query.set("category", selectedCategory);
    if (search.trim()) query.set("search", search.trim());
    query.set("limit", "80");

    fetch(`/api/assets/catalog?${query.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load assets");
        return res.json();
      })
      .then((data) => {
        if (isMounted) setAssets(data.assets || []);
      })
      .catch((err) => {
        console.error("Asset fetch error:", err);
        toast.error("Could not fetch remote assets catalog");
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [open, selectedCategory, search]);

  const handleApplyWithAI = async (asset: DriveAsset) => {
    setApplyingId(asset.id);
    try {
      const res = await fetch("/api/assets/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: jsonBody({
          asset_id: asset.id,
          target_project_id: projectId,
          role: asset.type === "sfx" ? "sfx" : "overlay",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Application failed");

      toast.success(data.message || `Attached ${asset.title} to timeline`);
      onApply?.(asset);
    } catch (err: any) {
      toast.error(err.message || "Failed to apply asset with AI");
    } finally {
      setApplyingId(null);
    }
  };

  const getIconForType = (type: string) => {
    switch (type) {
      case "sfx":
        return <Music className="size-4 text-emerald-400" />;
      case "raw_clip":
        return <FileVideo className="size-4 text-sky-400" />;
      case "transition":
        return <Layers className="size-4 text-purple-400" />;
      default:
        return <Folder className="size-4 text-amber-400" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden bg-slate-950/95 border-slate-800 backdrop-blur-xl">
        <DialogHeader className="p-6 pb-4 border-b border-slate-800/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
                <Wand2 className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-100 flex items-center gap-2">
                  Studio Asset Hub & Cloud Drive
                  <Badge variant="outline" className="border-sky-500/30 text-sky-400 text-[11px]">
                    76+ Verified Packs
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-400">
                  AI-analyzed overlays, sound effects, raw clips, and motion widgets ready for instant sync.
                </DialogDescription>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 size-4 text-slate-500" />
              <Input
                placeholder="Search widgets, light leaks, 4K clips, sound effects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-slate-900/60 border-slate-800 text-xs h-9 text-slate-200 placeholder:text-slate-500"
              />
            </div>
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
              {CATEGORIES.map((cat) => (
                <Button
                  key={cat}
                  variant={selectedCategory === cat ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "h-8 text-xs px-2.5 rounded-lg whitespace-nowrap",
                    selectedCategory === cat
                      ? "bg-sky-500/20 text-sky-300 border border-sky-500/30 hover:bg-sky-500/30"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                  )}
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-3 min-h-[340px]">
          {loading ? (
            <div className="col-span-full flex flex-col items-center justify-center py-16 gap-3 text-slate-400">
              <Loader2 className="size-7 animate-spin text-sky-400" />
              <span className="text-xs">Querying asset repository...</span>
            </div>
          ) : assets.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center py-16 gap-2 text-slate-500">
              <AlertCircle className="size-8" />
              <p className="text-sm font-medium">No assets match your search</p>
              <p className="text-xs">Try selecting 'All' or clearing filters</p>
            </div>
          ) : (
            assets.map((asset) => (
              <div
                key={asset.id}
                className="group relative flex flex-col justify-between p-3.5 rounded-xl bg-slate-900/40 border border-slate-800/80 hover:border-sky-500/40 hover:bg-slate-900/70 transition-all duration-200"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded-lg bg-slate-800/80 border border-slate-700/50 shrink-0">
                        {getIconForType(asset.type)}
                      </div>
                      <span className="font-semibold text-xs text-slate-200 line-clamp-2 group-hover:text-sky-300 transition-colors">
                        {asset.title}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge variant="outline" className="text-[10px] bg-slate-800/40 border-slate-700/60 text-slate-300">
                      {asset.category}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px] uppercase font-mono tracking-wider bg-slate-800/80 text-sky-400">
                      {asset.type}
                    </Badge>
                    {asset.is_folder && (
                      <span className="text-[10px] text-slate-500 flex items-center gap-1">
                        Folder Archive
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/50 flex items-center justify-between gap-2">
                  <a
                    href={asset.drive_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-sky-400 font-medium transition-colors"
                  >
                    <ExternalLink className="size-3.5" />
                    Drive Source
                  </a>
                  <Button
                    size="sm"
                    variant="default"
                    disabled={applyingId === asset.id}
                    onClick={() => handleApplyWithAI(asset)}
                    className="h-7 text-xs px-3 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white shadow-sm shadow-sky-500/20"
                  >
                    {applyingId === asset.id ? (
                      <Loader2 className="size-3.5 animate-spin mr-1" />
                    ) : (
                      <Sparkles className="size-3.5 mr-1" />
                    )}
                    Apply with AI
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function jsonBody(data: Record<string, any>): string {
  return JSON.stringify(data);
}
