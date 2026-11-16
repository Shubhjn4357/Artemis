"use client";

import { Video, Image, Music, Type, MessageSquareQuote, Wand2, Crop } from "lucide-react";

export function ToolRail({
  activeCategory,
  onSelectCategory,
}: {
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
}) {
  const tools = [
    { id: "captions", label: "Captions", icon: MessageSquareQuote },
    { id: "effects", label: "Effects", icon: Wand2 },
    { id: "audio", label: "Audio", icon: Music },
    { id: "text", label: "Text", icon: Type },
    { id: "videos", label: "B-Roll", icon: Video },
    { id: "format", label: "Format", icon: Crop },
  ];

  return (
    <aside className="w-18 border-r border-white/10 glass-panel flex flex-col items-center py-3 shrink-0 space-y-2 select-none z-10">
      {tools.map((t) => {
        const Icon = t.icon;
        const isActive = activeCategory === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onSelectCategory(t.id)}
            className={`w-14 py-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition ${
              isActive
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <Icon className="w-4 h-4" />
            <span className="text-[10px] font-bold tracking-tight">{t.label}</span>
          </button>
        );
      })}
    </aside>
  );
}
