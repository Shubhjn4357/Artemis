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
  const isLight = ["#F5F2EA", "#FFFDF7", "#F4EDE0", "#FEF08A", "#F3E8D2", "#FAF8F2", "#FBF8F1", "#FFFFFF"].includes(bg.toUpperCase());
  const captionBg = isLight ? "rgba(17,17,17,0.88)" : "rgba(0,0,0,0.68)";

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-border/70 ${heightCls} select-none`}
      style={{ background: bg }}
    >
      {/* Rich live animated motion previews per style archetype */}
      {arch === "paper_billions" && (
        <div className="absolute inset-0 flex items-center justify-between px-4 pt-4">
          <svg viewBox="0 0 80 80" className="h-20 w-20 drop-shadow-md animate-[bounce_2.2s_ease-in-out_infinite]">
            <rect x="22" y="42" width="36" height="32" rx="10" fill={accent} stroke="#111827" strokeWidth="3" />
            <circle cx="40" cy="26" r="18" fill="#F6C7A1" stroke="#111827" strokeWidth="3" />
            <path d="M23 20 Q40 4 57 20" fill="#111827" />
            <circle cx="34" cy="25" r="3" fill="#111827" />
            <circle cx="46" cy="25" r="3" fill="#111827" />
            <path d="M34 34 Q40 39 46 34" stroke="#111827" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </svg>
          <div className="h-14 w-24 rounded-lg border-2 border-[#78350F] bg-[#14532D] flex flex-col items-center justify-center p-1 shadow-inner">
            <span className="text-[8px] font-mono text-amber-200">LIVE GAG</span>
            <span className="text-xs font-black animate-pulse" style={{ color: accent }}>18% ↑</span>
          </div>
        </div>
      )}

      {arch === "geoglobe_map" && (
        <svg viewBox="0 0 220 96" className="absolute inset-0 h-full w-full">
          <rect width="220" height="96" fill={bg} />
          <path d="M18,28 Q45,14 78,30 T106,62 Q74,78 24,68 Z" fill={card} stroke="#1F2937" strokeWidth="1.5" />
          <path d="M118,20 Q168,14 198,38 T176,74 Q140,78 122,52 Z" fill={accent} stroke="#1F2937" strokeWidth="1.5" opacity="0.9" />
          <circle cx="152" cy="44" r="4" fill="#FFFFFF" stroke="#111827" strokeWidth="1.2" />
          <circle cx="164" cy="44" r="4" fill="#FFFFFF" stroke="#111827" strokeWidth="1.2" />
          <circle cx="153" cy="44" r="1.8" fill="#111827" />
          <circle cx="165" cy="44" r="1.8" fill="#111827" />
          <path d="M62,48 Q106,24 142,46" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="5 4" fill="none" className="animate-pulse" />
        </svg>
      )}

      {arch === "history_chapter" && (
        <div className="absolute inset-0">
          <div className="absolute inset-0 opacity-90" style={{ background: template.preview_gradient }} />
          <div className="absolute right-8 top-4 size-7 rounded-full blur-[2px] opacity-85 animate-pulse" style={{ backgroundColor: accent }} />
          <div className="absolute inset-x-0 bottom-0 h-14 bg-slate-950/75" style={{ clipPath: "polygon(0 100%, 18% 34%, 42% 68%, 68% 18%, 88% 58%, 100% 35%, 100% 100%)" }} />
          <div className="absolute inset-x-2 bottom-4 h-5 rounded-full bg-white/25 blur-sm animate-pulse" />
        </div>
      )}

      {arch === "swiss_snap" && (
        <div className="absolute inset-0 grid grid-cols-4 gap-px opacity-85 p-2">
          <div className="border-r border-black/15" />
          <div className="border-r border-black/15" />
          <div className="border-r border-black/15" />
          <div className="absolute top-4 left-4 h-7 w-16 animate-[pulse_1.4s_steps(2)_infinite]" style={{ backgroundColor: accent }} />
          <div className="absolute top-6 right-5 h-2.5 w-20" style={{ backgroundColor: card }} />
        </div>
      )}

      {(arch === "cyber_scan" || arch === "crt_terminal") && (
        <div className="absolute inset-0">
          <div
            className="absolute inset-0 opacity-25"
            style={{ backgroundImage: `repeating-linear-gradient(0deg, ${accent} 0px, transparent 1px, transparent 6px)` }}
          />
          <div className="absolute inset-x-0 h-1 shadow-[0_0_12px_2px_currentColor] animate-bounce" style={{ top: "36%", backgroundColor: accent, color: accent }} />
          <div className="absolute left-3 top-6 font-mono text-[10px]" style={{ color: accent }}>&gt; MOTION_FRAME_OK</div>
        </div>
      )}

      {arch === "bar_riser" && (
        <div className="absolute inset-x-4 bottom-8 top-5 flex items-end gap-2">
          {[36, 60, 44, 90, 72].map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-sm animate-pulse"
              style={{ height: `${h}%`, backgroundColor: i === 3 ? accent : card, animationDelay: `${i * 150}ms` }}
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
          <span className="absolute size-14 rounded-full border-2 animate-ping opacity-40" style={{ borderColor: accent }} />
          <span className="size-9 rounded-full border-2 flex items-center justify-center text-[9px] font-bold" style={{ borderColor: accent, color: ink }}>
            BPM
          </span>
        </div>
      )}

      {arch === "squash_bounce" && (
        <div className="absolute inset-0 flex items-center justify-center gap-3">
          <div className="size-10 rounded-2xl animate-bounce shadow-lg" style={{ backgroundColor: accent }} />
          <div className="size-8 rounded-full animate-bounce" style={{ backgroundColor: card, animationDelay: "180ms" }} />
        </div>
      )}

      {arch === "comic_pop" && (
        <div className="absolute inset-2 rounded-lg border-2 border-black bg-white/15 flex items-center justify-center -rotate-2">
          <div className="px-2.5 py-0.5 rounded-md border-2 border-black text-[10px] font-black tracking-wide animate-pulse" style={{ backgroundColor: accent, color: "#111111" }}>
            IMPACT!
          </div>
        </div>
      )}

      {arch === "collage_tilt" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-28 h-14 rounded-sm shadow-md -rotate-3 border border-black/15" style={{ backgroundColor: card }} />
          <div className="w-24 h-12 rounded-sm shadow-md rotate-2 -ml-16 border border-black/15 animate-pulse" style={{ backgroundColor: accent }} />
        </div>
      )}

      {(arch === "dolly_letterbox" || arch === "noir_letterbox" || arch === "gold_shimmer") && (
        <>
          <div className="absolute inset-0 opacity-80 animate-pulse" style={{ background: template.preview_gradient }} />
          <div className="absolute inset-x-0 top-0 h-3 bg-black" />
          <div className="absolute inset-x-0 bottom-0 h-3 bg-black" />
        </>
      )}

      {(arch === "orbital_3d" || arch === "liquid_morph" || arch === "card_wipe" || arch === "rapid_punch") && (
        <>
          <div className="absolute inset-0 opacity-85" style={{ background: template.preview_gradient }} />
          <div className="absolute -right-4 -top-4 size-20 rounded-full blur-xl opacity-65 animate-pulse" style={{ backgroundColor: accent }} />
          <svg viewBox="0 0 80 80" className="absolute right-4 top-3 size-14 animate-[spin_10s_linear_infinite] opacity-80">
            <ellipse cx="40" cy="40" rx="28" ry="12" fill="none" stroke={ink} strokeWidth="2" />
            <circle cx="40" cy="40" r="8" fill={accent} />
          </svg>
        </>
      )}

      <div className="relative z-10 flex items-center justify-between gap-2 p-2">
        <span className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold backdrop-blur-xs" style={{ backgroundColor: captionBg, color: "#FFFFFF" }}>
          {template.category}
        </span>
        <div className="flex items-center gap-1 rounded-full bg-black/35 px-1.5 py-0.5">
          {palette.slice(0, 4).map((hex) => (
            <span key={hex} className="size-2 rounded-full border border-white/50" style={{ backgroundColor: hex }} />
          ))}
        </div>
      </div>

      <div className="absolute inset-x-3 bottom-2 z-10 flex justify-center">
        <span className="rounded-md px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide shadow-sm truncate max-w-full" style={{ backgroundColor: captionBg, color: isLight ? "#FFFFFF" : accent }}>
          {template.sample_caption ?? template.subtitle_treatment}
        </span>
      </div>
    </div>
  );
}
