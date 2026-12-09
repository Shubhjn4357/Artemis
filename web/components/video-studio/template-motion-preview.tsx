"use client";

import { useState } from "react";
import { STYLE_PREVIEW_GIFS } from "@/lib/studio-registries-fallback";
import type { StyleTemplateItem } from "@/lib/video-studio-types";

interface TemplateMotionPreviewProps {
  template: StyleTemplateItem;
  compact?: boolean;
  accentOverride?: string | null;
}

export function TemplateMotionPreview({ template, compact = false, accentOverride }: TemplateMotionPreviewProps) {
  const palette = template.palette?.length ? template.palette : ["#0F172A", "#1E293B", "#38BDF8", "#F8FAFC"];
  const bg = palette[0];
  const accent = accentOverride || palette[2] || "#38BDF8";
  const heightCls = compact ? "h-28" : "h-36";
  const gifUrl =
    template.preview_image_url ||
    STYLE_PREVIEW_GIFS[template.template_id] ||
    "https://upload.wikimedia.org/wikipedia/commons/b/b5/Cartoon_character_talking.gif";
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-border/70 ${heightCls} select-none`}
      style={{ background: template.preview_gradient || bg }}
    >
      {!imgFailed && (
        <img
          src={gifUrl}
          alt={`${template.name} animated preview`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      )}

      {/* Subtle contrast scrim so category tags, color swatches & sample caption stay crisp over any GIF */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/45" />

      <div className="relative z-10 flex items-center justify-between gap-2 p-2">
        <span className="rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
          {template.category}
        </span>
        <div className="flex items-center gap-1 rounded-full bg-black/55 px-1.5 py-0.5 backdrop-blur-xs">
          {palette.slice(0, 4).map((hex) => (
            <span key={hex} className="size-2 rounded-full border border-white/50" style={{ backgroundColor: hex }} />
          ))}
        </div>
      </div>

      <div className="absolute inset-x-3 bottom-2 z-10 flex items-center justify-center">
        <span
          className="rounded-md bg-black/75 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide shadow-sm truncate max-w-full backdrop-blur-xs"
          style={{ color: accent }}
        >
          {template.sample_caption ?? template.subtitle_treatment}
        </span>
      </div>
    </div>
  );
}
