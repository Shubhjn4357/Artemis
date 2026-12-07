"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Layout,
  Music,
  Palette,
  Sliders,
  Sparkles,
  Volume2,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

interface Props {
  videoTopY: number;
  setVideoTopY: (y: number) => void;
  badgeColor: string;
  setBadgeColor: (c: string) => void;
  hookText: string;
  setHookText: (t: string) => void;
  badgeText: string;
  setBadgeText: (t: string) => void;
  fitMode: "cupoftrending" | "fill" | "fit";
  setFitMode: (m: "cupoftrending" | "fill" | "fit") => void;
  warmthBlend: boolean;
  setWarmthBlend: (w: boolean) => void;
}

const PRESET_COLORS = [
  { label: "Neon Green", hex: "#00FF66" },
  { label: "Vibrant Yellow", hex: "#FFEE00" },
  { label: "Electric Cyan", hex: "#00F0FF" },
  { label: "Gold", hex: "#FFD700" },
  { label: "Crimson", hex: "#FF0055" },
  { label: "Purple", hex: "#A855F7" },
];

export function CollapsibleOptionsPanel({
  videoTopY,
  setVideoTopY,
  badgeColor,
  setBadgeColor,
  hookText,
  setHookText,
  badgeText,
  setBadgeText,
  fitMode,
  setFitMode,
  warmthBlend,
  setWarmthBlend,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="rounded-2xl border bg-card/60 transition-all duration-200 overflow-hidden">
      {/* Collapsible Trigger Header */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex cursor-pointer items-center justify-between p-4 hover:bg-muted/30 select-none transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sliders className="size-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-semibold text-foreground">
                Framing Layout & Viral Hook Presets
              </h3>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground uppercase">
                {fitMode === "cupoftrending" ? "CupOfTrending Split" : fitMode}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              9:16 vertical reframe, dynamic hook overlays, and -14 LUFS audio warmth
            </p>
          </div>
        </div>

        <Button variant="ghost" size="sm" className="size-8 p-0 text-muted-foreground">
          {isOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </Button>
      </div>

      {/* Expanded Controls Drawer */}
      {isOpen && (
        <div className="border-t p-4 md:p-5 space-y-5 bg-background/50">
          {/* Option 1: Layout Fit Mode */}
          <div className="space-y-2">
            <Label className="text-xs font-medium">Vertical Reframing Preset</Label>
            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  id: "cupoftrending",
                  name: "CupOfTrending",
                  desc: "Split facecam top + action bottom",
                },
                {
                  id: "fill",
                  name: "Center Fill",
                  desc: "1080x1000 zoomed action crop",
                },
                {
                  id: "fit",
                  name: "Letterbox Fit",
                  desc: "Full 16:9 frame with blur padding",
                },
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setFitMode(preset.id as any)}
                  className={cn(
                    "flex flex-col items-start rounded-xl border p-2.5 text-left transition-all",
                    fitMode === preset.id
                      ? "border-foreground bg-foreground/5 shadow-xs"
                      : "border-border/60 bg-card hover:bg-muted/40"
                  )}
                >
                  <span className="text-xs font-semibold">{preset.name}</span>
                  <span className="text-[10px] text-muted-foreground mt-0.5 line-clamp-1">
                    {preset.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Option 2: Split Height Offset if CupOfTrending */}
          {fitMode === "cupoftrending" && (
            <div className="space-y-2 rounded-xl bg-muted/30 p-3 border">
              <div className="flex justify-between text-xs">
                <span className="font-medium">Facecam Split Height</span>
                <span className="tabular-nums text-muted-foreground">
                  Y = {videoTopY}px ({Math.round((videoTopY / 1920) * 100)}%)
                </span>
              </div>
              <Slider
                min={700}
                max={1200}
                step={10}
                value={[videoTopY]}
                onValueChange={([val]) => setVideoTopY(val)}
              />
            </div>
          )}

          {/* Option 3: Hook Text & Badge Overlay */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Top Hook Header</Label>
              <Input
                value={hookText}
                onChange={(e) => setHookText(e.target.value)}
                placeholder="e.g. WAIT FOR THE END 😭"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Live Badge Label</Label>
              <Input
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="e.g. 🔴 LIVE STREAM CLIP"
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Option 4: Badge Accent Color */}
          <div className="space-y-2">
            <Label className="text-xs font-medium">Live Badge Accent Color</Label>
            <div className="flex flex-wrap items-center gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setBadgeColor(c.hex)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all",
                    badgeColor.toLowerCase() === c.hex.toLowerCase()
                      ? "border-foreground bg-muted ring-1 ring-border"
                      : "border-border/60 hover:bg-muted/40"
                  )}
                >
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: c.hex }} />
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Option 5: Dual-HLS Audio Warmth */}
          <div className="flex items-center justify-between rounded-xl bg-muted/30 p-3 border">
            <div className="flex items-center gap-2.5">
              <span className="flex size-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
                <Volume2 className="size-4" />
              </span>
              <div>
                <p className="text-xs font-semibold">80/20 Vocal Warmth Mastering (-14 LUFS)</p>
                <p className="text-[11px] text-muted-foreground">
                  Blends crystal studio vocals with ambient gameplay acoustics
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWarmthBlend(!warmthBlend)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                warmthBlend
                  ? "bg-emerald-500 text-white"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {warmthBlend ? "Active" : "Off"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
