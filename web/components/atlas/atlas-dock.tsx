"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  CircleDot,
  Globe,
  Grid,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { AtlasGroupOrder, AtlasSurfaceMode } from "@/lib/cpp-styles-types";

interface AtlasDockProps {
  surface: AtlasSurfaceMode;
  onChangeSurface: (mode: AtlasSurfaceMode) => void;
  groupOrder: AtlasGroupOrder;
  onChangeGroupOrder: (order: AtlasGroupOrder) => void;
  onShuffle: () => void;
  motionEnabled: boolean;
  onToggleMotion: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onZoomIn: () => void;
}

const GROUP_OPTIONS: Array<{ id: AtlasGroupOrder; label: string }> = [
  { id: "collection", label: "Collection" },
  { id: "mood", label: "Mood" },
  { id: "colour", label: "Colour" },
  { id: "camera", label: "Camera" },
  { id: "light", label: "Light" },
  { id: "scale", label: "Scale" },
  { id: "movement", label: "Movement" },
  { id: "family", label: "Family" },
  { id: "number", label: "Number (001–630)" },
  { id: "name", label: "Name (A–Z)" },
];

export function AtlasDock({
  surface,
  onChangeSurface,
  groupOrder,
  onChangeGroupOrder,
  onShuffle,
  motionEnabled,
  onToggleMotion,
  onZoomOut,
  onResetZoom,
  onZoomIn,
}: AtlasDockProps) {
  const [sortOpen, setSortOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    if (!sortOpen) return;
    const onDown = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [sortOpen]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  const activeOrderLabel = GROUP_OPTIONS.find((o) => o.id === groupOrder)?.label ?? "Group by";

  return (
    <nav
      aria-label="Arrange atlas"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-20 flex items-center justify-between gap-2 sm:inset-x-7 sm:bottom-6"
    >
      {/* Left: Motion & Fullscreen */}
      <div className="atlas-glass pointer-events-auto hidden items-center gap-0.5 rounded-full p-1 sm:flex">
        <button
          type="button"
          onClick={onToggleMotion}
          aria-pressed={motionEnabled}
          aria-label={motionEnabled ? "Pause motion" : "Play motion"}
          title={motionEnabled ? "Pause motion (Space)" : "Play motion (Space)"}
          className="grid h-9 w-9 place-items-center rounded-full text-[#faf8f2] transition hover:bg-white/10 hover:text-[#ffdb86]"
        >
          {motionEnabled ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          title="Fullscreen (F)"
          className="grid h-9 w-9 place-items-center rounded-full text-[#faf8f2] transition hover:bg-white/10 hover:text-[#ffdb86]"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Center: Surface Switcher, Group/Sort, Gold Shuffle */}
      <div className="atlas-glass pointer-events-auto mx-auto flex h-[52px] items-center gap-1 rounded-[28px] p-1.5">
        <div role="group" aria-label="Surface mode" className="flex items-center gap-0.5">
          {(
            [
              { id: "globe", label: "Globe", icon: Globe },
              { id: "bubbles", label: "Bubbles", icon: CircleDot },
              { id: "drift", label: "Drift", icon: Sparkles },
              { id: "grid", label: "Index Grid", icon: Grid },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = surface === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                title={label}
                aria-label={label}
                onClick={() => onChangeSurface(id)}
                className={`grid h-10 w-10 place-items-center rounded-full transition ${
                  active ? "bg-[#faf8f2] text-[#1a1a1d]" : "text-[#dfdfe2] hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
              </button>
            );
          })}
        </div>

        <div ref={sortRef} className="relative flex items-center border-l border-white/15 pl-1">
          <button
            type="button"
            onClick={() => setSortOpen((v) => !v)}
            aria-expanded={sortOpen}
            className="flex h-10 items-center gap-2 rounded-full px-3 text-[13.5px] font-medium text-[#faf8f2] transition hover:text-[#ffdb86]"
          >
            <Layers className="h-4 w-4" />
            <span className="hidden sm:inline">{groupOrder === "number" ? "Group by" : activeOrderLabel}</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {sortOpen && (
            <div className="atlas-sheet atlas-open absolute bottom-[calc(100%+16px)] left-1/2 w-60 -translate-x-1/2 rounded-[20px] p-2">
              <div className="mb-1 px-2.5 pt-1 text-[11px] font-medium uppercase tracking-wider text-[#9d9da6]">
                Group &amp; Order
              </div>
              <div className="max-h-72 overflow-y-auto">
                {GROUP_OPTIONS.map((opt) => {
                  const active = groupOrder === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onChangeGroupOrder(opt.id);
                        setSortOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                        active ? "bg-[#ffdb86]/10 text-[#ffdb86]" : "text-[#eeeef1] hover:bg-white/10"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="h-4 w-4 text-[#ffdb86]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onShuffle}
          title="Shuffle styles (J)"
          className="flex h-10 items-center gap-1.5 rounded-full bg-[#ffdb86] px-4 text-[13.5px] font-semibold text-[#17151a] transition hover:bg-[#ffeac1] active:scale-95"
        >
          <Shuffle className="h-4 w-4" />
          <span className="hidden md:inline">Shuffle</span>
        </button>
      </div>

      {/* Right: Zoom Controls */}
      <div className="atlas-glass pointer-events-auto hidden items-center gap-0.5 rounded-full p-1 sm:flex">
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Zoom out"
          title="Zoom out (−)"
          className="grid h-9 w-9 place-items-center rounded-full text-[#faf8f2] transition hover:bg-white/10 hover:text-[#ffdb86]"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onResetZoom}
          aria-label="Fit all"
          title="Fit all (0)"
          className="grid h-9 w-9 place-items-center rounded-full text-[#faf8f2] transition hover:bg-white/10 hover:text-[#ffdb86]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Zoom in"
          title="Zoom in (+)"
          className="grid h-9 w-9 place-items-center rounded-full text-[#faf8f2] transition hover:bg-white/10 hover:text-[#ffdb86]"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
