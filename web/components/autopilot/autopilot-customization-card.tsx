"use client";

import { useEffect, useState } from "react";
import { LumReelsStyleGallery } from "@/components/studio/lumreels-style-gallery";
import { StickmanStylePicker } from "@/components/autopilot/stickman-style-picker";
import { Play, Save, Sliders } from "lucide-react";
import { toast } from "sonner";
import { StudioSurface } from "@/components/studio/studio-surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { AnimationRefSelector } from "@/components/video-studio/animation-ref-selector";
import { CaptionStylePicker } from "@/components/video-studio/caption-style-picker";
import { TemplateStyleShelf } from "@/components/video-studio/template-style-shelf";
import { VoicePickerDialog } from "@/components/video-studio/voice-picker-dialog";
import { useStudioRegistries } from "@/hooks/use-studio-registries";
import { pickBestVoiceForLanguage } from "@/lib/voice-catalog-fallback";
import type { AutomationConfig } from "@/lib/automation-types";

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
  const { voices, styles, captionStyles } = useStudioRegistries();
  const durationLimit = Math.max(15, config?.maximum_duration_seconds ?? 180);
  const [language, setLanguage] = useState("English");
  const [videoFormat, setVideoFormat] = useState("16:9");
  const [durationSec, setDurationSec] = useState(45);
  const [visualStyleId, setVisualStyleId] = useState("stickman_a1_classic_bw");
  const [animationSkill, setAnimationSkill] = useState("stickman-video-director");
  const [voiceId, setVoiceId] = useState("en-US-GuyNeural");
  const [captionStyleId, setCaptionStyleId] = useState("kinetic_yellow_pop");
  const [researchCategory, setResearchCategory] = useState("");
  const [storyMode, setStoryMode] = useState<"auto" | "real_story" | "original_fiction" | "fantasy">("auto");
  const [customTopic, setCustomTopic] = useState("");
  const [characterGuidance, setCharacterGuidance] = useState("");
  const [animationMode, setAnimationMode] = useState("auto_character_first");
  const [videoModel, setVideoModel] = useState("auto");
  const [characterPreset, setCharacterPreset] = useState("paper_billions_hero");
  const [negativePrompt, setNegativePrompt] = useState("");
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
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setLanguage(config.languages?.[0] ?? "English");
      setVideoFormat(config.video_format ?? "16:9");
      setDurationSec(Math.min(config.target_duration_seconds ?? 45, durationLimit));
      setVisualStyleId(config.visual_style_id ?? "auto");
      setAnimationSkill((config as { animation_skill?: string }).animation_skill ?? "auto");
      setVoiceId(config.voice_id ?? "en-US-GuyNeural");
      setCaptionStyleId(config.caption_style_id ?? "kinetic_yellow_pop");
      setResearchCategory(config.research_category ?? "");
      setStoryMode(config.story_mode ?? "auto");
      setCustomTopic(config.custom_niche_prompt ?? "");
      setCharacterGuidance(config.character_guidance ?? "");
      setAnimationMode(config.animation_mode ?? "auto_character_first");
      setVideoModel(config.video_model ?? "auto");
      setCharacterPreset(config.character_preset ?? "paper_billions_hero");
      setNegativePrompt(config.negative_prompt ?? "");
      setAccentColor(config.accent_color ?? "");
      setPacingMode(config.pacing_mode ?? "snappy_1_5s");
      setCameraOverride(config.camera_override || "default");
      setAutoPublish(Boolean(config.auto_publish));
      setPublishYoutube(config.platforms?.youtube ?? true);
      setPublishInstagram(config.platforms?.instagram ?? true);
      setDailyLimit(config.daily_publish_limit ?? 1);
    });
    return () => {
      active = false;
    };
  }, [config, isDirty]);

  const handleSave = async (): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await fetch("/api/automation/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          languages: [language],
          video_format: videoFormat,
          target_duration_seconds: Math.max(15, Math.min(durationLimit, Number(durationSec) || 45)),
          visual_style_id: visualStyleId,
          animation_skill: animationSkill,
          voice_id: voiceId,
          caption_style_id: captionStyleId,
          accent_color: accentColor,
          pacing_mode: pacingMode,
          camera_override: cameraOverride === "default" ? "" : cameraOverride,
          research_category: researchCategory.trim(),
          story_mode: storyMode,
          custom_niche_prompt: customTopic.trim(),
          character_guidance: characterGuidance.trim(),
          animation_mode: animationMode,
          video_model: videoModel,
          character_preset: characterPreset,
          negative_prompt: negativePrompt.trim(),
          auto_publish: autoPublish,
          daily_publish_limit: Math.max(1, Math.min(10, Number(dailyLimit) || 1)),
          platforms: { youtube: publishYoutube, instagram: publishInstagram },
        }),
      });
      if (!res.ok) throw new Error("Failed to save Autopilot settings");
      setIsDirty(false);
      toast.success("Autopilot pipeline customization saved.");
      await onRefresh();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleRunOnce = async () => {
    setRunningOnce(true);
    try {
      const saved = await handleSave();
      if (!saved) return;
      const res = await fetch("/api/automation/run-once", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { status?: string; triggered?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to trigger Autopilot cycle");
      if (data.status === "already_running" || data.triggered === false) {
        toast.info("Autopilot cycle is already running — watch Live Rendered Preview & Activity below.");
      } else {
        toast.success("Started Autopilot Research -> Script -> Animation -> Publish cycle!");
      }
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
            Autopilot Settings
          </h2>
          <p className="text-xs text-muted-foreground">
            Select your creative direction; Autopilot routes research, narration, rendering, quality checks, and publishing from your settings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-[11px]">{language} · {durationSec}s · {videoFormat}</Badge>
        </div>
      </div>

      <details className="group rounded-xl border border-border bg-background/40">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-semibold marker:hidden">
          <span>Customize Autopilot</span>
          <span className="text-[10px] font-normal text-muted-foreground group-open:hidden">Show settings</span>
          <span className="hidden text-[10px] font-normal text-muted-foreground group-open:inline">Hide settings</span>
        </summary>
        <div className="space-y-4 border-t border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">Visual direction · {styles.length} styles</p>
            <Button type="button" size="sm" variant={visualStyleId === "auto" ? "default" : "outline"} onClick={() => { setIsDirty(true); setVisualStyleId("auto"); }}>
              Automatic style
            </Button>
          </div>
          <TemplateStyleShelf
            styles={styles}
            selectedId={visualStyleId}
            onSelect={(id) => { setIsDirty(true); setVisualStyleId(id); }}
          />
          <div className="mt-3 space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Claude Animation Skill (Anti-Slop Reel Treatment)</label>
            <select
              value={animationSkill}
              onChange={(e) => { setIsDirty(true); setAnimationSkill(e.target.value); }}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="stickman-video-director">Stickman Video Director (Default · A1–A10 / B1–B10)</option>
              <option value="lumreels">LumReels 163 Styles (AI-Coded Deterministic Scenes)</option>
              <option value="auto">Auto (Match story &amp; format)</option>
              <option value="breakdown">Breakdown (3D exploded-view device/object + labels)</option>
              <option value="graph">Graph (Minimal line-graph + live counting number)</option>
              <option value="map-route">Map Route (3D city map + route + bouncing pin + ETA)</option>
              <option value="orbit-reel">Orbit Reel (3D orbiting portrait cards)</option>
              <option value="picture-stack">Picture Stack (Floating photo cluster + focus)</option>
              <option value="ranking-list">Ranking List (S-to-F tier list)</option>
              <option value="scene-switch">Scene Switch (Full-frame background cuts)</option>
              <option value="shape-shift">Shape Shift (Circular match-cut transitions)</option>
              <option value="visual-notes">Visual Notes (Wide-to-detail close-up)</option>
            </select>
          </div>
          {animationSkill === "stickman-video-director" && (
            <div className="mt-3">
              <StickmanStylePicker
                value={visualStyleId}
                onSelect={(id) => {
                  setIsDirty(true);
                  setVisualStyleId(id);
                }}
              />
            </div>
          )}
          {animationSkill === "lumreels" && (
            <div className="mt-3 rounded-xl border border-border/60 bg-background/40 p-3">
              <LumReelsStyleGallery
                compact
                selectedIds={[visualStyleId.replace(/^lumreels_/, "")]}
                onToggleSelect={(id) => {
                  setIsDirty(true);
                  setVisualStyleId(`lumreels_${id}`);
                }}
              />
            </div>
          )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onChange={() => setIsDirty(true)}>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Script Language</Label>
          <Select
            value={language}
            onValueChange={(lang) => {
              setIsDirty(true);
              setLanguage(lang);
              if (voiceId !== "auto") {
                const matched = pickBestVoiceForLanguage(voices, lang, voiceId);
                if (matched) setVoiceId(matched.voice_id);
              }
            }}
          >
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
          <Select value={videoFormat} onValueChange={(v) => { setIsDirty(true); setVideoFormat(v); }}>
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
          <Select value={String(durationSec)} onValueChange={(v) => { setIsDirty(true); setDurationSec(Number(v)); }}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[
                { seconds: 15, label: "Fast Reel" },
                { seconds: 30, label: "Short" },
                { seconds: 45, label: "Standard" },
                { seconds: 60, label: "Deep Short" },
                { seconds: 90, label: "90s Story" },
                { seconds: 120, label: "2m Explainer" },
                { seconds: 180, label: "Maximum Short" },
                { seconds: 300, label: "5m Documentary" },
                { seconds: 600, label: "10m Video" },
              ].filter((option) => option.seconds <= durationLimit).map((option) => (
                <SelectItem key={option.seconds} value={String(option.seconds)}>
                  {option.seconds}s {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Narration Voice ({language})</Label>
          <VoicePickerDialog
            voices={voices}
            selectedVoiceId={voiceId}
            selectedLanguage={language}
            includeAutoOption
            onSelect={(v) => {
              setIsDirty(true);
              setVoiceId(v.voice_id);
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Caption Style Preview Card</Label>
          <CaptionStylePicker
            styles={captionStyles}
            selectedId={captionStyleId}
            onSelect={(c) => {
              setIsDirty(true);
              setCaptionStyleId(c.id);
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Pacing Speed</Label>
          <Select value={pacingMode} onValueChange={(v) => { setIsDirty(true); setPacingMode(v); }}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="snappy_1_5s">1.5s Snappy Cuts</SelectItem>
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

      <div className="grid gap-3 md:grid-cols-3" onChange={() => setIsDirty(true)}>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Story Discovery Mode</Label>
          <Select value={storyMode} onValueChange={(v) => { setIsDirty(true); setStoryMode(v as typeof storyMode); }}>
            <SelectTrigger className="bg-background border-border text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Auto: real stories + fiction</SelectItem>
              <SelectItem value="real_story">Verified real stories</SelectItem>
              <SelectItem value="original_fiction">Original fiction</SelectItem>
              <SelectItem value="fantasy">Fantasy &amp; folklore</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-muted-foreground">Research supplies story references; invented details stay clearly fictional.</p>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Research Category / Niche Focus (Optional)</Label>
          <Input
            placeholder="e.g. ancient civilization, quantum physics, ocean mysteries..."
            value={researchCategory}
            onChange={(e) => { setIsDirty(true); setResearchCategory(e.target.value); }}
            className="text-xs bg-background border-border"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Exact Topic Override (Optional)</Label>
          <Input
            placeholder="Leave blank to research winning topics in your category..."
            value={customTopic}
            onChange={(e) => { setIsDirty(true); setCustomTopic(e.target.value); }}
            className="text-xs bg-background border-border"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Character &amp; Setting Direction (Optional)</Label>
          <Input
            placeholder="e.g. Curious explorer with lantern inside misty ruins..."
            value={characterGuidance}
            onChange={(e) => { setIsDirty(true); setCharacterGuidance(e.target.value); }}
            className="text-xs bg-background border-border"
          />
        </div>
      </div>

      <AnimationRefSelector
        animationMode={animationMode}
        videoModel={videoModel}
        characterPreset={characterPreset}
        negativePrompt={negativePrompt}
        onUpdate={(patch) => {
          setIsDirty(true);
          if (patch.animation_mode !== undefined) setAnimationMode(patch.animation_mode);
          if (patch.video_model !== undefined) setVideoModel(patch.video_model);
          if (patch.character_preset !== undefined) setCharacterPreset(patch.character_preset);
          if (patch.character_prompt !== undefined) setCharacterGuidance(patch.character_prompt);
          if (patch.negative_prompt !== undefined) setNegativePrompt(patch.negative_prompt);
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <Switch checked={autoPublish} onCheckedChange={(v) => { setIsDirty(true); setAutoPublish(v); }} />
            <span>Auto-Publish</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <Switch checked={publishYoutube} onCheckedChange={(v) => { setIsDirty(true); setPublishYoutube(v); }} />
            <span>YouTube</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <Switch checked={publishInstagram} onCheckedChange={(v) => { setIsDirty(true); setPublishInstagram(v); }} />
            <span>Instagram</span>
          </label>
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">Daily Limit:</span>
            <Input
              type="number"
              min={1}
              max={10}
              value={dailyLimit}
              onChange={(e) => { setIsDirty(true); setDailyLimit(Number(e.target.value) || 1); }}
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
            {cycleRunning || runningOnce ? "Running Cycle..." : "Run One Autopilot Cycle"}
          </Button>
        </div>
      </div>
        </div>
      </details>
    </StudioSurface>
  );
}
