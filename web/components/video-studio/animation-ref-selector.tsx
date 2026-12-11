"use client";

import { Film, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface AnimationCharacterPreset {
  id: string;
  label: string;
  medium: string;
  coat: string;
  hair: string;
  skin: string;
  bg: string;
  accent: string;
  previewGif: string;
  characterPrompt: string;
}

export const ANIMATION_REF_PRESETS: AnimationCharacterPreset[] = [
  {
    id: "paper_billions_hero",
    label: "2D Cartoon Chibi Host",
    medium: "2D Comedy Cartoon (4n+1)",
    coat: "#22C55E",
    hair: "#111827",
    skin: "#F6C7A1",
    bg: "#1A1D2E",
    accent: "#FACC15",
    previewGif: "https://upload.wikimedia.org/wikipedia/commons/b/b5/Cartoon_character_talking.gif",
    characterPrompt: "Round-headed 2D comedy creator wearing a bright emerald leather jacket, dark tousled hair, glasses, expressive brows & black ink outlines",
  },
  {
    id: "cel_anime_hero",
    label: "2D Cel Anime Protagonist",
    medium: "Wan 2.2 I2V Cel Anime",
    coat: "#1D4ED8",
    hair: "#CBD5E1",
    skin: "#FCE7F3",
    bg: "#0F172A",
    accent: "#38BDF8",
    previewGif: "https://upload.wikimedia.org/wikipedia/commons/9/93/Transparent_Cartoon_Running_Cat.gif",
    characterPrompt: "2D cel-shaded young protagonist with short silver bob hair, amber eyes, cropped navy utility jacket over white turtleneck, clean line art",
  },
  {
    id: "geoglobe_mascot",
    label: "Historical Map Mascot",
    medium: "Cartographic 2D + White Gloves",
    coat: "#DC2626",
    hair: "#FACC15",
    skin: "#F5F2EA",
    bg: "#4C7378",
    accent: "#FACC15",
    previewGif: "https://upload.wikimedia.org/wikipedia/commons/1/1d/Battle_of_Walaja.gif",
    characterPrompt: "Animated nation-silhouette mascot on matte olive-tan historical map with expressive cartoon eyes, gold crown, and white-gloved hands",
  },
  {
    id: "pixar_3d_inventor",
    label: "Stylized 3D Inventor",
    medium: "3D Rim-Lit Character",
    coat: "#7C3AED",
    hair: "#451A03",
    skin: "#EAB68D",
    bg: "#1E1B4B",
    accent: "#F472B6",
    previewGif: "https://upload.wikimedia.org/wikipedia/commons/7/75/Lego_sto_motion.gif",
    characterPrompt: "Stylized 3D animated character with warm subsurface skin, violet hoodie, bright cyan glowing lab goggles, bouncy squash-and-stretch pose",
  },
];

export interface VideoModelChoice {
  id: string;
  label: string;
  space: string;
  badge: string;
  hint: string;
}

export const VIDEO_MODEL_CHOICES: VideoModelChoice[] = [
  {
    id: "auto",
    label: "Auto Per-Shot Smart Router (Recommended)",
    space: "Model Router / I2V",
    badge: "Auto",
    hint: "Routes each shot dynamically (Seedance 2.5 -> Wan 2.2 / MiniMax H3 -> Character Animator).",
  },
  {
    id: "seedance_2_5",
    label: "Seedance 2.5 (BytePlus Draft + 30s)",
    space: "ark/seedance-2.5",
    badge: "Director Primary",
    hint: "Up to 30s multi-shot I2V & 480p Draft preview mode (requires ARK_API_KEY / SEEDANCE_API_KEY).",
  },
  {
    id: "minimax_h3",
    label: "MiniMax H3 (Best Quality + Native Audio)",
    space: "multimodalart/minimax-h3",
    badge: "1-2 clips/day Free",
    hint: "28 steps on ZeroGPU · highest quality + native sound (auto-falls back to pi-H3/LTX if quota busy).",
  },
  {
    id: "pi_h3",
    label: "pi-H3 Distilled (2-4 Steps Fast H3)",
    space: "Lakonik/pi-H3",
    badge: "Fast H3",
    hint: "Distilled 2-4 step MiniMax H3 ZeroGPU Space for rapid generation.",
  },
  {
    id: "ltx_25",
    label: "LTX-2.5 Workflow (Audio + Video)",
    space: "Lightricks/LTX-2.5",
    badge: "ZeroGPU Audio",
    hint: "LTX-2.5 ZeroGPU generation with synchronized sound synthesis.",
  },
  {
    id: "ltx_distilled",
    label: "LTX-Video Distilled (<60s Fast)",
    space: "Lightricks/ltx-video-distilled",
    badge: "<60s Fast",
    hint: "Distilled ZeroGPU LTX pipeline tuned to finish under 60 seconds.",
  },
  {
    id: "wan22_local",
    label: "Wan 2.2 Diffusers (Internal / Local)",
    space: "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
    badge: "No API key",
    hint: "Runs a verified local Wan checkpoint inside this backend. Text-to-video; no ComfyUI or paid video API.",
  },
  {
    id: "kling_4_0",
    label: "Kling 4.0 / Omni (Optional)",
    space: "kling-v4-omni",
    badge: "Omni Key",
    hint: "Optional Kling 4.0 keyframe & omni-reference video API (requires KLING keys).",
  },
  {
    id: "canvas_2d",
    label: "2D Character Storytelling Canvas",
    space: "deterministic_engine",
    badge: "Unlimited",
    hint: "Audio-synced 2D Paper Billions / GeoGlobe map characters rendered cleanly on CPU.",
  },
];

interface AnimationRefSelectorProps {
  animationMode?: string | null;
  videoModel?: string | null;
  characterPreset?: string | null;
  negativePrompt?: string | null;
  disabled?: boolean;
  onUpdate: (patch: {
    animation_mode?: string;
    video_model?: string;
    character_preset?: string;
    character_prompt?: string;
    negative_prompt?: string;
  }) => void;
}

export function AnimationRefSelector({
  animationMode = "auto_character_first",
  videoModel = "auto",
  characterPreset = "paper_billions_hero",
  negativePrompt,
  disabled = false,
  onUpdate,
}: AnimationRefSelectorProps) {
  const activePreset = ANIMATION_REF_PRESETS.find((p) => p.id === characterPreset) ?? ANIMATION_REF_PRESETS[0];
  const activeVideoModel = VIDEO_MODEL_CHOICES.find((m) => m.id === (videoModel || "auto")) ?? VIDEO_MODEL_CHOICES[0];

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Film className="size-3.5 text-primary" />
          Animation Ref &amp; Character Anchor
        </Label>
        <Badge variant="outline" className="text-[10px] gap-1">
          <Sparkles className="size-2.5" /> 4n+1 / I2V
        </Badge>
      </div>

      {/* Visual Character Anchor Preview + Animated Motion Indicators */}
      <div className="grid grid-cols-2 gap-2">
        {ANIMATION_REF_PRESETS.map((preset) => {
          const selected = preset.id === activePreset.id;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={disabled}
              onClick={() =>
                onUpdate({
                  character_preset: preset.id,
                  character_prompt: preset.characterPrompt,
                })
              }
              className={`rounded-lg border p-2 text-left transition-all ${
                selected ? "border-primary bg-background shadow-xs" : "border-border/70 bg-background/50 hover:bg-background"
              }`}
            >
              <div
                className="relative h-16 w-full overflow-hidden rounded-md border border-black/20 flex items-center justify-center"
                style={{ backgroundColor: preset.bg }}
              >
                <img
                  src={preset.previewGif}
                  alt={preset.label}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                <span
                  className="absolute bottom-1 right-1 rounded px-1 text-[8px] font-bold"
                  style={{ backgroundColor: preset.accent, color: "#111827" }}
                >
                  ANCHOR GIF
                </span>
              </div>
              <p className="mt-1.5 text-[11px] font-semibold text-foreground truncate">{preset.label}</p>
              <p className="text-[10px] text-muted-foreground truncate">{preset.medium}</p>
            </button>
          );
        })}
      </div>

      {/* Video Generation Model / Space Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-[11px] text-muted-foreground">Video Generation Model / Space</Label>
          <Badge variant="secondary" className="text-[10px]">
            {activeVideoModel.badge}
          </Badge>
        </div>
        <Select
          disabled={disabled}
          value={videoModel || "auto"}
          onValueChange={(v) => onUpdate({ video_model: v })}
        >
          <SelectTrigger className="h-8 text-xs bg-background border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {VIDEO_MODEL_CHOICES.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-[10px] text-muted-foreground leading-snug">
          {activeVideoModel.space} — {activeVideoModel.hint}
        </p>
      </div>

      {/* Animation Engine Priority Mode */}
      <div className="space-y-1.5">
        <Label className="text-[11px] text-muted-foreground">Animation Pipeline Priority</Label>
        <Select
          disabled={disabled}
          value={animationMode || "auto_character_first"}
          onValueChange={(v) => onUpdate({ animation_mode: v })}
        >
          <SelectTrigger className="h-8 text-xs bg-background border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto_character_first">Prioritize Moving Character Animation (Default)</SelectItem>
            <SelectItem value="wan22_local">Wan 2.2 Diffusers (Internal / Local)</SelectItem>
            <SelectItem value="canvas_2d_character">Audio-Synced 2D Character Canvas (Fast)</SelectItem>
            <SelectItem value="hybrid_broll_cutaway">Hybrid Documentary B-Roll Cutaway</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label className="text-[11px] text-muted-foreground">Wan 2.2 Negative Prompt (Anti-Morph Guard)</Label>
        <Input
          disabled={disabled}
          value={
            negativePrompt ??
            "morphing face, inconsistent outfit, melting hands, extra fingers, flickering lighting, static frozen frame"
          }
          onChange={(e) => onUpdate({ negative_prompt: e.target.value })}
          className="h-7 text-[11px] bg-background border-border"
        />
      </div>
    </div>
  );
}
