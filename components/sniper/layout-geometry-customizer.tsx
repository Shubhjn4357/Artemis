"use client";

import React from "react";
import { MoveVertical, Sparkles, ShieldCheck, Eye, Palette, SplitSquareVertical } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface LayoutGeometryCustomizerProps {
  videoTopY: number;
  setVideoTopY: (y: number) => void;
  badgeColor: string;
  setBadgeColor: (color: string) => void;
  hookText: string;
  setHookText: (t: string) => void;
  badgeText: string;
  setBadgeText: (t: string) => void;
  fitMode: "cupoftrending" | "fill" | "fit";
  setFitMode: (mode: "cupoftrending" | "fill" | "fit") => void;
  facecamCorner?: string;
  setFacecamCorner?: (corner: string) => void;
}

const PRESET_COLORS = [
  { label: "Neon Green", hex: "#00FF66" },
  { label: "Vibrant Yellow", hex: "#FFEE00" },
  { label: "Cyan", hex: "#00F0FF" },
  { label: "Gold", hex: "#FFD700" },
  { label: "Crimson", hex: "#FF0055" },
  { label: "Purple", hex: "#A855F7" },
];

const CORNER_PRESETS = [
  { id: "auto", label: "Auto (AI)" },
  { id: "top-left", label: "Top-Left (Kai)" },
  { id: "top-right", label: "Top-Right (Speed)" },
  { id: "bottom-left", label: "Bottom-Left" },
  { id: "bottom-right", label: "Bottom-Right" },
];

export function LayoutGeometryCustomizer({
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
  facecamCorner = "auto",
  setFacecamCorner,
}: LayoutGeometryCustomizerProps) {
  const isSplit = fitMode === "cupoftrending";
  const splitPct = (videoTopY / 1920) * 100;
  const actionHeightPct = fitMode === "fill" ? 52.1 : fitMode === "fit" ? 31.7 : 100 - splitPct;

  return (
    <Card className="border-border/60 bg-card/60 backdrop-blur-md shadow-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <SplitSquareVertical className="size-5 text-emerald-400" />
              Viral Layout & Geometry Engine
            </CardTitle>
            <CardDescription>
              {isSplit
                ? "@cupoftrending Dual Split: Full-bleed reaction + gameplay with seam captions."
                : "Centered Action frame with mobile-safe upper title and lower subtitle zones."}
            </CardDescription>
          </div>
          <Badge variant="outline" className="border-emerald-500/40 text-emerald-400 bg-emerald-500/10">
            <ShieldCheck className="size-3.5 mr-1" />
            100% Mobile Safe
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Visual Canvas (9:16 Phone Simulation) */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center p-3 rounded-xl bg-black/40 border border-white/5">
          <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1.5 font-medium">
            <Eye className="size-3.5" />
            Live Preview ({isSplit ? "CupOfTrending Split" : "Action View"})
          </div>

          <div
            className="relative w-[220px] h-[391px] rounded-[22px] bg-black border-2 border-zinc-700 shadow-2xl overflow-hidden select-none"
            style={{ aspectRatio: "9/16" }}
          >
            {isSplit ? (
              <>
                <div
                  className="absolute inset-x-0 top-0 bg-gradient-to-b from-zinc-800 to-black flex flex-col items-center justify-center border-b-2"
                  style={{ height: `${splitPct}%`, borderColor: badgeColor }}
                >
                  <span className="text-[10px] font-bold text-white/90 uppercase">Facecam ({facecamCorner})</span>
                  <span className="text-[9px] font-mono text-zinc-400">Height: {videoTopY}px</span>
                </div>

                <div className="absolute inset-x-2 text-center pointer-events-none z-30" style={{ top: `${splitPct - 4}%` }}>
                  <div
                    className="inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase shadow-lg"
                    style={{ backgroundColor: badgeColor, color: "#000" }}
                  >
                    {badgeText || "🔴 LIVE GTA 6"}
                  </div>
                  <div className="text-[11px] font-black text-white uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,1)] tracking-wide">
                    POP CAPTIONS ON SEAM
                  </div>
                </div>

                <div
                  className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-indigo-950 to-zinc-950 flex flex-col items-center justify-center"
                  style={{ height: `${100 - splitPct}%` }}
                >
                  <span className="text-[11px] font-black text-white/95 uppercase">Gameplay Action</span>
                  <span className="text-[9px] text-emerald-400 font-mono">Height: {1920 - videoTopY}px</span>
                </div>
              </>
            ) : (
              <>
                <div className="absolute top-0 inset-x-0 h-[18%] bg-red-500/10 border-b border-red-500/30 flex items-center justify-center pointer-events-none z-10">
                  <span className="text-[9px] uppercase font-semibold text-red-400/80">Header (&lt;350px)</span>
                </div>
                <div className="absolute inset-x-2 text-center pointer-events-none z-20" style={{ top: `${Math.max(18, splitPct - 7)}%` }}>
                  <div className="text-[10px] font-bold uppercase truncate" style={{ color: badgeColor }}>{badgeText || "🔴 LIVE CLIP"}</div>
                  <div className="text-[11px] font-black text-white uppercase drop-shadow truncate">{hookText || "WAIT FOR THE END 😭"}</div>
                </div>
                <div
                  className="absolute inset-x-0 bg-zinc-900 border-y-2 border-emerald-500/60 flex flex-col items-center justify-center shadow-lg"
                  style={{ top: `${splitPct}%`, height: `${actionHeightPct}%` }}
                >
                  <span className="text-[11px] font-bold text-white block">1080x1000 Action Frame</span>
                  <span className="text-[9px] text-emerald-400 font-mono">y={videoTopY}px</span>
                </div>
                <div className="absolute inset-x-3 text-center pointer-events-none z-20" style={{ top: "78%" }}>
                  <div className="inline-block px-2 py-0.5 rounded bg-black/80 border border-yellow-400/50 text-[10px] font-black text-yellow-300 uppercase shadow-lg">
                    WORD-POP SUBTITLES
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Configuration Controls */}
        <div className="lg:col-span-7 space-y-3.5">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Layout Preset Style</Label>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={fitMode === "cupoftrending" ? "default" : "outline"}
                onClick={() => { setFitMode("cupoftrending"); setVideoTopY(920); }}
                className="h-8 text-xs font-bold gap-1.5"
              >
                <Sparkles className="size-3.5 text-yellow-400" />
                CupOfTrending (Dual Split)
              </Button>
              <Button
                size="sm"
                variant={fitMode === "fill" ? "default" : "outline"}
                onClick={() => { setFitMode("fill"); setVideoTopY(480); }}
                className="h-8 text-xs font-semibold"
              >
                1080x1000 Center Action
              </Button>
              <Button
                size="sm"
                variant={fitMode === "fit" ? "default" : "outline"}
                onClick={() => { setFitMode("fit"); setVideoTopY(656); }}
                className="h-8 text-xs font-semibold"
              >
                16:9 Letterbox
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">{isSplit ? "Dividing Seam (Y-Split)" : "Vertical Offset"}</Label>
              <span className="text-xs font-mono text-emerald-400 font-bold">{videoTopY}px</span>
            </div>
            <Slider
              min={isSplit ? 700 : 380}
              max={isSplit ? 1150 : 680}
              step={5}
              value={[videoTopY]}
              onValueChange={([val]) => setVideoTopY(val)}
              className="py-1"
            />
            <p className="text-[11px] text-muted-foreground">
              {isSplit ? "Default 920px (48% top reaction, 52% bottom gameplay — @cupoftrending ratio)." : "Default 480px (golden ratio centering)."}
            </p>
          </div>

          {isSplit && setFacecamCorner && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Streamer Webcam Location</Label>
              <div className="flex flex-wrap gap-1.5">
                {CORNER_PRESETS.map((c) => (
                  <Button
                    key={c.id}
                    size="sm"
                    variant={facecamCorner === c.id ? "secondary" : "outline"}
                    onClick={() => setFacecamCorner(c.id)}
                    className="h-7 text-[11px] px-2.5"
                  >
                    {c.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Streamer Seam Badge</Label>
              <Input
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="🔴 KAI CENAT GTA 6"
                className="h-8 text-xs font-semibold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Hook Title Text</Label>
              <Input
                value={hookText}
                onChange={(e) => setHookText(e.target.value)}
                placeholder="WAIT FOR THE END 😭"
                className="h-8 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-0.5">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <Palette className="size-3.5 text-primary" /> Accent & Seam Color
            </Label>
            <div className="flex flex-wrap gap-2">
              {PRESET_COLORS.map((color) => (
                <button
                  key={color.hex}
                  type="button"
                  onClick={() => setBadgeColor(color.hex)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${
                    badgeColor.toLowerCase() === color.hex.toLowerCase()
                      ? "border-white bg-white/10 ring-2 ring-primary/40"
                      : "border-border/60 hover:bg-muted/40"
                  }`}
                >
                  <span className="size-3 rounded-full border border-black/40" style={{ backgroundColor: color.hex }} />
                  <span>{color.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
