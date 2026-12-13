"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Camera, ExternalLink, Palette, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app/app-shell";
import { StudioPageHeader, StudioSurface } from "@/components/studio/studio-surface";
import { LumReelsStyleGallery } from "@/components/studio/lumreels-style-gallery";
import { StickmanStylePicker } from "@/components/autopilot/stickman-style-picker";
import { TemplateMotionPreview } from "@/components/video-studio/template-motion-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DEFAULT_STYLES } from "@/lib/studio-registries-fallback";
import type { StyleTemplateItem } from "@/lib/video-studio-types";

export default function StylesGalleryPage() {
  const [styles, setStyles] = useState<StyleTemplateItem[]>(DEFAULT_STYLES);
  const [category, setCategory] = useState<string>("All");
  const [activeTab, setActiveTab] = useState<"lumreels" | "stickman" | "recipes">("lumreels");
  const [selectedLumReelsId, setSelectedLumReelsId] = useState<string[]>(["009"]);
  const [selectedStickmanId, setSelectedStickmanId] = useState<string>("stickman_a1_classic_bw");

  useEffect(() => {
    fetch("/api/styles/registry", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { styles: [] }))
      .then((d: { styles?: StyleTemplateItem[] }) => {
        if (d.styles && d.styles.length > 0) setStyles(d.styles);
      })
      .catch(() => {});
  }, []);

  const categories = ["All", ...Array.from(new Set(styles.map((s) => s.category)))];
  const visible = category === "All" ? styles : styles.filter((s) => s.category === category);

  return (
    <AppShell>
      <main className="flex-1 overflow-y-auto bg-background text-foreground">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 space-y-6">
          <StudioPageHeader
            title={`Visual & Motion Recipes (${styles.length})`}
            subtitle="Live animated camera choreography, color palettes, and caption recipes applied end-to-end during render."
            icon={<Palette className="size-5" />}
            actions={
              <Button asChild size="sm">
                <Link href="/studio">
                  <Sparkles className="size-4 mr-1.5" />
                  Open Chat Studio
                </Link>
              </Button>
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={activeTab === "lumreels" ? "default" : "outline"} onClick={() => setActiveTab("lumreels")}>
                LumReels Gallery (163)
              </Button>
              <Button size="sm" variant={activeTab === "stickman" ? "default" : "outline"} onClick={() => setActiveTab("stickman")}>
                Stickman Director (20)
              </Button>
              <Button size="sm" variant={activeTab === "recipes" ? "default" : "outline"} onClick={() => setActiveTab("recipes")}>
                Motion Recipes ({styles.length})
              </Button>
            </div>
            {activeTab === "lumreels" && selectedLumReelsId[0] && (
              <Button asChild size="sm" variant="secondary">
                <Link href={`/studio?style=lumreels_${encodeURIComponent(selectedLumReelsId[0])}`}>
                  Use Style #{selectedLumReelsId[0]} in Studio <ArrowRight className="ml-1.5 size-3.5" />
                </Link>
              </Button>
            )}
          </div>

          {activeTab === "lumreels" && (
            <LumReelsStyleGallery
              selectedIds={selectedLumReelsId}
              onToggleSelect={(id) => setSelectedLumReelsId([id])}
            />
          )}

          {activeTab === "stickman" && (
            <StudioSurface className="space-y-4">
              <StickmanStylePicker value={selectedStickmanId} onSelect={setSelectedStickmanId} />
              <div className="flex justify-end">
                <Button asChild size="sm">
                  <Link href={`/studio?style=${encodeURIComponent(selectedStickmanId)}`}>
                    Use {selectedStickmanId} in Studio <ArrowRight className="ml-1.5 size-3.5" />
                  </Link>
                </Button>
              </div>
            </StudioSurface>
          )}

          {activeTab === "recipes" && (
            <>
              <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={category === cat ? "default" : "outline"}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((st) => (
              <StudioSurface key={st.template_id} className="flex flex-col justify-between gap-4 bg-card text-card-foreground border-border">
                <div className="space-y-3">
                  <TemplateMotionPreview template={st} />

                  <div className="space-y-1">
                    <h2 className="text-sm font-semibold text-foreground">{st.name}</h2>
                    <p className="text-xs text-muted-foreground leading-relaxed">{st.description}</p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline" className="text-[10px] gap-1">
                      <Camera className="size-2.5" /> {st.camera_movement}
                    </Badge>
                    {st.supported_ratios.map((r) => (
                      <Badge key={r} variant="secondary" className="text-[10px]">
                        {r}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {st.preview_image_url && (
                    <a
                      href={st.preview_image_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5 text-[11px] text-muted-foreground hover:text-primary"
                    >
                      <span className="truncate font-mono">{st.preview_image_url}</span>
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                  )}
                  <Button asChild variant="outline" size="sm" className="w-full justify-between border-border">
                    <Link href={`/studio?style=${encodeURIComponent(st.template_id)}`}>
                      <span>Edit &amp; Use in Chat Studio</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                </div>
              </StudioSurface>
            ))}
              </div>
            </>
          )}
        </div>
      </main>
    </AppShell>
  );
}
