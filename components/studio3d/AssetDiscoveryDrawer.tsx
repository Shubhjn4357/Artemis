"use client";

import React, { useState } from "react";
import { Search, Sparkles, ExternalLink, Film } from "lucide-react";
import { toast } from "sonner";

interface DiscoveredAsset {
  id: string;
  title: string;
  provider: string;
  asset_type: string;
  license: string;
  source_url?: string;
  preview_url?: string;
  relevance_score?: number;
}

interface AssetDiscoveryDrawerProps {
  onApplyInstructionResult?: (data: Record<string, unknown>) => void;
}

/**
 * Context-Aware Asset Discovery (Openverse, Wikimedia, PolyHaven, Internal Catalog)
 * & Raw-Video Autonomous Director panel wired to `/api/universal-studio/*`.
 */
export function AssetDiscoveryDrawer({ onApplyInstructionResult }: AssetDiscoveryDrawerProps) {
  const [query, setQuery] = useState("brain neuron");
  const [rawPath, setRawPath] = useState("");
  const [lipSyncMode, setLipSyncMode] = useState("caption_sync");
  const [captionFamily, setCaptionFamily] = useState("kinetic");
  const [assets, setAssets] = useState<DiscoveredAsset[]>([]);
  const [busy, setBusy] = useState(false);

  const searchAssets = async () => {
    if (!query.trim()) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/universal-studio/assets/search?q=${encodeURIComponent(query)}&external=true`);
      const d = await r.json();
      setAssets(d.assets || []);
      toast.success(`Found ${(d.assets || []).length} licensed assets`);
    } catch {
      toast.error("Asset search failed");
    } finally {
      setBusy(false);
    }
  };

  const runRawProduce = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/universal-studio/raw-produce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction: query,
          raw_video_path: rawPath.trim() || null,
          narration_text: query,
          lip_sync_mode: lipSyncMode,
          caption_family: captionFamily,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || "Raw production failed");
      if (d.reference_board) setAssets(d.reference_board);
      onApplyInstructionResult?.(d);
      toast.success(`Checkpointed job ${d.job_id} complete (${(d.credits_manifest || []).length} credits logged)`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Raw production failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 border-t border-white/10 bg-[#101219] p-2.5 text-xs text-zinc-200">
      <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
        <Film className="h-3.5 w-3.5" />
        AI DIRECTOR &amp; ASSET RESEARCH
      </div>
      <input
        value={rawPath}
        onChange={(e) => setRawPath(e.target.value)}
        placeholder="Optional raw video path (e.g. D:\...\clip.mp4)"
        className="rounded border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-white outline-none focus:border-emerald-400"
      />
      <div className="flex gap-1">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Concept / narration / search..."
          className="min-w-0 flex-1 rounded border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-white outline-none focus:border-sky-400"
        />
        <button
          type="button"
          disabled={busy}
          onClick={searchAssets}
          className="rounded bg-sky-500 px-2 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-400"
          title="Search Openverse, Wikimedia, PolyHaven & Catalog"
        >
          <Search className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-1">
        <select
          value={lipSyncMode}
          onChange={(e) => setLipSyncMode(e.target.value)}
          className="rounded border border-white/10 bg-black/40 px-1.5 py-1 text-[10px]"
        >
          <option value="caption_sync">Mode A: Caption Sync</option>
          <option value="viseme_2d">Mode B: 2D Viseme</option>
          <option value="rigged_3d">Mode C: 3D Rig</option>
          <option value="photoreal_face">Mode D: MuseTalk</option>
        </select>
        <select
          value={captionFamily}
          onChange={(e) => setCaptionFamily(e.target.value)}
          className="rounded border border-white/10 bg-black/40 px-1.5 py-1 text-[10px]"
        >
          <option value="kinetic">Shader: Kinetic RGB</option>
          <option value="social">Shader: Social Neon</option>
          <option value="futuristic">Shader: Holographic</option>
          <option value="technical">Shader: Scanlines</option>
          <option value="cinematic">Shader: Gradient</option>
        </select>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={runRawProduce}
        className="flex items-center justify-center gap-1 rounded bg-emerald-500 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
      >
        <Sparkles className="h-3.5 w-3.5" />
        Run Checkpointed AI Director
      </button>

      {assets.length > 0 && (
        <div className="max-h-36 space-y-1 overflow-y-auto pt-1">
          {assets.map((a, i) => (
            <div key={`${a.id}-${i}`} className="flex items-center justify-between rounded bg-white/5 px-2 py-1 text-[10px]">
              <div className="min-w-0 flex-1 pr-1">
                <div className="truncate font-semibold text-white">{a.title}</div>
                <div className="truncate text-[9px] text-zinc-400">
                  {a.provider} · {a.license}
                </div>
              </div>
              {a.source_url && (
                <a href={a.source_url} target="_blank" rel="noreferrer" className="text-sky-400 hover:text-sky-300">
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
