"use client";

import { Check, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { useRef } from "react";
import { Badge } from "@/components/ui/badge";
import type { AttachmentRef, StyleTemplateItem } from "@/lib/video-studio-types";

function PreviewArtwork({ id, colors }: { id: string; colors: string[] }) {
  const a = colors[2] ?? "#38bdf8";
  const b = colors[1] ?? "#334155";
  if (["anime_cel_story", "editorial_comic", "rotoscope_noir"].includes(id)) return <div className="relative h-20 w-24 -rotate-2 overflow-hidden border-2 border-white/80 shadow-xl" style={{ background: `linear-gradient(145deg,${b},${colors[0]})` }}><i className="absolute left-3 top-2 size-8 rounded-full border-2 border-white/80" style={{ background: a }}/><i className="absolute bottom-2 left-2 h-1.5 w-14 -rotate-6 bg-white"/><i className="absolute right-2 top-3 h-10 w-1 rotate-12" style={{ backgroundColor: a }}/><i className="absolute right-4 top-2 h-12 w-1 -rotate-12 bg-white/70"/></div>;
  if (["papercraft_cutout", "storybook_ink", "risograph_collage", "surreal_shape_collage"].includes(id)) return <div className="relative h-20 w-24"><i className="absolute left-2 top-3 h-12 w-14 rotate-[-9deg] shadow-lg" style={{ backgroundColor: a }}/><i className="absolute left-8 top-1 h-12 w-12 rotate-[8deg] border border-white/50 shadow-lg" style={{ backgroundColor: b }}/><i className="absolute bottom-1 right-1 size-7 rotate-45 border-2 border-white/70" style={{ backgroundColor: colors[0] }}/></div>;
  if (["isometric_miniature", "miniature_2_5d", "blueprint_technical"].includes(id)) return <div className="relative h-20 w-28"><i className="absolute bottom-2 left-3 h-8 w-14 -skew-y-6 border border-white/50" style={{ backgroundColor: b }}/><i className="absolute bottom-3 left-8 h-8 w-12 skew-y-6 border border-white/50" style={{ backgroundColor: a }}/><i className="absolute left-10 top-1 h-8 w-8 rotate-45 border border-white/70" style={{ backgroundColor: colors[0] }}/><i className="absolute bottom-1 left-2 h-px w-24 bg-white/60"/></div>;
  if (["whiteboard_marker", "kinetic_type_essay"].includes(id)) return <div className="relative flex h-20 w-28 flex-col justify-center gap-1.5 rounded-md border border-white/50 bg-[#f7f7f2] p-3 shadow-xl"><i className="h-2 w-14 rounded-sm" style={{ backgroundColor: b }}/><i className="h-1.5 w-20 rounded-sm" style={{ backgroundColor: a }}/><i className="h-1 w-10 rounded-sm" style={{ backgroundColor: colors[0] }}/></div>;
  if (["retro_pixel_adventure", "hd2d_pixel"].includes(id)) return <div className="grid grid-cols-7 grid-rows-6 gap-0.5 p-2 [image-rendering:pixelated]">{Array.from({ length: 42 }, (_, i) => <i key={i} className="size-2.5" style={{ backgroundColor: [8, 9, 10, 15, 16, 17, 22, 23, 24, 29, 30, 31].includes(i) ? a : [7, 14, 21, 28, 35].includes(i) ? b : "#ffffff18" }}/>)}</div>;
  if (["soft_clay_world", "soft_gradient_3d"].includes(id)) return <div className="relative size-20"><i className="absolute bottom-2 left-2 size-14 rounded-[42%] border border-white/70 shadow-xl" style={{ background: `radial-gradient(circle at 30% 25%,#fff9,transparent 28%),linear-gradient(135deg,${a},${b})` }}/><i className="absolute right-1 top-1 size-4 rounded-full border border-white/60" style={{ backgroundColor: colors[0] }}/></div>;
  if (id === "toon_puppets") return <div className="relative flex h-20 items-end gap-2"><div className="relative size-12 rounded-[45%] border-2 border-white/75 shadow-xl" style={{ background: `radial-gradient(circle at 35% 30%,#fff8,transparent 28%),${a}` }}><i className="absolute left-2 top-4 size-1 rounded-full bg-slate-950"/><i className="absolute right-2 top-4 size-1 rounded-full bg-slate-950"/><i className="absolute bottom-2 left-3 h-1 w-4 rounded-full bg-slate-950/80"/></div><div className="mb-1 size-9 rounded-full border-2 border-white/75 shadow-xl" style={{ background: b }}/></div>;
  if (id === "battle_3d") return <div className="relative flex h-20 items-center gap-5"><div className="size-11 rotate-12 rounded-xl border-2 border-white/60 shadow-xl" style={{ background: `linear-gradient(135deg,${a},${b})` }}/><span className="text-xl font-black text-white drop-shadow-lg">VS</span><div className="size-11 -rotate-12 rounded-xl border-2 border-white/60 shadow-xl" style={{ background: `linear-gradient(135deg,${b},${a})` }}/></div>;
  if (id === "stick_figures") return <div className="relative h-20 w-28"><i className="absolute left-11 top-0 size-5 rounded-full border-[3px] border-white"/><i className="absolute left-[53px] top-5 h-8 w-[3px] bg-white"/><i className="absolute left-8 top-8 h-[3px] w-12 rotate-[-18deg] bg-white"/><i className="absolute left-8 top-8 h-[3px] w-12 rotate-[18deg] bg-white"/><i className="absolute left-9 top-11 h-[3px] w-10 rotate-[-42deg] bg-white"/><i className="absolute left-[54px] top-11 h-[3px] w-10 rotate-[42deg] bg-white"/><i className="absolute bottom-1 left-4 h-[3px] w-24" style={{ backgroundColor: a }}/></div>;
  if (id === "flat_glow") return <div className="relative size-20"><i className="absolute inset-1 rounded-full border-2 opacity-70" style={{ borderColor: a, boxShadow: `0 0 28px ${a}` }}/><i className="absolute left-6 top-2 size-12 rotate-45 rounded-xl blur-[1px]" style={{ background: `linear-gradient(135deg,${a},${b})` }}/><i className="absolute left-0 top-9 size-4 rounded-full animate-ping" style={{ backgroundColor: a }}/></div>;
  if (id === "hd2d_pixel") return <div className="grid grid-cols-7 grid-rows-6 gap-0.5 p-2 [image-rendering:pixelated]">{Array.from({ length: 42 }, (_, i) => <i key={i} className="size-2.5" style={{ backgroundColor: [8, 9, 10, 15, 16, 17, 22, 23, 24, 29, 30, 31].includes(i) ? a : [7, 14, 21, 28, 35].includes(i) ? b : "#ffffff18" }}/>)}</div>;
  if (id === "3d_map_story") return <div className="relative h-20 w-28 overflow-hidden"><i className="absolute inset-2 rotate-[-12deg] rounded-[40%] border border-white/35" style={{ backgroundColor: `${b}cc`, clipPath: "polygon(6% 21%,34% 5%,55% 20%,85% 12%,94% 48%,75% 62%,82% 91%,52% 82%,32% 97%,20% 67%,2% 53%)" }}/><i className="absolute left-6 top-10 h-8 w-14 rotate-[-34deg] border-t-2 border-dashed" style={{ borderColor: a }}/><i className="absolute left-6 top-8 size-2 rounded-full border-2 border-white" style={{ backgroundColor: a }}/></div>;
  if (id === "glossy_space") return <div className="relative size-20"><i className="absolute left-3 top-3 size-14 rounded-full shadow-2xl" style={{ background: `radial-gradient(circle at 32% 28%,#fff,${a} 23%,${b} 68%,#080b20)`, boxShadow: `0 0 32px ${a}88` }}/><i className="absolute left-0 top-8 h-7 w-20 -rotate-[22deg] rounded-[50%] border-2 border-white/50"/></div>;
  if (id === "sketchbook_story") return <div className="relative h-20 w-24 rotate-[-4deg] rounded-sm bg-[#f2ebdd] p-2 shadow-xl"><i className="absolute left-8 top-2 size-7 rounded-full border-2 border-[#34343a]"/><i className="absolute left-[46px] top-9 h-7 w-[2px] bg-[#34343a]"/><i className="absolute bottom-3 left-4 h-[2px] w-14 rotate-[-9deg]" style={{ backgroundColor: a }}/><i className="absolute bottom-6 left-3 h-[2px] w-10 rotate-[12deg] bg-[#34343a]"/><i className="absolute right-2 top-2 size-2 rounded-full" style={{ backgroundColor: a }}/></div>;
  if (id === "hybrid_2d_3d_story") return <div className="relative h-20 w-28 overflow-hidden rounded-xl"><i className="absolute inset-2 skew-x-[-12deg] rounded-lg border border-white/20" style={{ background: `linear-gradient(135deg,${b},${b}55)` }}/><i className="absolute bottom-2 left-3 h-8 w-20 skew-x-[-22deg] rounded-sm" style={{ backgroundColor: `${a}70` }}/><i className="absolute bottom-4 left-9 size-10 rounded-[45%] border-[3px] border-[#17243a] shadow-lg" style={{ backgroundColor: a }}/><i className="absolute bottom-3 left-[51px] h-7 w-2 -rotate-12 rounded-full bg-[#17243a]"/><i className="absolute right-3 top-3 size-3 rounded-full border-2 border-white" style={{ backgroundColor: a }}/></div>;
  return <div className="relative flex size-20 items-center justify-center"><div className="absolute bottom-2 h-7 w-20 skew-x-[-25deg] rounded-sm" style={{ backgroundColor: b }}/><div className="relative size-12 rotate-45 border border-white/50 shadow-xl" style={{ clipPath: "polygon(50% 0,100% 25%,50% 50%,0 25%)", backgroundColor: a }}/><div className="absolute left-[34px] top-7 h-8 w-6" style={{ clipPath: "polygon(0 0,100% 0,100% 75%,0 100%)", backgroundColor: b }}/></div>;
}

export function TemplateStyleShelf({
  styles,
  selectedId,
  disabled = false,
  onSelect,
  referenceProfiles = [],
  selectedReferenceProfileId,
  onSelectReference,
}: {
  styles: StyleTemplateItem[];
  selectedId: string;
  disabled?: boolean;
  onSelect: (id: string) => void;
  referenceProfiles?: AttachmentRef[];
  selectedReferenceProfileId?: string | null;
  onSelectReference?: (id: string | null) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const referenceStyles: StyleTemplateItem[] = referenceProfiles
    .filter((profile) => Boolean(profile.reference_profile_id))
    .map((profile) => ({
      template_id: `reference:${profile.reference_profile_id}`,
      reference_profile_id: profile.reference_profile_id || undefined,
      name: `Reference · ${profile.name}`,
      category: profile.reference_style_confidence === "measured" ? "Measured reference" : "Limited reference",
      description: profile.reference_style_direction || "Reference metadata is limited; choose a base template to guide the render.",
      camera_movement: "Observed only when available",
      animation_behavior: "Original animation using measured structure",
      palette: [],
      subtitle_treatment: "Keep original caption design",
      recommended_categories: [],
      supported_ratios: ["9:16", "16:9", "1:1", "4:5"],
      preview_gradient: "linear-gradient(135deg,#10243a,#395b67 58%,#f2b35f)",
      sample_caption: profile.reference_style_confidence === "measured" ? "MEASURED REFERENCE" : "LIMITED REFERENCE",
    }));
  const allStyles = [...styles, ...referenceStyles];

  if (!allStyles.length) return null;

  return (
    <section aria-label="Video style templates" className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Choose a visual style</h3>
            <Badge variant="secondary" className="text-[10px]">{allStyles.length} templates</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Browse every style, preview its motion, and select one before creating.</p>
        </div>
        <div className="hidden gap-1 sm:flex">
          <button type="button" aria-label="Scroll templates left" onClick={() => rail.current?.scrollBy({ left: -330, behavior: "smooth" })} className="rounded-full border p-2 text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" /></button>
          <button type="button" aria-label="Scroll templates right" onClick={() => rail.current?.scrollBy({ left: 330, behavior: "smooth" })} className="rounded-full border p-2 text-muted-foreground hover:text-foreground"><ChevronRight className="size-4" /></button>
        </div>
      </div>

      <div ref={rail} className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {allStyles.map((style) => {
          const active = style.reference_profile_id
            ? style.reference_profile_id === selectedReferenceProfileId
            : style.template_id === selectedId && !selectedReferenceProfileId;
          const palette = style.palette?.length ? style.palette : ["#111827", "#334155", "#38bdf8", "#fff"];
          return (
            <button
              key={style.template_id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => style.reference_profile_id
                ? onSelectReference?.(active ? null : style.reference_profile_id)
                : onSelect(style.template_id)}
              className={`group w-[228px] shrink-0 snap-start overflow-hidden rounded-2xl border text-left transition-all hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-50 sm:w-[250px] ${active ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50"}`}
            >
              <div className="relative flex h-36 items-center justify-center overflow-hidden" style={{ background: style.preview_gradient || palette[0] }}>
                <div className="absolute -left-8 -top-12 size-36 rounded-full opacity-25 blur-2xl" style={{ backgroundColor: palette[2] }} />
                <div className="absolute -bottom-12 -right-8 size-36 rounded-full opacity-30 blur-2xl" style={{ backgroundColor: palette[1] }} />
                {style.preview_image_url ? (
                  // Recipe previews are short animated GIFs; keep the existing
                  // catalog asset so users can judge motion before selecting.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={style.preview_image_url} alt={`${style.name} animation preview`} loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-105" />
                ) : (
                  <div className="relative z-10 flex h-24 min-w-28 items-center justify-center rounded-2xl border border-white/20 bg-black/10 shadow-2xl backdrop-blur-[2px]"><PreviewArtwork id={style.template_id} colors={palette} /></div>
                )}
                <span className="absolute left-3 top-3 rounded-md bg-black/55 px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-white/90">{style.preview_image_url ? "Motion preview" : "Style preview"}</span>
                <span className="absolute bottom-3 left-3 right-3 line-clamp-1 rounded-md bg-black/55 px-2 py-1.5 text-center text-[10px] font-black tracking-wide" style={{ color: palette[2] }}>{style.sample_caption || style.name.toUpperCase()}</span>
                <span className="absolute right-3 top-3 rounded-full bg-black/40 p-1.5 text-white"><Play className="size-3 fill-current" /></span>
              </div>
              <div className="space-y-1.5 bg-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{style.name}</span>
                  {active && <Check className="size-4 shrink-0 text-primary" />}
                </div>
                <span className="inline-flex rounded-full border border-border px-2 py-0.5 text-[9px] font-medium text-muted-foreground">{style.category}</span>
                <p className="line-clamp-2 min-h-8 text-[11px] leading-relaxed text-muted-foreground">{style.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
