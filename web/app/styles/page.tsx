"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Camera, Palette, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app/app-shell";
import { StudioPageHeader, StudioSurface } from "@/components/studio/studio-surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StyleTemplateItem } from "@/lib/video-studio-types";

export default function StylesGalleryPage() {
  const [styles, setStyles] = useState<StyleTemplateItem[]>([]);

  useEffect(() => {
    fetch("/api/styles/registry", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { styles: [] }))
      .then((d: { styles?: StyleTemplateItem[] }) => setStyles(d.styles ?? []))
      .catch(() => setStyles([]));
  }, []);

  return (
    <AppShell>
      <main className="flex-1 overflow-y-auto bg-background text-foreground">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 space-y-6">
          <StudioPageHeader
            title="Visual Style Templates"
            subtitle="Preview camera motion, color palettes, and animation styles before launching your project."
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

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {styles.map((st) => (
              <StudioSurface key={st.template_id} className="flex flex-col justify-between gap-4 bg-card text-card-foreground border-border">
                <div className="space-y-3">
                  <div
                    className="h-28 w-full rounded-xl border border-border/60 p-3 flex flex-col justify-between"
                    style={{ background: st.preview_gradient }}
                  >
                    <Badge variant="secondary" className="w-fit text-[10px]">
                      {st.category}
                    </Badge>
                    <span className="text-xs font-semibold text-white/95 drop-shadow">
                      {st.subtitle_treatment}
                    </span>
                  </div>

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

                <Button asChild variant="outline" size="sm" className="w-full justify-between border-border">
                  <Link href={`/studio?style=${encodeURIComponent(st.template_id)}`}>
                    <span>Use in Chat Studio</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </StudioSurface>
            ))}
          </div>
        </div>
      </main>
    </AppShell>
  );
}
