"use client";

import { useEffect, useState } from "react";
import { Play, Save, Sliders } from "lucide-react";
import { toast } from "sonner";
import { StudioSurface } from "@/components/studio/studio-surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { AutomationConfig } from "@/lib/automation-types";
import { DEFAULT_CAPTION_STYLES, DEFAULT_STYLES, DEFAULT_VOICES } from "@/lib/studio-registries-fallback";

interface AutopilotCustomizationCardProps {
  config?: AutomationConfig;
  cycleRunning: boolean;
  onRefresh: () => Promise<unknown>;
}

export function AutopilotCustomizationCard({
  config,
  cycleRunning,
  onRefresh,
}: AutopilotCustomizationCardProps) {
  const [language, setLanguage] = useState("English");
  const [videoFormat, setVideoFormat] = useState("16:9");
  const [durationSec, setDurationSec] = useState(45);
  const [visualStyleId, setVisualStyleId] = useState("paper_billions_comedy");
  const [voiceId, setVoiceId] = useState("en-US-GuyNeural");
  const [captionStyleId, setCaptionStyleId] = useState("kinetic_yellow_pop");
  const [customTopic, setCustomTopic] = useState("");
  const [characterGuidance, setCharacterGuidance] = useState("");
  const [accentColor, setAccentColor] = useState("");
  const [pacingMode, setPacingMode] = useState("snappy_1_5s");
  const [cameraOverride, setCameraOverride] = useState("default");
  const [autoPublish, setAutoPublish] = useState(true);
  const [publishYoutube, setPublishYoutube] = useState(true);
  const [publishInstagram, setPublishInstagram] = useState(true);
  const [dailyLimit, setDailyLimit] = useState(1);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [runningOnce, setRunningOnce] = useState(false);

  useEffect(() => {
    if (!config || isDirty) return;
    setLanguage(config.languages?.[0] ?? "English");
    setVideoFormat(config.video_format ?? "16:9");
    setDurationSec(config.target_duration_seconds ?? 45);
    setVisualStyleId(config.visual_style_id ?? "auto");
    setVoiceId(config.voice_id ?? "en-US-GuyNeural");
    setCaptionStyleId(config.caption_style_id ?? "kinetic_yellow_pop");
    setCustomTopic(config.custom_niche_prompt ?? "");
    setCharacterGuidance(config.character_guidance ?? "");
    setAccentColor(config.accent_color ?? "");
    setPacingMode(config.pacing_mode ?? "snappy_1_5s");
    setCameraOverride(config.camera_override || "default");
    setAutoPublish(Boolean(config.auto_publish));
    setPublishYoutube(config.platforms?.youtube ?? true);
    setPublishInstagram(config.platforms?.instagram ?? true);
    setDailyLimit(config.daily_publish_limit ?? 1);
  }, [config, isDirty]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/automation/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          languages: [language],
          video_format: videoFormat,
          target_duration_seconds: Math.max(15, Math.min(600, Number(durationSec) || 45)),
          visual_style_id: visualStyleId,
          voice_id: voiceId,
          caption_style_id: captionStyleId,
          accent_color: accentColor,
          pacing_mode: pacingMode,
          camera_override: cameraOverride === "default" ? "" : cameraOverride,
          custom_niche_prompt: customTopic,
          character_guidance: characterGuidance,
          auto_publish: autoPublish,
          daily_publish_limit: Math.max(1, Math.min(10, Number(dailyLimit) || 1)),
          platforms: { youtube: publishYoutube, instagram: publishInstagram },
        }),
      });
      if (!res.ok) throw new Error("Failed to save Autopilot settings");
      setIsDirty(false);
      toast.success("Autopilot pipeline customization saved.");
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleRunOnce = async () => {
    setRunningOnce(true);
    try {
      await handleSave();
      const res = await fetch("/api/automation/run-once", { method: "POST" });
      if (!res.ok) throw new Error("Failed to trigger Autopilot cycle");
      toast.success("Triggered end-to-end Autopilot generation & QA cycle.");
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cycle launch failed");
    } finally {
      setRunningOnce(false);
    }
  };

  return (
    <StudioSurface className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Sliders className="size-4 text-primary" />
            Autopilot Model, Scripting &amp; Publishing Customization
          </h2>
          <p className="text-xs text-muted-foreground">
            Runs the exact same LLM + Character Bible + 16-Recipe + Wan 2.1 + Edge TTS pipeline as Chat Studio.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-[11px]">{language} · {durationSec}s · {videoFormat}</Badge>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onChange={() => setIsDirty(true)}>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Script Language</Label>
          <Select value={language} onValueChange={setLanguage}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {["English", "Hinglish", "Hindi", "Spanish", "French", "German", "Japanese"].map((l) => (
                <SelectItem key={l} value={l}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Aspect Ratio</Label>
          <Select value={videoFormat} onValueChange={setVideoFormat}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="9:16">9:16 Vertical Shorts/Reels</SelectItem>
              <SelectItem value="16:9">16:9 Landscape YouTube</SelectItem>
              <SelectItem value="1:1">1:1 Square</SelectItem>
              <SelectItem value="4:5">4:5 Portrait</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Target Length (Seconds)</Label>
          <Select value={String(durationSec)} onValueChange={(v) => setDurationSec(Number(v))}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="15">15s Fast Reel</SelectItem>
              <SelectItem value="30">30s Short</SelectItem>
              <SelectItem value="45">45s Standard</SelectItem>
              <SelectItem value="60">60s Deep Short</SelectItem>
              <SelectItem value="120">120s (2m Explainer)</SelectItem>
              <SelectItem value="300">300s (5m Documentary)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Visual Style Recipe (16)</Label>
          <Select value={visualStyleId} onValueChange={setVisualStyleId}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Auto-Match Trend Topic</SelectItem>
              {DEFAULT_STYLES.map((st) => (
                <SelectItem key={st.template_id} value={st.template_id}>{st.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Narration Voice (24)</Label>
          <Select value={voiceId} onValueChange={setVoiceId}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Auto-Match Language</SelectItem>
              {DEFAULT_VOICES.map((v) => (
                <SelectItem key={v.voice_id} value={v.voice_id}>{v.name} ({v.language})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Caption Style Preset</Label>
          <Select value={captionStyleId} onValueChange={setCaptionStyleId}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {DEFAULT_CAPTION_STYLES.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Pacing Speed</Label>
          <Select value={pacingMode} onValueChange={(v) => { setIsDirty(true); setPacingMode(v); }}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="snappy_1_5s">1.5s Snappy Cuts (Paper Billions)</SelectItem>
              <SelectItem value="balanced_3s">3s Balanced</SelectItem>
              <SelectItem value="cinematic_5s">5s Slow Cinema</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Camera Override</Label>
          <Select value={cameraOverride} onValueChange={(v) => { setIsDirty(true); setCameraOverride(v); }}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Template Default</SelectItem>
              <SelectItem value="whip_pan + reaction_zoom">Whip Pan + Zoom</SelectItem>
              <SelectItem value="map_pan + continent_zoom">Map Pan + Zoom</SelectItem>
              <SelectItem value="slow_drone_push">Slow Drone Push</SelectItem>
              <SelectItem value="dolly_in + orbit">3D Orbit Dolly</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Accent Color Override</Label>
          <div className="flex h-9 items-center gap-2 rounded-md border border-border bg-background px-3">
            {["#22C55E", "#FACC15", "#38BDF8", "#EF4444", "#F472B6", "#F59E0B"].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => { setIsDirty(true); setAccentColor(hex); }}
                aria-label={`Set accent ${hex}`}
                className={`size-4 rounded-full border ${accentColor === hex ? "ring-2 ring-primary border-white" : "border-white/40"}`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2" onChange={() => setIsDirty(true)}>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Custom Topic / Niche Override (Optional)</Label>
          <Input
            placeholder="Leave blank for trend tournament, or set e.g. What if humans didn't need sleep..."
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            className="text-xs bg-background border-border"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Character &amp; Setting Direction (Optional)</Label>
          <Input
            placeholder="e.g. Curious inventor in neon hoodie inside futuristic workshop..."
            value={characterGuidance}
            onChange={(e) => setCharacterGuidance(e.target.value)}
            className="text-xs bg-background border-border"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <Switch checked={autoPublish} onCheckedChange={setAutoPublish} />
            <span>Auto-Publish</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <Switch checked={publishYoutube} onCheckedChange={setPublishYoutube} />
            <span>YouTube</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <Switch checked={publishInstagram} onCheckedChange={setPublishInstagram} />
            <span>Instagram</span>
          </label>
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">Daily Limit:</span>
            <Input
              type="number"
              min={1}
              max={10}
              value={dailyLimit}
              onChange={(e) => setDailyLimit(Number(e.target.value) || 1)}
              className="h-7 w-14 text-xs bg-background border-border"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => void handleSave()}>
            <Save className="size-3.5 mr-1.5" />
            {saving ? "Saving..." : "Save Settings"}
          </Button>
          <Button type="button" size="sm" disabled={runningOnce || cycleRunning} onClick={() => void handleRunOnce()}>
            <Play className="size-3.5 mr-1.5" />
            {cycleRunning || runningOnce ? "Running Cycle..." : "Create & Post 1 Video Now"}
          </Button>
        </div>
      </div>
    </StudioSurface>
  );
}
