"use client";

import React from "react";
import { useTranslations } from "next-intl";

interface CaptionPreviewProps {
  thumbnail: string | null;
  fontFamily: string;
  fontSize: number;
  color: string;
}

/**
 * Live 9:16 vertical smartphone preview displaying video thumbnail,
 * hook headline, and animated subtitle font/color rendering.
 */
export function CaptionPreview({ thumbnail, fontFamily, fontSize, color }: CaptionPreviewProps) {
  const t = useTranslations("home");

  return (
    <div className="relative mx-auto aspect-[9/16] w-full overflow-hidden rounded-xl bg-stone-900 shadow-inner border border-border/40">
      {thumbnail ? (
        <div
          className="absolute inset-0 scale-110 bg-cover bg-center blur-[2px]"
          style={{ backgroundImage: `url(${thumbnail})` }}
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,oklch(0.55_0.05_50),oklch(0.22_0.01_50))]" />
      )}
      <div className="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-black/50 to-transparent" />
      <p className="absolute inset-x-2 top-[10%] text-center text-[10px] font-bold leading-tight text-white drop-shadow">
        {t("previewHook")}
      </p>
      <p
        className="absolute inset-x-2 top-[72%] text-center font-bold leading-snug select-none"
        style={{
          color,
          fontFamily: `'${fontFamily}', system-ui, sans-serif`,
          fontSize: `${Math.max(Math.min(fontSize * 0.5, 18), 10)}px`,
          textShadow: "0 2px 6px rgba(0,0,0,0.8), 0 0 2px rgba(0,0,0,0.9)",
        }}
      >
        {t("previewCaptions")}
      </p>
    </div>
  );
}
