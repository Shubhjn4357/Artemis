"use client";

import { useState } from "react";
import { Sliders, Sparkles, Volume2, ShieldCheck, CheckCircle2, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";

export function AudioMasteringPanel() {
  const [warmthPct, setWarmthPct] = useState(80);
  const [deNoise, setDeNoise] = useState(true);
  const [vocalClarity, setVocalClarity] = useState(true);
  const [bassBoost, setBassBoost] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleApplyMastering = async () => {
    setIsProcessing(true);
    try {
      const res = await fetch("/api/voice/master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clip_id: "default_vocal_track",
          warmth_blend_pct: warmthPct,
          de_noise: deNoise,
          vocal_clarity: vocalClarity,
          bass_boost: bassBoost,
        }),
      });
      if (res.ok) {
        toast.success("Vocal mastering applied: 80/20 warmth blend + -14 LUFS standard!");
      }
    } catch {
      toast.error("Failed to apply audio mastering.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto rounded-2xl border bg-card/60 p-6 space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Sliders className="h-5 w-5 text-primary" />
          <h2 className="text-base font-bold">VoiceStudio 80/20 Warmth & Audio Mastering</h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Calibrate speech frequency response, remove microphone background hiss, and level to broadcast LUFS.
        </p>
      </div>

      <div className="space-y-4 text-xs">
        {/* Warmth Blend Slider */}
        <div className="rounded-xl border bg-background/80 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">80/20 Vocal Warmth Blend</span>
            <Badge variant="outline" className="text-primary text-[10px]">
              {warmthPct}% Analog Saturation
            </Badge>
          </div>
          <Slider
            value={[warmthPct]}
            onValueChange={([val]) => setWarmthPct(val)}
            min={0}
            max={100}
            step={5}
            className="w-full"
          />
          <p className="text-[11px] text-muted-foreground">
            Blends 80% warm low-mid presence (250Hz - 450Hz) with 20% crisp top-end air for high viral intimacy.
          </p>
        </div>

        {/* Toggles Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border p-3.5 bg-background/80">
            <div>
              <span className="font-semibold block text-foreground">Noise Gate & Spectral Denoising</span>
              <span className="text-[11px] text-muted-foreground">Eliminates air conditioning hum and room reverb</span>
            </div>
            <Switch checked={deNoise} onCheckedChange={setDeNoise} />
          </div>

          <div className="flex items-center justify-between rounded-xl border p-3.5 bg-background/80">
            <div>
              <span className="font-semibold block text-foreground">Vocal Clarity & De-Esser</span>
              <span className="text-[11px] text-muted-foreground">Softens harsh &quot;s&quot; and &quot;t&quot; sibilance at 6kHz</span>
            </div>
            <Switch checked={vocalClarity} onCheckedChange={setVocalClarity} />
          </div>

          <div className="flex items-center justify-between rounded-xl border p-3.5 bg-background/80">
            <div>
              <span className="font-semibold block text-foreground">Sub-Bass Voice Body</span>
              <span className="text-[11px] text-muted-foreground">Adds authoritative studio presence for phone speakers</span>
            </div>
            <Switch checked={bassBoost} onCheckedChange={setBassBoost} />
          </div>
        </div>
      </div>

      <Button
        onClick={handleApplyMastering}
        disabled={isProcessing}
        className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs gap-1.5"
      >
        <Sparkles className="h-3.5 w-3.5" />
        {isProcessing ? "Processing Mastering Filters..." : "Apply Mastering to Pipeline"}
      </Button>
    </div>
  );
}
