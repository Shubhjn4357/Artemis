"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface StudioPageFrameProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  tabs?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: "5xl" | "6xl" | "7xl" | "full";
  className?: string;
}

/**
 * Unified single-header page shell used across Studio workspaces.
 * Prevents duplicate headers, enforces mobile-safe padding, and keeps copy minimal.
 */
export function StudioPageFrame({
  title,
  subtitle,
  actions,
  tabs,
  children,
  maxWidth = "7xl",
  className,
}: StudioPageFrameProps) {
  const widthClass = {
    "5xl": "max-w-5xl",
    "6xl": "max-w-6xl",
    "7xl": "max-w-7xl",
    full: "max-w-none",
  }[maxWidth];

  return (
    <div className={cn("mx-auto w-full px-4 py-5 sm:px-6 sm:py-7", widthClass, className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>

      {tabs ? <div className="mt-4 border-b border-border/60">{tabs}</div> : null}

      <div className="mt-5">{children}</div>
    </div>
  );
}

interface SectionPanelProps {
  title?: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Minimal low-border surface for grouping controls without nested card clutter.
 */
export function SectionPanel({
  title,
  hint,
  action,
  children,
  className,
}: SectionPanelProps) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border/60 bg-card/60 p-4 sm:p-5",
        className
      )}
    >
      {title || action ? (
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            {title ? (
              <h2 className="text-sm font-semibold tracking-tight text-foreground">
                {title}
              </h2>
            ) : null}
            {hint ? (
              <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

interface LivePreviewCardProps {
  aspect?: "9:16" | "16:9" | "1:1" | "4:3";
  label?: string;
  badge?: React.ReactNode;
  media: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

/**
 * Visual-first live preview frame. Keeps badges in dedicated corners with zero overlap.
 */
export function LivePreviewCard({
  aspect = "9:16",
  label,
  badge,
  media,
  footer,
  className,
}: LivePreviewCardProps) {
  const aspectClass = {
    "9:16": "aspect-[9/16]",
    "16:9": "aspect-video",
    "1:1": "aspect-square",
    "4:3": "aspect-[4/3]",
  }[aspect];

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border/60 bg-zinc-950/90",
        className
      )}
    >
      <div className={cn("relative w-full overflow-hidden bg-zinc-950", aspectClass)}>
        {media}
        {label || badge ? (
          <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
            {label ? (
              <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                {label}
              </span>
            ) : (
              <span />
            )}
            {badge ? <div className="pointer-events-auto">{badge}</div> : null}
          </div>
        ) : null}
      </div>
      {footer ? (
        <div className="border-t border-border/50 bg-card/80 px-3 py-2.5">{footer}</div>
      ) : null}
    </div>
  );
}

interface HumanEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  hint: string;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Plain-language empty state with a single clear next step.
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
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-10 text-center",
        className
      )}
    >
      {icon ? (
        <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-muted/60 text-muted-foreground">
          {icon}
        </div>
      ) : null}
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">{hint}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
