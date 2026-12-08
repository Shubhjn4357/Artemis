"use client";

import type { StyleTemplateItem } from "@/lib/video-studio-types";

interface TemplateMotionPreviewProps {
  template: StyleTemplateItem;
  compact?: boolean;
  accentOverride?: string | null;
}

export function TemplateMotionPreview({ template, compact = false, accentOverride }: TemplateMotionPreviewProps) {
  const palette = template.palette?.length ? template.palette : ["#0F172A", "#1E293B", "#38BDF8", "#F8FAFC"];
  const bg = palette[0];
  const card = palette[1] ?? bg;
  const accent = accentOverride || palette[2] || "#38BDF8";
  const ink = palette[3] ?? "#FFFFFF";
  const arch = template.motion_archetype ?? "dolly_letterbox";
  const heightCls = compact ? "h-28" : "h-36";
  const isLight = ["#F5F2EA", "#FFFDF7", "#F4EDE0", "#FEF08A"].includes(bg.toUpperCase());
  const captionBg = isLight ? "rgba(17,17,17,0.88)" : "rgba(0,0,0,0.62)";

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-border/70 ${heightCls} select-none`}
      style={{ background: bg }}
    >
      {/* Archetype-specific live motion layer */}
      {arch === "swiss_snap" && (
        <div className="absolute inset-0 grid grid-cols-4 gap-px opacity-80 p-2">
          <div className="border-r border-black/15" />
          <div className="border-r border-black/15" />
          <div className="border-r border-black/15" />
          <div
            className="absolute top-3 left-3 h-7 w-14 animate-[pulse_1.4s_steps(2)_infinite]"
            style={{ backgroundColor: accent }}
          />
          <div
            className="absolute top-5 right-4 h-2 w-20"
            style={{ backgroundColor: card }}
          />
        </div>
      )}

      {arch === "cyber_scan" && (
        <div className="absolute inset-0">
          <div
            className="absolute inset-0 opacity-25"
            style={{
              backgroundImage: `repeating-linear-gradient(0deg, ${accent} 0px, transparent 1px, transparent 6px)`,
            }}
          />
          <div
            className="absolute inset-x-0 h-1 shadow-[0_0_12px_2px_currentColor] animate-bounce"
            style={{ top: "34%", backgroundColor: accent, color: accent }}
          />
        </div>
      )}

      {arch === "crt_terminal" && (
        <div className="absolute inset-0 p-2.5 font-mono text-[10px] leading-tight" style={{ color: accent }}>
          <div className="opacity-70">$ init_story --fps 30</div>
          <div className="mt-1 flex items-center gap-1">
            <span>&gt; rendering_beat_03</span>
            <span className="inline-block h-3 w-1.5 animate-pulse" style={{ backgroundColor: accent }} />
          </div>
        </div>
      )}

      {arch === "bar_riser" && (
        <div className="absolute inset-x-4 bottom-8 top-4 flex items-end gap-2">
          {[35, 58, 42, 88, 70].map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-sm transition-all duration-700 animate-pulse"
              style={{
                height: `${h}%`,
                backgroundColor: i === 3 ? accent : card,
                animationDelay: `${i * 150}ms`,
              }}
            />
          ))}
        </div>
      )}

      {arch === "iso_cube" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <svg viewBox="0 0 80 80" className="size-16 animate-[spin_9s_linear_infinite]">
            <polygon points="40,8 70,24 70,56 40,72 10,56 10,24" fill="none" stroke={accent} strokeWidth="2.5" />
            <polyline points="10,24 40,40 70,24" fill="none" stroke={accent} strokeWidth="2" />
            <line x1="40" y1="40" x2="40" y2="72" stroke={accent} strokeWidth="2" />
          </svg>
        </div>
      )}

      {arch === "pulse_ring" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className="absolute size-14 rounded-full border-2 animate-ping opacity-40"
            style={{ borderColor: accent }}
          />
          <span
            className="size-9 rounded-full border-2 flex items-center justify-center text-[9px] font-bold"
            style={{ borderColor: accent, color: ink }}
          >
            98
          </span>
        </div>
      )}

      {arch === "squash_bounce" && (
        <div className="absolute inset-0 flex items-center justify-center gap-3">
          <div
            className="size-10 rounded-2xl animate-bounce shadow-lg"
            style={{ backgroundColor: accent }}
          />
          <div
            className="size-8 rounded-full animate-bounce"
            style={{ backgroundColor: card, animationDelay: "180ms" }}
          />
        </div>
      )}

      {arch === "comic_pop" && (
        <div className="absolute inset-2 rounded-lg border-2 border-black bg-white/15 flex items-center justify-center -rotate-2">
          <div
            className="px-2.5 py-0.5 rounded-md border-2 border-black text-[10px] font-black tracking-wide animate-pulse"
            style={{ backgroundColor: accent, color: "#111111" }}
          >
            POW!
          </div>
        </div>
      )}

      {arch === "collage_tilt" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="w-28 h-14 rounded-sm shadow-md -rotate-3 border border-black/15"
            style={{ backgroundColor: card }}
          />
          <div
            className="w-24 h-12 rounded-sm shadow-md rotate-2 -ml-16 border border-black/15 animate-pulse"
            style={{ backgroundColor: accent }}
          />
        </div>
      )}

      {arch === "paper_billions" && (
        <div className="absolute inset-0 flex items-center justify-between px-4 pt-5">
          <div className="flex flex-col items-center animate-bounce">
            <div className="size-7 rounded-full border-2 border-black bg-[#f6c7a1]" />
            <div className="w-7 h-5 rounded-md border-2 border-black -mt-1" style={{ backgroundColor: accent }} />
          </div>
          <div className="h-14 w-24 rounded-lg border-2 border-[#78350f] bg-[#14532d] flex flex-col items-center justify-center p-1">
            <span className="text-[8px] font-mono text-amber-200">STATS</span>
            <span className="text-xs font-black animate-pulse" style={{ color: accent }}>18% ↑</span>
          </div>
        </div>
      )}

      {arch === "geoglobe_map" && (
        <div className="absolute inset-0">
          <div className="absolute left-3 top-6 h-12 w-16 rounded-full border border-black/30 bg-[#b5a888]" />
          <div className="absolute right-4 top-5 h-10 w-14 rounded-full border border-black/30 animate-pulse" style={{ backgroundColor: accent }} />
          <div className="absolute left-1/3 top-1/2 h-0.5 w-16 -rotate-6 bg-white animate-pulse" />
        </div>
      )}

      {arch === "history_chapter" && (
        <div className="absolute inset-0">
          <div className="absolute inset-0 opacity-85" style={{ background: template.preview_gradient }} />
          <div className="absolute inset-x-0 bottom-0 h-10 bg-slate-900/75" style={{ clipPath: "polygon(0 100%, 25% 20%, 55% 65%, 82% 10%, 100% 100%)" }} />
          <div className="absolute inset-x-3 bottom-6 h-4 rounded-full bg-white/20 blur-sm animate-pulse" />
        </div>
      )}

      {(arch === "dolly_letterbox" || arch === "noir_letterbox" || arch === "gold_shimmer") && (
        <>
          <div className="absolute inset-0 opacity-75 animate-pulse" style={{ background: template.preview_gradient }} />
          <div className="absolute inset-x-0 top-0 h-3 bg-black" />
          <div className="absolute inset-x-0 bottom-0 h-3 bg-black" />
        </>
      )}

      {(arch === "orbital_3d" || arch === "liquid_morph" || arch === "card_wipe" || arch === "rapid_punch") && (
        <>
          <div className="absolute inset-0 opacity-85" style={{ background: template.preview_gradient }} />
          <div
            className="absolute -right-6 -top-6 size-24 rounded-full blur-xl opacity-60 animate-pulse"
            style={{ backgroundColor: accent }}
          />
          <div
            className="absolute left-4 top-6 h-1.5 w-16 rounded-full animate-pulse"
            style={{ backgroundColor: ink }}
          />
        </>
      )}

      {/* Top category badge & palette swatches */}
      <div className="relative z-10 flex items-center justify-between gap-2 p-2">
        <span
          className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold backdrop-blur-xs"
          style={{ backgroundColor: captionBg, color: "#FFFFFF" }}
        >
          {template.category}
        </span>
        <div className="flex items-center gap-1 rounded-full bg-black/35 px-1.5 py-0.5">
          {palette.slice(0, 4).map((hex) => (
            <span key={hex} className="size-2 rounded-full border border-white/50" style={{ backgroundColor: hex }} />
          ))}
        </div>
      </div>

      {/* Animated kinetic caption bar */}
      <div className="absolute inset-x-3 bottom-2.5 z-10 flex justify-center">
        <span
          className="rounded-md px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide shadow-sm truncate max-w-full"
          style={{ backgroundColor: captionBg, color: isLight ? "#FFFFFF" : accent }}
        >
          {template.sample_caption ?? template.subtitle_treatment}
        </span>
      </div>
    </div>
  );
}
