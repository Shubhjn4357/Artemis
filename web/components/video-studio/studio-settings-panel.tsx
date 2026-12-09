"use client";

import { useRef, useState } from "react";
import { Play, Square, Volume2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CaptionStylePicker } from "@/components/video-studio/caption-style-picker";
import { AnimationRefSelector } from "@/components/video-studio/animation-ref-selector";
import { StyleRecipePicker } from "@/components/video-studio/style-recipe-picker";
import { VoicePickerDialog } from "@/components/video-studio/voice-picker-dialog";
import { pickBestVoiceForLanguage } from "@/lib/voice-catalog-fallback";
import type { CaptionStyleItem, StyleTemplateItem, VideoProductionConfig, VoiceOption } from "@/lib/video-studio-types";

interface StudioSettingsPanelProps {
  config: VideoProductionConfig;
  voices: VoiceOption[];
  styles: StyleTemplateItem[];
  captionStyles?: CaptionStyleItem[];
  onChange: (next: VideoProductionConfig) => void;
  disabled?: boolean;
}

export function StudioSettingsPanel({
  config,
  voices,
  styles,
  captionStyles = [],
  onChange,
  disabled = false,
}: StudioSettingsPanelProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const selectedStyle = styles.find((s) => s.template_id === config.visual_style.template_id) ?? styles[0];
  const selectedVoice = voices.find((v) => v.voice_id === config.voice.voice_id) ?? voices[0];

  const playVoiceSample = async () => {
    if (previewPlaying && audioRef.current) {
      audioRef.current.pause();
      setPreviewPlaying(false);
      return;
    }
    try {
      setPreviewPlaying(true);
      const res = await fetch("/api/voice/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text:
            config.voice.language === "Hinglish"
              ? "Namaste creator, dekho kaise yeh story natural lagti hai."
              : "Here is a quick preview of how your story will sound.",
          voice: config.voice.voice_id,
        }),
      });
      if (!res.ok) throw new Error("Voice synthesis unavailable");
      const data = (await res.json()) as { audio_url?: string };
      if (!data.audio_url) throw new Error("No audio returned");
      const el = new Audio(data.audio_url);
      audioRef.current = el;
      el.onended = () => setPreviewPlaying(false);
      await el.play();
    } catch {
      setPreviewPlaying(false);
    }
  };

  return (
    <div className="space-y-5 text-sm text-foreground">
      {/* Script Language & Character Continuity */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Script Language</Label>
        <Select
          disabled={disabled}
          value={config.voice.language}
          onValueChange={(lang) => {
            const matched = pickBestVoiceForLanguage(voices, lang, config.voice.voice_id);
            onChange({
              ...config,
              voice: {
                ...config.voice,
                language: lang,
                voice_id: matched ? matched.voice_id : config.voice.voice_id,
              },
              subtitles: { ...config.subtitles, language: lang },
            });
          }}
        >
          <SelectTrigger className="bg-background border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["English", "Hinglish", "Hindi", "Spanish", "French", "German", "Japanese"].map((lang) => (
              <SelectItem key={lang} value={lang}>
                {lang}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Duration */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Duration</Label>
        <Select
          disabled={disabled}
          value={config.duration.mode === "auto" ? "auto" : config.duration.preset ?? "custom"}
          onValueChange={(val) => {
            if (val === "auto") {
              onChange({ ...config, duration: { mode: "auto", seconds: null, preset: null } });
            } else if (val === "custom") {
              onChange({ ...config, duration: { mode: "custom", seconds: config.duration.seconds ?? 45, preset: null } });
            } else {
              onChange({
                ...config,
                duration: {
                  mode: "preset",
                  preset: val as "short" | "standard" | "extended_short" | "long_form",
                  seconds: null,
                },
              });
            }
          }}
        >
          <SelectTrigger className="bg-background border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Auto (Script-Driven)</SelectItem>
            <SelectItem value="short">Short (15–30s)</SelectItem>
            <SelectItem value="standard">Standard (30–60s)</SelectItem>
            <SelectItem value="extended_short">Extended (60–180s)</SelectItem>
            <SelectItem value="long_form">Long-Form (3–10m)</SelectItem>
            <SelectItem value="custom">Custom Seconds</SelectItem>
          </SelectContent>
        </Select>
        {config.duration.mode === "custom" && (
          <Input
            type="number"
            min={10}
            max={3600}
            disabled={disabled}
            value={config.duration.seconds ?? 45}
            onChange={(e) =>
              onChange({ ...config, duration: { mode: "custom", seconds: Number(e.target.value) || 45, preset: null } })
            }
            className="bg-background border-border"
          />
        )}
      </div>

      {/* Aspect Ratio & Quality */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Aspect Ratio</Label>
          <Select
            disabled={disabled}
            value={config.aspect_ratio}
            onValueChange={(v) => onChange({ ...config, aspect_ratio: v as "9:16" | "16:9" | "1:1" | "4:5" })}
          >
            <SelectTrigger className="bg-background border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="9:16">9:16 Vertical</SelectItem>
              <SelectItem value="16:9">16:9 Landscape</SelectItem>
              <SelectItem value="1:1">1:1 Square</SelectItem>
              <SelectItem value="4:5">4:5 Portrait</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quality</Label>
          <Select
            disabled={disabled}
            value={config.quality}
            onValueChange={(v) => onChange({ ...config, quality: v as "data_saver" | "standard" | "high" | "maximum" })}
          >
            <SelectTrigger className="bg-background border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="data_saver">Data Saver</SelectItem>
              <SelectItem value="standard">Standard</SelectItem>
              <SelectItem value="high">High (1080p)</SelectItem>
              <SelectItem value="maximum">Maximum</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Style Template Preview */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Visual Style Recipe</Label>
        <StyleRecipePicker
          styles={styles}
          selectedId={config.visual_style.template_id}
          disabled={disabled}
          onSelect={(v) => onChange({ ...config, visual_style: { ...config.visual_style, template_id: v } })}
        />
        {selectedStyle && (
          <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-2.5">
            <p className="text-xs text-muted-foreground leading-relaxed">{selectedStyle.description}</p>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline" className="text-[10px]">
                {config.visual_style.camera_override || selectedStyle.camera_movement}
              </Badge>
              <Badge variant="secondary" className="text-[10px]">{selectedStyle.category}</Badge>
            </div>

            {/* Editable Template Tweaker */}
            <div className="space-y-2 border-t border-border/60 pt-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-muted-foreground">Accent Color</span>
                <div className="flex items-center gap-1.5">
                  {["#22C55E", "#FACC15", "#38BDF8", "#EF4444", "#F472B6", "#F59E0B"].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        onChange({
                          ...config,
                          visual_style: { ...config.visual_style, accent_color: hex },
                        })
                      }
                      aria-label={`Use accent ${hex}`}
                      className={`size-4 rounded-full border ${
                        config.visual_style.accent_color === hex ? "ring-2 ring-primary border-white" : "border-white/40"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Select
                  disabled={disabled}
                  value={config.visual_style.pacing_mode ?? "snappy_1_5s"}
                  onValueChange={(v) =>
                    onChange({ ...config, visual_style: { ...config.visual_style, pacing_mode: v } })
                  }
                >
                  <SelectTrigger className="h-7 text-[11px] bg-background border-border">
                    <SelectValue placeholder="Pacing" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="snappy_1_5s">1.5s Snappy Cuts</SelectItem>
                    <SelectItem value="balanced_3s">3s Balanced</SelectItem>
                    <SelectItem value="cinematic_5s">5s Slow Cinema</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  disabled={disabled}
                  value={config.visual_style.camera_override ?? "default"}
                  onValueChange={(v) =>
                    onChange({
                      ...config,
                      visual_style: { ...config.visual_style, camera_override: v === "default" ? null : v },
                    })
                  }
                >
                  <SelectTrigger className="h-7 text-[11px] bg-background border-border">
                    <SelectValue placeholder="Camera" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Template Camera</SelectItem>
                    <SelectItem value="whip_pan + reaction_zoom">Whip Pan + Zoom</SelectItem>
                    <SelectItem value="map_pan + continent_zoom">Map Pan + Zoom</SelectItem>
                    <SelectItem value="slow_drone_push">Slow Drone Push</SelectItem>
                    <SelectItem value="dolly_in + orbit">3D Orbit Dolly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        )}
        <Input
          disabled={disabled}
          placeholder="Optional character look & setting notes (e.g. young inventor in blue jacket)..."
          value={config.visual_style.custom_direction ?? ""}
          onChange={(e) =>
            onChange({ ...config, visual_style: { ...config.visual_style, custom_direction: e.target.value } })
          }
          className="h-8 text-xs bg-background border-border"
        />
        <AnimationRefSelector
          animationMode={config.visual_style.animation_mode ?? "auto_character_first"}
          characterPreset={config.visual_style.character_preset ?? "paper_billions_hero"}
          negativePrompt={config.visual_style.negative_prompt ?? undefined}
          disabled={disabled}
          onUpdate={(patch) =>
            onChange({
              ...config,
              visual_style: {
                ...config.visual_style,
                ...(patch.animation_mode !== undefined ? { animation_mode: patch.animation_mode } : {}),
                ...(patch.character_preset !== undefined ? { character_preset: patch.character_preset } : {}),
                ...(patch.character_prompt !== undefined ? { custom_direction: patch.character_prompt } : {}),
                ...(patch.negative_prompt !== undefined ? { negative_prompt: patch.negative_prompt } : {}),
              },
            })
          }
        />
      </div>

      {/* Voice Selector & Live Preview */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Narration Voice ({config.voice.language})</Label>
        <VoicePickerDialog
          voices={voices}
          selectedVoiceId={config.voice.voice_id}
          selectedLanguage={config.voice.language}
          disabled={disabled}
          onSelect={(v) =>
            onChange({ ...config, voice: { ...config.voice, voice_id: v.voice_id } })
          }
        />
      </div>

      {/* Caption Style Selector */}
      {captionStyles.length > 0 && (
        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Caption Style</Label>
          <CaptionStylePicker
            styles={captionStyles}
            selectedId={config.subtitles.caption_style_id ?? "kinetic_yellow_pop"}
            disabled={disabled}
            onSelect={(st) =>
              onChange({ ...config, subtitles: { ...config.subtitles, enabled: true, caption_style_id: st.id } })
            }
          />
        </div>
      )}

      {/* Toggles */}
      <div className="space-y-3 border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <Label htmlFor="studio-subs" className="text-xs font-medium">Burned-In Subtitles</Label>
          <Switch
            id="studio-subs"
            checked={config.subtitles.enabled}
            disabled={disabled}
            onCheckedChange={(checked) =>
              onChange({ ...config, subtitles: { ...config.subtitles, enabled: checked, mode: checked ? "burned_in" : "none" } })
            }
          />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="studio-music" className="text-xs font-medium">Background Audio Bed</Label>
          <Switch
            id="studio-music"
            checked={config.music_enabled}
            disabled={disabled}
            onCheckedChange={(checked) => onChange({ ...config, music_enabled: checked })}
          />
        </div>
      </div>
    </div>
  );
}
