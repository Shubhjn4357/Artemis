"use client";

import { useEffect, useState } from "react";
import { DEFAULT_CAPTION_STYLES, DEFAULT_STYLES, DEFAULT_VOICES } from "@/lib/studio-registries-fallback";
import type { CaptionStyleItem, StyleTemplateItem, VoiceOption } from "@/lib/video-studio-types";

export function useStudioRegistries() {
  const [voices, setVoices] = useState<VoiceOption[]>(DEFAULT_VOICES);
  const [styles, setStyles] = useState<StyleTemplateItem[]>(DEFAULT_STYLES);
  const [captionStyles, setCaptionStyles] = useState<CaptionStyleItem[]>(DEFAULT_CAPTION_STYLES);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [vRes, sRes, cRes] = await Promise.all([
          fetch("/api/voices/registry", { cache: "no-store" }),
          fetch("/api/styles/registry", { cache: "no-store" }),
          fetch("/api/captions/registry", { cache: "no-store" }),
        ]);
        if (!active) return;
        if (vRes.ok) {
          const list = ((await vRes.json()) as { voices?: VoiceOption[] }).voices ?? [];
          if (list.length > 0) setVoices(list);
        }
        if (sRes.ok) {
          const list = ((await sRes.json()) as { styles?: StyleTemplateItem[] }).styles ?? [];
          if (list.length > 0) setStyles(list);
        }
        if (cRes.ok) {
          const list = ((await cRes.json()) as { captions?: CaptionStyleItem[] }).captions ?? [];
          if (list.length > 0) setCaptionStyles(list);
        }
      } catch {
        // Keep instant built-in registries while backend wakes
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return { voices, styles, captionStyles };
}
