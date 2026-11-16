"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/Header";
import { Layers, Check, Sparkles, Flame } from "lucide-react";
import { HoverDemoVideo } from "@/components/editor/HoverDemoVideo";

interface TemplateStyle {
  id: string;
  name: string;
  font: string;
  primaryColor: string;
  highlightColor: string;
  outlineColor: string;
  badge: string;
}

const TEMPLATES: TemplateStyle[] = [
  { id: "hormozi", name: "Hormozi Viral", font: "Montserrat Black", primaryColor: "#FFFFFF", highlightColor: "#10B981", outlineColor: "#000000", badge: "Green Pill" },
  { id: "mrbeast", name: "MrBeast Pop", font: "Komika Axis", primaryColor: "#FFFFFF", highlightColor: "#FACC15", outlineColor: "#000000", badge: "Yellow Pop" },
  { id: "neon", name: "Neon Cyber", font: "Proxima Nova", primaryColor: "#E0F2FE", highlightColor: "#06B6D4", outlineColor: "#083344", badge: "Cyan Glow" },
  { id: "tiktok", name: "TikTok Pink", font: "TikTok Display", primaryColor: "#FFFFFF", highlightColor: "#EC4899", outlineColor: "#000000", badge: "Pink Accent" },
  { id: "minimal", name: "Minimal Modern", font: "Inter Bold", primaryColor: "#F3F4F6", highlightColor: "#94A3B8", outlineColor: "#0F172A", badge: "Slate Box" },
  { id: "cinema", name: "Cinema Classic", font: "Playfair Display", primaryColor: "#FDE68A", highlightColor: "#F59E0B", outlineColor: "#451A03", badge: "Gold Serif" },
];

export default function TemplatesPage() {
  const [selected, setSelected] = useState<TemplateStyle>(TEMPLATES[0]);
  const [sampleText, setSampleText] = useState("THIS VIRAL SECRET WILL COMPLETELY BLOW YOUR MIND");
  const [activeWordIdx, setActiveWordIdx] = useState(0);
  const [fontSize, setFontSize] = useState(48);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const words = sampleText.split(/\s+/);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveWordIdx((prev) => (prev + 1) % words.length);
    }, 450);
    return () => clearInterval(timer);
  }, [words.length]);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-dark-900 select-none">
      <Header title="Templates" breadcrumb="Brand Templates" />

      <main className="flex-1 overflow-y-auto p-8 space-y-6 max-w-5xl mx-auto w-full text-xs">
        {/* Banner */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">Brand Subtitle Templates</h2>
              <p className="text-gray-400 mt-0.5">
                Hover any card for live video preview with animated word pill subtitles.
              </p>
            </div>
          </div>
        </div>

        {/* Live Subtitle Preview Stage */}
        <div className="glass-card rounded-2xl border border-white/10 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span className="font-bold text-sm text-white">Live ASS Subtitle Render Stage</span>
            </div>
            <div className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">
              60 FPS SIMULATION
            </div>
          </div>

          {/* Interactive Screen Preview Box */}
          <div className="h-44 rounded-xl bg-black border border-white/10 flex items-center justify-center p-6 relative overflow-hidden">
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl text-center select-none">
              {words.map((w, idx) => {
                const isActive = idx === activeWordIdx;
                return (
                  <span
                    key={idx}
                    style={{
                      fontSize: `${fontSize}px`,
                      color: isActive ? "#000000" : selected.primaryColor,
                      backgroundColor: isActive ? selected.highlightColor : "transparent",
                    }}
                    className={`font-black uppercase tracking-tight px-2 py-0.5 rounded-lg transition-all duration-150 transform ${
                      isActive ? "scale-110 shadow-lg shadow-emerald-500/30" : "opacity-75"
                    }`}
                  >
                    {w}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Controls Bar */}
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Sample Headline Text
              </label>
              <input
                type="text"
                value={sampleText}
                onChange={(e) => setSampleText(e.target.value)}
                className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                <span>Font Size Scale</span>
                <span className="font-mono text-emerald-400">{fontSize}px</span>
              </div>
              <input
                type="range"
                min="32"
                max="64"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer mt-2"
              />
            </div>
          </div>
        </div>

        {/* Preset Gallery with Live Hover Demo Video */}
        <div className="space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            <span>Preset Subtitle Library (Hover For Live Video)</span>
          </div>

          <div className="grid grid-cols-3 gap-4">
            {TEMPLATES.map((tmpl) => {
              const isSelected = selected.id === tmpl.id;
              const isHovered = hoveredId === tmpl.id;
              return (
                <div
                  key={tmpl.id}
                  onClick={() => setSelected(tmpl)}
                  onMouseEnter={() => setHoveredId(tmpl.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className={`p-3 rounded-xl border cursor-pointer transition flex flex-col justify-between h-40 ${
                    isSelected
                      ? "bg-dark-800 border-emerald-500 ring-1 ring-emerald-500/40"
                      : "bg-dark-900/60 border-white/5 hover:border-emerald-400/50"
                  }`}
                >
                  <div className="w-full h-20 rounded-lg overflow-hidden relative mb-2">
                    <HoverDemoVideo
                      isHovered={isHovered}
                      type="caption"
                      styleId={tmpl.id}
                      label={tmpl.name}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-white text-xs block">{tmpl.name}</span>
                      <span className="text-[10px] font-mono text-emerald-400 font-medium">{tmpl.badge}</span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
