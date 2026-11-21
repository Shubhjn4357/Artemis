"use client";

import React from "react";
import { Bot, Radio, Sparkles, Video, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export type CreatorWorkflowMode = "sniper" | "clipper" | "blueprint";

interface Props {
  mode: CreatorWorkflowMode;
  onSelectMode: (mode: CreatorWorkflowMode) => void;
  activeCount?: number;
}

export function CreatorModeSelector({ mode, onSelectMode, activeCount = 7 }: Props) {
  const modes: Array<{
    id: CreatorWorkflowMode;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accentClass: string;
    badge: string;
  }> = [
    {
      id: "sniper",
      title: "Live Stream Sniper",
      subtitle: "Autonomous chat spike clipping",
      icon: Radio,
      accentClass: "text-red-500 bg-red-500/10 border-red-500/30",
      badge: `${activeCount} Streamers`,
    },
    {
      id: "clipper",
      title: "AI Video Ingest",
      subtitle: "URL or MP4 viral clipper",
      icon: Sparkles,
      accentClass: "text-purple-400 bg-purple-500/10 border-purple-500/30",
      badge: "Hormozi 9:16",
    },
    {
      id: "blueprint",
      title: "AI Script Blueprint",
      subtitle: "Hooks, scripts & thumbnails",
      icon: Bot,
      accentClass: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
      badge: "Gemini 2.5",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
      {modes.map((item) => {
        const Icon = item.icon;
        const isActive = mode === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectMode(item.id)}
            className={cn(
              "group relative flex items-center justify-between rounded-2xl border p-3.5 text-left transition-all duration-150 select-none",
              isActive
                ? "border-foreground bg-card shadow-sm ring-1 ring-border"
                : "border-border/60 bg-card/40 hover:border-border hover:bg-muted/40"
            )}
          >
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-xl border transition-colors",
                  isActive ? item.accentClass : "border-border/60 bg-muted text-muted-foreground"
                )}
              >
                <Icon className={cn("size-4", isActive && item.id === "sniper" && "animate-pulse")} />
              </span>
              <div>
                <p className="text-xs font-semibold leading-none text-foreground">{item.title}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{item.subtitle}</p>
              </div>
            </div>

            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors",
                isActive
                  ? "bg-foreground/10 text-foreground"
                  : "bg-muted text-muted-foreground group-hover:text-foreground"
              )}
            >
              {item.badge}
            </span>
          </button>
        );
      })}
    </div>
  );
}
