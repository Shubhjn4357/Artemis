"use client";

import React from "react";
import { MoveVertical, Sparkles, ShieldCheck, Eye, Palette } from "lucide-react";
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
  fitMode: "fill" | "fit";
  setFitMode: (mode: "fill" | "fit") => void;
}

const PRESET_COLORS = [
  { label: "Gold", hex: "#FFD700" },
  { label: "Crimson", hex: "#FF0055" },
  { label: "Cyan", hex: "#00F0FF" },
  { label: "Emerald", hex: "#10B981" },
  { label: "Purple", hex: "#A855F7" },
  { label: "Orange", hex: "#F97316" },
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
}: LayoutGeometryCustomizerProps) {
  // Height is 1000/1920 (~52.1%) in fill mode, or 608/1920 (~31.7%) in fit mode
  const actionHeightPct = fitMode === "fill" ? 52.1 : 31.7;
  const topPct = (videoTopY / 1920) * 100;

  return (
    <Card className="border-border/60 bg-card/60 backdrop-blur-md shadow-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <MoveVertical className="size-5 text-primary" />
              Viral Layout & Geometry Engine
            </CardTitle>
            <CardDescription>
              1080x1000 Center Action frame with mobile safe margins (<span className="text-amber-400">safe from YouTube header & subscribe UI</span>).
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
            Live Safe Zone Preview (9:16 Vertical)
          </div>

          <div
            className="relative w-[230px] h-[408px] rounded-[24px] bg-black border-2 border-zinc-700/80 shadow-2xl overflow-hidden select-none"
            style={{ aspectRatio: "9/16" }}
          >
            {/* Top YouTube Header Safe Margin (y < 350px -> ~18%) */}
            <div className="absolute top-0 inset-x-0 h-[18%] bg-red-500/10 border-b border-red-500/30 flex items-center justify-center pointer-events-none z-10">
              <span className="text-[9px] uppercase tracking-wider font-semibold text-red-400/80">
                YouTube Header Zone (&lt;350px)
              </span>
            </div>

            {/* Streamer Badge & Hook Line */}
            <div
              className="absolute inset-x-2 text-center pointer-events-none transition-all duration-150 z-20"
              style={{ top: `${Math.max(18, topPct - 7)}%` }}
            >
              <div
                className="text-[10px] font-bold uppercase tracking-wider drop-shadow-md truncate"
                style={{ color: badgeColor }}
              >
                {badgeText || "🔴 LIVE STREAM CLIP"}
              </div>
              <div className="text-[11px] font-black text-white leading-tight uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] truncate">
                {hookText || "WAIT FOR THE END 😭"}
              </div>
            </div>

            {/* Centered Gameplay Action Frame */}
            <div
              className="absolute inset-x-0 bg-gradient-to-br from-indigo-950 via-zinc-900 to-black border-y-2 border-emerald-500/60 transition-all duration-150 flex flex-col items-center justify-center shadow-lg"
              style={{
                top: `${topPct}%`,
                height: `${actionHeightPct}%`,
              }}
            >
              <div className="text-center px-2">
                <span className="text-[11px] font-bold text-white tracking-wide block">
                  1080x1000 Action Frame
                </span>
                <span className="text-[9px] text-emerald-400 font-mono">
                  Offset y={videoTopY}px
                </span>
              </div>

              {/* Visual Drag Handle Indicator */}
              <div className="absolute -top-3.5 right-2 px-2 py-0.5 rounded-full bg-emerald-500 text-black text-[9px] font-bold flex items-center gap-1 shadow">
                <MoveVertical className="size-2.5" /> Drag Y
              </div>
            </div>

            {/* Word-Level Pop Subtitles Safe Zone (y = 1500..1650 -> ~78..86%) */}
            <div
              className="absolute inset-x-3 text-center pointer-events-none z-20"
              style={{ top: "78%" }}
            >
              <div className="inline-block px-2 py-0.5 rounded bg-black/80 border border-yellow-400/50 text-[10px] font-black text-yellow-300 uppercase shadow-lg">
                WORD-POP SUBTITLES
              </div>
            </div>

            {/* Bottom YouTube Mobile Subscribe & Engagement Safe Margin (y > 1700px -> ~88%) */}
            <div className="absolute bottom-0 inset-x-0 h-[12%] bg-red-500/10 border-t border-red-500/30 flex items-center justify-center pointer-events-none z-10">
              <span className="text-[9px] uppercase tracking-wider font-semibold text-red-400/80">
                Channel / Subscribe Zone (&gt;1700px)
              </span>
            </div>
          </div>
        </div>

        {/* Configuration Controls */}
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Vertical Frame Position (Y-Offset)</Label>
              <span className="text-xs font-mono text-emerald-400 font-bold">{videoTopY}px</span>
            </div>
            <Slider
              min={380}
              max={580}
              step={5}
              value={[videoTopY]}
              onValueChange={([val]) => setVideoTopY(val)}
              className="py-1"
            />
            <p className="text-[11px] text-muted-foreground">
              Default is <span className="font-semibold text-foreground">480px</span> (perfect golden ratio matching top viral shorts).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Streamer Identity Badge</Label>
              <Input
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="🔴 KAI CENAT GTA 6"
                className="h-8 text-xs font-semibold"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Viral Hook Question</Label>
              <Input
                value={hookText}
                onChange={(e) => setHookText(e.target.value)}
                placeholder="WAIT FOR THE END 😭"
                className="h-8 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <Palette className="size-3.5 text-primary" />
              Badge Accent Color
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
                  <span
                    className="size-3 rounded-full border border-black/40 shadow-sm"
                    style={{ backgroundColor: color.hex }}
                  />
                  <span>{color.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <div className="text-xs font-semibold text-muted-foreground">Layout Framing:</div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={fitMode === "fill" ? "default" : "outline"}
                onClick={() => setFitMode("fill")}
                className="h-7 text-xs font-semibold"
              >
                1080x1000 Center Action (Viral Reference)
              </Button>
              <Button
                size="sm"
                variant={fitMode === "fit" ? "default" : "outline"}
                onClick={() => setFitMode("fit")}
                className="h-7 text-xs font-semibold"
              >
                Full 16:9 Letterbox
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
