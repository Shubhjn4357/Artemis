"use client";

import React from "react";

export interface StickmanStyleOption {
  id: string;
  code: string;
  name: string;
  group: "A" | "B";
  description: string;
  bg: string;
  fg: string;
  accent: string;
}

export const STICKMAN_STYLES: StickmanStyleOption[] = [
  { id: "stickman_a1_classic_bw", code: "A1", name: "Classic Black & White", group: "A", description: "White lines on black for dynamic explainers", bg: "#0B0B0D", fg: "#FAFAFA", accent: "#FFFFFF" },
  { id: "stickman_a2_modern_pop", code: "A2", name: "Modern Pop", group: "A", description: "Red-beanie character with tech lighting", bg: "#131722", fg: "#F8FAFC", accent: "#EF4444" },
  { id: "stickman_a3_prehistoric_cave", code: "A3", name: "Prehistoric Cave", group: "A", description: "Short cave stories with a twist", bg: "#2B1E16", fg: "#F3E5AB", accent: "#D97706" },
  { id: "stickman_a4_cozy_storytelling", code: "A4", name: "Cozy Storytelling", group: "A", description: "Colorful everyday scenes and relatable moments", bg: "#FEF3C7", fg: "#1F2937", accent: "#F59E0B" },
  { id: "stickman_a5_historical_cartoon", code: "A5", name: "Historical Cartoon", group: "A", description: "Samurai story in Edo Japan", bg: "#1E1B18", fg: "#F5F0E6", accent: "#B91C1C" },
  { id: "stickman_a6_amber_noir", code: "A6", name: "Amber Noir", group: "A", description: "Orange-hoodie character in warm-lit city shadows", bg: "#14100E", fg: "#FDE68A", accent: "#F97316" },
  { id: "stickman_a7_rubber_hose", code: "A7", name: "Rubber Hose Animation", group: "A", description: "1930s ink-and-paint bounce", bg: "#EAE3D2", fg: "#18181B", accent: "#52525B" },
  { id: "stickman_a8_studio_ghibli", code: "A8", name: "Studio Ghibli", group: "A", description: "Lush painted skies and gentle motion", bg: "#DCFCE7", fg: "#1E3A2F", accent: "#10B981" },
  { id: "stickman_a9_voxel_sandbox", code: "A9", name: "Voxel Sandbox", group: "A", description: "Blocky 3D voxel worlds", bg: "#1E293B", fg: "#E2E8F0", accent: "#38BDF8" },
  { id: "stickman_a10_paper_stop_motion", code: "A10", name: "Paper Stop Motion", group: "A", description: "Tactile cut-paper layers & shadows", bg: "#F5F5F4", fg: "#292524", accent: "#E11D48" },
  { id: "stickman_b1_minimal_line", code: "B1", name: "Minimal Line Art", group: "B", description: "Expressive characters, key text & subtle motion", bg: "#FFFFFF", fg: "#111827", accent: "#3B82F6" },
  { id: "stickman_b2_colorful_hand_drawn", code: "B2", name: "Colorful Hand-Drawn", group: "B", description: "Quiet bedroom & drifting thought", bg: "#EFF6FF", fg: "#1E3A8A", accent: "#6366F1" },
  { id: "stickman_b3_retro_tv", code: "B3", name: "Retro TV", group: "B", description: "3 AM television mystery with rounded white characters", bg: "#0F172A", fg: "#E2E8F0", accent: "#22D3EE" },
  { id: "stickman_b4_survival_thriller", code: "B4", name: "Survival Thriller", group: "B", description: "High-contrast suspense & stark silhouettes", bg: "#09090B", fg: "#E4E4E7", accent: "#DC2626" },
  { id: "stickman_b5_avatar_explainer", code: "B5", name: "Avatar Explainer", group: "B", description: "Distinctive presenter with expressive stickmen", bg: "#F8FAFC", fg: "#0F172A", accent: "#8B5CF6" },
  { id: "stickman_b6_meme_story", code: "B6", name: "Meme Story Animation", group: "B", description: "Fast punchline cuts & reaction poses", bg: "#FEF9C3", fg: "#18181B", accent: "#EAB308" },
  { id: "stickman_b7_pixel_theater", code: "B7", name: "Pixel Theater", group: "B", description: "Retro 16-bit stage & crisp pixel sprites", bg: "#181825", fg: "#CDD6F4", accent: "#A6E3A1" },
  { id: "stickman_b8_greek_mythology", code: "B8", name: "Greek Mythology", group: "B", description: "Terracotta & marble mythic silhouettes", bg: "#451A03", fg: "#FDE68A", accent: "#F59E0B" },
  { id: "stickman_b9_whiteboard", code: "B9", name: "Whiteboard Animation", group: "B", description: "Clean marker strokes on dry-erase board", bg: "#F9FAFB", fg: "#111827", accent: "#10B981" },
  { id: "stickman_b10_slice_of_life", code: "B10", name: "Slice of Life", group: "B", description: "Warm everyday vignettes", bg: "#FFF1F2", fg: "#4C0519", accent: "#FB7185" },
];

interface StickmanStylePickerProps {
  value: string;
  onSelect: (id: string) => void;
}

export function StickmanStylePicker({ value, onSelect }: StickmanStylePickerProps) {
  const active = STICKMAN_STYLES.find((s) => s.id === value) ?? STICKMAN_STYLES[0];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-muted-foreground">Stickman Video Director (20 Styles)</span>
        <span className="font-mono text-[11px] text-primary">{active.code} · {active.name}</span>
      </div>
      <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4">
        {STICKMAN_STYLES.map((style) => {
          const selected = style.id === value;
          return (
            <button
              key={style.id}
              type="button"
              onClick={() => onSelect(style.id)}
              className={`flex flex-col items-start rounded-lg border p-2 text-left transition ${
                selected ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border/60 bg-background/60 hover:bg-muted/50"
              }`}
            >
              <div
                className="mb-1.5 flex h-8 w-full items-center justify-between rounded px-2 text-[10px] font-bold"
                style={{ backgroundColor: style.bg, color: style.fg }}
              >
                <span>{style.code}</span>
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: style.accent }} />
              </div>
              <span className="line-clamp-1 text-[11px] font-semibold">{style.name}</span>
              <span className="line-clamp-1 text-[10px] text-muted-foreground">{style.description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
