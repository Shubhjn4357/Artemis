"use client";

import { useState } from "react";
import { Search, Sparkles, Gamepad2, Flame } from "lucide-react";

export interface PresetCardItem {
  id: string;
  name: string;
  category: "captions" | "effects" | "gameplay";
  badge: string;
  bgGradient: string;
}

export function PresetsGrid({
  activePreset,
  onSelectPreset,
}: {
  activePreset: string;
  onSelectPreset: (preset: PresetCardItem) => void;
}) {
  const [search, setSearch] = useState("");

  const presets: PresetCardItem[] = [
    { id: "hormozi", name: "Hormozi", category: "captions", badge: "Green Pill", bgGradient: "from-emerald-950/70 to-emerald-900/30" },
    { id: "mrbeast", name: "MrBeast", category: "captions", badge: "Yellow Pop", bgGradient: "from-red-950/70 to-amber-900/30" },
    { id: "neon", name: "Neon Cyber", category: "captions", badge: "Cyan Glow", bgGradient: "from-cyan-950/70 to-fuchsia-900/30" },
    { id: "tiktok", name: "TikTok", category: "captions", badge: "Pink Accent", bgGradient: "from-pink-950/70 to-rose-900/30" },
    { id: "minecraft", name: "Minecraft Split", category: "gameplay", badge: "Parkour 60fps", bgGradient: "from-emerald-950/80 to-dark-900" },
    { id: "subway", name: "Subway Split", category: "gameplay", badge: "Kinetic Loop", bgGradient: "from-indigo-950/80 to-dark-900" },
    { id: "asmr", name: "Kinetic ASMR", category: "gameplay", badge: "Fluid Waves", bgGradient: "from-purple-950/80 to-dark-900" },
    { id: "minimal", name: "Minimal", category: "captions", badge: "Slate Box", bgGradient: "from-slate-900 to-dark-900" },
  ];

  const filtered = presets.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="w-72 border-r border-white/10 glass-panel flex flex-col shrink-0 text-xs select-none">
      {/* Search Bar */}
      <div className="p-3 border-b border-white/5 space-y-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates & effects..."
            className="w-full bg-dark-900/90 border border-white/10 rounded-lg pl-8 pr-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Preset Cards List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            <span>Trending Styles</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {filtered.map((item) => {
              const isSelected = activePreset === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectPreset(item)}
                  className={`p-3 rounded-xl border text-left transition flex flex-col justify-between h-20 bg-gradient-to-br ${item.bgGradient} ${
                    isSelected
                      ? "border-emerald-500 ring-1 ring-emerald-500/40 shadow-lg shadow-emerald-500/10"
                      : "border-white/10 hover:border-white/20"
                  }`}
                >
                  <span className="font-bold text-white text-xs leading-tight">{item.name}</span>
                  <span className="text-[9px] font-mono text-emerald-400 font-medium">{item.badge}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
