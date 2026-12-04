"use client";

import React from "react";
import { Box, Globe, Layers, Sparkles, User } from "lucide-react";

export type StudioAssetCategory = "character" | "prop" | "material" | "world";

export interface StudioAssetCardItem {
  id: string;
  name: string;
  category: StudioAssetCategory;
  subtitle: string;
  geometryType?: string;
  color: string;
  accent?: string;
  roughness?: number;
  metalness?: number;
  environmentPreset?: {
    skyColor: string;
    fogColor: string;
    ambientIntensity: number;
  };
}

interface AssetPreviewCardProps {
  item: StudioAssetCardItem;
  onSelect: (item: StudioAssetCardItem) => void;
}

/**
 * Reusable drag-and-drop preview card for 3D Characters, Props, PBR Materials, and Worlds.
 * Emits standard `application/json` (for PBR materials) or `text/plain` (for 3D geometry drops).
 */
export function AssetPreviewCard({ item, onSelect }: AssetPreviewCardProps) {
  const handleDragStart = (e: React.DragEvent<HTMLButtonElement>) => {
    if (item.category === "material") {
      e.dataTransfer.setData(
        "application/json",
        JSON.stringify({
          type: "material",
          material: {
            color: item.color,
            roughness: item.roughness ?? 0.35,
            metalness: item.metalness ?? 0.25,
          },
        }),
      );
    } else if (item.geometryType) {
      e.dataTransfer.setData("text/plain", item.geometryType);
    }
    e.dataTransfer.effectAllowed = "copy";
  };

  const Icon =
    item.category === "character"
      ? User
      : item.category === "world"
        ? Globe
        : item.category === "material"
          ? Layers
          : Box;

  return (
    <button
      type="button"
      draggable
      onDragStart={handleDragStart}
      onClick={() => onSelect(item)}
      className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#18181f] text-left transition hover:border-sky-400/60 hover:bg-[#1f1f29] active:scale-[0.98]"
      title={`Drag onto 3D viewport or click to apply ${item.name}`}
    >
      <div
        className="relative flex h-20 w-full items-center justify-center overflow-hidden"
        style={{
          background:
            item.category === "material"
              ? `radial-gradient(circle at 30% 25%, #ffffffaa 0%, ${item.color} 45%, #09090d 100%)`
              : item.category === "world"
                ? `linear-gradient(160deg, ${item.color} 0%, ${item.accent || "#090d16"} 100%)`
                : `linear-gradient(145deg, #1f2433 0%, ${item.color}33 100%)`,
        }}
      >
        <div
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 shadow-lg backdrop-blur-sm transition-transform group-hover:scale-110"
          style={{ backgroundColor: `${item.color}cc` }}
        >
          <Icon className="h-5 w-5 text-white drop-shadow" />
        </div>
        <span className="absolute right-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/80">
          {item.category}
        </span>
        {item.category === "material" && (
          <span className="absolute bottom-1 left-1.5 flex items-center gap-1 rounded bg-black/65 px-1.5 py-0.5 text-[9px] text-sky-300">
            <Sparkles className="h-2.5 w-2.5" />
            R:{(item.roughness ?? 0.3).toFixed(1)} M:{(item.metalness ?? 0.2).toFixed(1)}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-0.5 p-2">
        <span className="truncate text-xs font-semibold text-white">{item.name}</span>
        <span className="truncate text-[10px] text-zinc-400">{item.subtitle}</span>
      </div>
    </button>
  );
}
