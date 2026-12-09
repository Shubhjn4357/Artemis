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
    characterPrompt: "Stylized 3D animated character with warm subsurface skin, violet hoodie, bright cyan glowing lab goggles, bouncy squash-and-stretch pose",
  },
];

interface AnimationRefSelectorProps {
  animationMode?: string | null;
  characterPreset?: string | null;
  negativePrompt?: string | null;
  disabled?: boolean;
  onUpdate: (patch: {
    animation_mode?: string;
    character_preset?: string;
    character_prompt?: string;
    negative_prompt?: string;
  }) => void;
}

export function AnimationRefSelector({
  animationMode = "auto_character_first",
  characterPreset = "paper_billions_hero",
  negativePrompt,
  disabled = false,
  onUpdate,
}: AnimationRefSelectorProps) {
  const activePreset = ANIMATION_REF_PRESETS.find((p) => p.id === characterPreset) ?? ANIMATION_REF_PRESETS[0];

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
                className="relative h-14 w-full overflow-hidden rounded-md border border-black/20 flex items-center justify-center"
                style={{ backgroundColor: preset.bg }}
              >
                <svg viewBox="0 0 80 56" className="h-12 w-16 animate-pulse">
                  <rect x="26" y="30" width="28" height="22" rx="7" fill={preset.coat} stroke="#111827" strokeWidth="2.5" />
                  <circle cx="40" cy="18" r="12" fill={preset.skin} stroke="#111827" strokeWidth="2.5" />
                  <path d="M28,16 A12,12 0 0,1 52,16 Z" fill={preset.hair} stroke="#111827" strokeWidth="2" />
                  <circle cx="36" cy="18" r="2" fill="#111827" />
                  <circle cx="44" cy="18" r="2" fill="#111827" />
                  <path d="M36,24 Q40,27 44,24" fill="none" stroke="#991B1B" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <span
                  className="absolute bottom-1 right-1 rounded px-1 text-[8px] font-bold"
                  style={{ backgroundColor: preset.accent, color: "#111827" }}
                >
                  ANCHOR
                </span>
              </div>
              <p className="mt-1.5 text-[11px] font-semibold text-foreground truncate">{preset.label}</p>
              <p className="text-[10px] text-muted-foreground truncate">{preset.medium}</p>
            </button>
          );
        })}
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
            <SelectItem value="wan22_i2v_comfy">ComfyUI Wan 2.2 GGUF I2V (4n+1 / RIFE 32fps)</SelectItem>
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
