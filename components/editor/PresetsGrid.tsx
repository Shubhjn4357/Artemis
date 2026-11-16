"use client";

import { useState } from "react";
import { Search, Flame } from "lucide-react";
import { HoverDemoVideo } from "./HoverDemoVideo";

export interface PresetCardItem {
  id: string;
  name: string;
  category: "captions" | "effects" | "gameplay";
  badge: string;
  bgGradient: string;
}

const EFFECT_TAGS = ["all", "blur", "zoom", "retro", "shake", "rainbow"];

const TRENDING_EFFECTS = [
  { id: "sharpen", name: "Sharpen", tag: "blur", gradient: "from-blue-600/60 to-indigo-900/60" },
  { id: "spooky_night", name: "Spooky Night", tag: "retro", gradient: "from-amber-600/60 to-red-950/60" },
  { id: "retro_shake", name: "Retro Shake", tag: "shake", gradient: "from-emerald-600/60 to-teal-950/60" },
  { id: "auto_style", name: "Auto Style", tag: "rainbow", gradient: "from-fuchsia-600/60 to-purple-950/60" },
  { id: "dark_night", name: "Dark Night", tag: "retro", gradient: "from-cyan-600/60 to-blue-950/60" },
  { id: "diamond", name: "Diamond", tag: "rainbow", gradient: "from-yellow-500/60 to-amber-900/60" },
  { id: "multi_pass", name: "Multi Pass", tag: "blur", gradient: "from-pink-600/60 to-rose-950/60" },
  { id: "bright_cam", name: "Bright Camera", tag: "zoom", gradient: "from-teal-500/60 to-emerald-950/60" },
  { id: "play_day", name: "Play Day", tag: "retro", gradient: "from-red-500/60 to-orange-950/60" },
  { id: "cartoon", name: "Cartoon Style", tag: "rainbow", gradient: "from-rose-500/60 to-pink-950/60" },
];

const FOR_YOU_EFFECTS = [
  { id: "betamax", name: "Betamax", tag: "retro", gradient: "from-slate-700 to-zinc-900" },
  { id: "low_quality", name: "Low Quality", tag: "retro", gradient: "from-amber-700 to-stone-900" },
  { id: "retro_shake_2", name: "Retro Shake 2", tag: "shake", gradient: "from-purple-800 to-indigo-950" },
  { id: "dizzy", name: "Dizzy Zoom", tag: "zoom", gradient: "from-blue-800 to-teal-950" },
  { id: "retro_shake_3", name: "Retro Shake 3", tag: "shake", gradient: "from-cyan-800 to-sky-950" },
];

const CAPTION_PRESETS: PresetCardItem[] = [
  { id: "hormozi", name: "Hormozi", category: "captions", badge: "Green Pill", bgGradient: "from-emerald-950/70 to-emerald-900/30" },
  { id: "mrbeast", name: "MrBeast", category: "captions", badge: "Yellow Pop", bgGradient: "from-red-950/70 to-amber-900/30" },
  { id: "neon", name: "Neon Cyber", category: "captions", badge: "Cyan Glow", bgGradient: "from-cyan-950/70 to-fuchsia-900/30" },
  { id: "tiktok", name: "TikTok", category: "captions", badge: "Pink Accent", bgGradient: "from-pink-950/70 to-rose-900/30" },
  { id: "minimal", name: "Minimal", category: "captions", badge: "Slate Box", bgGradient: "from-slate-900 to-dark-900" },
];

const GAMEPLAY_PRESETS: PresetCardItem[] = [
  { id: "minecraft", name: "Minecraft Split", category: "gameplay", badge: "Parkour 60fps", bgGradient: "from-emerald-950/80 to-dark-900" },
  { id: "subway", name: "Subway Split", category: "gameplay", badge: "Kinetic Loop", bgGradient: "from-indigo-950/80 to-dark-900" },
  { id: "asmr", name: "Kinetic ASMR", category: "gameplay", badge: "Fluid Waves", bgGradient: "from-purple-950/80 to-dark-900" },
];

export function PresetsGrid({
  activeCategory,
  activePreset,
  activeEffect,
  hookTitle,
  duckingDb,
  onSelectPreset,
  onSelectEffect,
  onChangeHookTitle,
  onChangeDucking,
}: {
  activeCategory: string;
  activePreset: string;
  activeEffect: string;
  hookTitle: string;
  duckingDb: number;
  onSelectPreset: (preset: PresetCardItem) => void;
  onSelectEffect: (effectName: string) => void;
  onChangeHookTitle: (title: string) => void;
  onChangeDucking: (db: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [activeTag, setActiveTag] = useState("all");
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);

  const filterEffect = (item: { name: string; tag: string }) => {
    const matchSearch = item.name.toLowerCase().includes(search.toLowerCase());
    const matchTag = activeTag === "all" || item.tag === activeTag;
    return matchSearch && matchTag;
  };

  const renderEffectBtn = (fx: typeof TRENDING_EFFECTS[0]) => (
    <button
      key={fx.id}
      onClick={() => onSelectEffect(fx.name)}
      onMouseEnter={() => setHoveredCard(fx.id)}
      onMouseLeave={() => setHoveredCard(null)}
      className={`rounded-xl overflow-hidden border p-1 text-center transition flex flex-col items-center gap-1 group ${
        activeEffect === fx.name
          ? "border-emerald-500 ring-1 ring-emerald-500/40"
          : "border-white/10 hover:border-emerald-400/50"
      }`}
    >
      <div className="w-full h-14 rounded-lg overflow-hidden relative">
        <HoverDemoVideo
          isHovered={hoveredCard === fx.id}
          type="effect"
          styleId={fx.id}
          gradient={fx.gradient}
          label={fx.name}
        />
      </div>
      <span className="text-[10px] font-bold text-gray-200 truncate w-full">{fx.name}</span>
    </button>
  );

  return (
    <div className="w-80 border-r border-white/10 glass-panel flex flex-col shrink-0 text-xs select-none">
      <div className="p-3 border-b border-white/5 space-y-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${activeCategory}...`}
            className="w-full bg-dark-900/90 border border-white/10 rounded-lg pl-8 pr-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {activeCategory === "effects" && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {EFFECT_TAGS.map((tag) => (
              <button
                key={tag}
                onClick={() => setActiveTag(tag)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase transition shrink-0 ${
                  activeTag === tag
                    ? "bg-emerald-500 text-black font-extrabold"
                    : "bg-dark-800 text-gray-400 hover:text-white"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* VIEW 1: EFFECTS (Hover live preview on demo video) */}
        {activeCategory === "effects" && (
          <div className="space-y-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>Trending (Hover for Live Video)</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {TRENDING_EFFECTS.filter(filterEffect).map(renderEffectBtn)}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">For You</div>
              <div className="grid grid-cols-3 gap-2">
                {FOR_YOU_EFFECTS.filter(filterEffect).map(renderEffectBtn)}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: CAPTIONS (Hover live preview on demo video) */}
        {activeCategory === "captions" && (
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">
              Caption Styles (Hover to Preview Video)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CAPTION_PRESETS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => onSelectPreset(item)}
                  onMouseEnter={() => setHoveredCard(item.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                  className={`p-2 rounded-xl border text-left transition flex flex-col justify-between h-24 ${
                    activePreset === item.id
                      ? "border-emerald-500 ring-1 ring-emerald-500/40 bg-dark-800"
                      : "border-white/10 hover:border-emerald-400/50 bg-dark-900/60"
                  }`}
                >
                  <div className="w-full h-11 rounded-lg overflow-hidden relative mb-1">
                    <HoverDemoVideo
                      isHovered={hoveredCard === item.id}
                      type="caption"
                      styleId={item.id}
                      gradient={item.bgGradient}
                      label={item.name}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-xs">{item.name}</span>
                    <span className="text-[9px] font-mono text-emerald-400 font-medium">{item.badge}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* VIEW 3: TEXT & HOOK EDITING */}
        {activeCategory === "text" && (
          <div className="space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Upper Hook Headline</div>
            <textarea
              value={hookTitle}
              onChange={(e) => onChangeHookTitle(e.target.value)}
              rows={3}
              className="w-full bg-dark-900 border border-white/10 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 leading-snug"
              placeholder="Enter hook headline (0.0s - 3.5s)..."
            />
          </div>
        )}

        {/* VIEW 4: AUDIO & DUCKING */}
        {activeCategory === "audio" && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-dark-900 border border-white/5 space-y-2">
              <div className="text-[10px] font-bold text-gray-300 flex items-center justify-between">
                <span>Auto-Ducking Bed</span>
                <span className="font-mono text-emerald-400">{duckingDb} dB</span>
              </div>
              <input
                type="range"
                min="-30"
                max="-6"
                step="2"
                value={duckingDb}
                onChange={(e) => onChangeDucking(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* VIEW 5: FORMAT & GAMEPLAY */}
        {(activeCategory === "format" || activeCategory === "videos") && (
          <div className="space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Split Gameplay Overlay (Hover to Preview)
            </div>
            <div className="grid grid-cols-1 gap-2">
              {GAMEPLAY_PRESETS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => onSelectPreset(item)}
                  onMouseEnter={() => setHoveredCard(item.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                  className={`p-2.5 rounded-xl border text-left transition flex items-center justify-between ${
                    activePreset === item.id
                      ? "border-cyan-500 ring-1 ring-cyan-500/40 bg-dark-800"
                      : "border-white/10 hover:border-cyan-400/50 bg-dark-900/60"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-12 h-10 rounded-lg overflow-hidden relative shrink-0">
                      <HoverDemoVideo
                        isHovered={hoveredCard === item.id}
                        type="gameplay"
                        styleId={item.id}
                        gradient={item.bgGradient}
                        label={item.name}
                      />
                    </div>
                    <div>
                      <span className="font-bold text-white text-xs block">{item.name}</span>
                      <span className="text-[9px] font-mono text-cyan-400">{item.badge}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
