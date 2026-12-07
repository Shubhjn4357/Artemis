"use client";

import React from "react";
import { Mic, Volume2, Waves, CheckCircle2, Sliders, Shield } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface AudioPipelineControlsProps {
  warmthBlend: boolean;
  setWarmthBlend: (enabled: boolean) => void;
}

export function AudioPipelineControls({
  warmthBlend,
  setWarmthBlend,
}: AudioPipelineControlsProps) {
  return (
    <Card className="border-border/60 bg-card/60 backdrop-blur-md shadow-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <Volume2 className="size-5 text-indigo-400" />
              Dual-HLS Audio & Warmth Mastering
            </CardTitle>
            <CardDescription>
              Hardware-synchronized dual stream muxing (0:v:0 video & 1:a:0 audio) at 192 kbps AAC stereo.
            </CardDescription>
          </div>
          <Badge variant="outline" className="border-indigo-500/40 text-indigo-400 bg-indigo-500/10">
            <CheckCircle2 className="size-3.5 mr-1 text-emerald-400" />
            192k Stereo Synced
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Visual Stream Muxing Diagram */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-background/80 border border-border/60 flex items-center gap-3">
            <div className="size-9 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 font-mono text-xs font-bold">
              0:v:0
            </div>
            <div>
              <div className="text-xs font-bold text-foreground">HLS Video Feed</div>
              <div className="text-[11px] text-muted-foreground">1080p 60fps Source</div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-background/80 border border-border/60 flex items-center gap-3">
            <div className="size-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-mono text-xs font-bold">
              1:a:0
            </div>
            <div>
              <div className="text-xs font-bold text-foreground">HLS Audio Feed</div>
              <div className="text-[11px] text-muted-foreground">192 kbps AAC Stereo</div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center gap-3">
            <div className="size-9 rounded-lg bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-300">
              <Waves className="size-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-indigo-200">Synchronized Master</div>
              <div className="text-[11px] text-indigo-300/80">0 Drift / Faststart</div>
            </div>
          </div>
        </div>

        {/* Vocal Warmth Switch */}
        <div className="p-3.5 rounded-xl border border-border/80 bg-background/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Mic className="size-4" />
            </div>
            <div>
              <Label className="text-xs font-bold block cursor-pointer">
                80/20 Warmth Vocal Mastering
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Blends 80% natural stream audio with 20% low-mid saturation for punchy presence on mobile speakers.
              </p>
            </div>
          </div>
          <Switch
            checked={warmthBlend}
            onCheckedChange={setWarmthBlend}
            aria-label="Toggle warmth mastering"
          />
        </div>
      </CardContent>
    </Card>
  );
}
