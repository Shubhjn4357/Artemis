"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface LivePreviewCardProps {
  title?: string;
  aspect?: "9:16" | "16:9" | "1:1";
  label?: string;
  badge?: React.ReactNode;
  media?: React.ReactNode;
  caption?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

/**
 * Sticky live preview card for Create/Studio showing aspect frame and caption preview.
 */
export function LivePreviewCard({
  title = "Live Output Preview",
  aspect = "9:16",
  label,
  badge,
  media,
  caption,
  footer,
  className,
}: LivePreviewCardProps) {
  const aspectClass =
    aspect === "16:9"
      ? "aspect-video"
      : aspect === "1:1"
        ? "aspect-square"
        : "aspect-[9/16]";

  return (
    <div
      className={cn(
        "rounded-2xl bg-muted/35 p-3.5 space-y-3",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{title}</span>
        {label && (
          <span className="text-[11px] text-muted-foreground">{label}</span>
        )}
      </div>

      <div
        className={cn(
          "relative w-full overflow-hidden rounded-xl bg-black/90 flex items-center justify-center",
          aspectClass,
        )}
      >
        {media}
        {badge && <div className="absolute top-2.5 right-2.5 z-10">{badge}</div>}
      </div>

      {caption && <div className="px-1">{caption}</div>}
      {footer && <div className="px-1">{footer}</div>}
    </div>
  );
}

interface HumanEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Clean borderless empty state component.
 */
export function HumanEmptyState({
  icon,
  title,
  hint,
  action,
  className,
}: HumanEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-2xl bg-muted/25 px-6 py-10 text-center",
        className,
      )}
    >
      {icon && (
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-background/70 text-primary">
          {icon}
        </span>
      )}
      <div className="space-y-1 max-w-md">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {action}
    </div>
  );
}
