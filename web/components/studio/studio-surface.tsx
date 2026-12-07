"use client";

import { useState } from "react";
import { CheckCircle2, ChevronDown, Info, Loader2, X, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ActionReply } from "@/hooks/use-async-action";

interface StudioPageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Clean borderless page header shared across Create, Settings, Social, AutoDM, and Queue pages.
 */
export function StudioPageHeader({
  title,
  subtitle,
  icon,
  actions,
  className,
}: StudioPageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-2",
        className,
      )}
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2.5">
          {icon && (
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              {icon}
            </span>
          )}
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            {title}
          </h1>
        </div>
        {subtitle && (
          <p className="text-sm text-muted-foreground max-w-2xl">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/**
 * Borderless minimal surface container using soft background elevation instead of borders.
 */
export function StudioSurface({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl bg-muted/35 p-5 transition-colors",
        className,
      )}
    >
      {children}
    </section>
  );
}

interface CollapsiblePanelProps {
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Clean, minimal, no-border collapsible panel for progressive disclosure.
 */
export function CollapsiblePanel({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = false,
  children,
  className,
}: CollapsiblePanelProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className={cn(
        "rounded-2xl bg-muted/30 transition-colors hover:bg-muted/40",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          {icon && (
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-background/70 text-primary">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground truncate">
                {title}
              </span>
              {badge && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                  {badge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>

      {open && <div className="px-5 pb-5 pt-1">{children}</div>}
    </div>
  );
}

interface InteractiveReplyProps {
  running?: boolean;
  progress?: number;
  loadingLabel?: string;
  reply?: ActionReply | null;
  onDismiss?: () => void;
  className?: string;
}

/**
 * Minimal, borderless interactive reply component that shows live progress
 * while an action is running and a clean status reply once finished.
 */
export function InteractiveReply({
  running = false,
  progress = 0,
  loadingLabel = "Working on it...",
  reply,
  onDismiss,
  className,
}: InteractiveReplyProps) {
  if (!running && !reply) return null;

  const pct = Math.max(8, Math.min(100, Math.round(progress)));

  if (running) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "rounded-xl bg-primary/8 px-4 py-3 space-y-2 transition-all",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-foreground">
          <span className="flex items-center gap-2">
            <Loader2 className="size-3.5 animate-spin text-primary" />
            {loadingLabel}
          </span>
          <span className="tabular-nums text-muted-foreground">{pct}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/60">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  }

  if (!reply) return null;

  const toneClass =
    reply.tone === "success"
      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : reply.tone === "error"
        ? "bg-destructive/10 text-destructive"
        : "bg-primary/10 text-primary";

  const Icon =
    reply.tone === "success"
      ? CheckCircle2
      : reply.tone === "error"
        ? XCircle
        : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-xs font-medium",
        toneClass,
        className,
      )}
    >
      <span className="flex items-center gap-2 min-w-0">
        <Icon className="size-4 shrink-0" />
        <span className="truncate">{reply.message}</span>
      </span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-md p-1 opacity-70 hover:opacity-100 transition-opacity"
          aria-label="Dismiss"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/**
 * Reusable shimmer skeleton for SSR loading.tsx files and async resource loads.
 */
export function PageSkeleton({
  cards = 3,
  variant = "cards",
}: {
  cards?: number;
  variant?: "cards" | "list" | "form";
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-52 rounded-xl bg-muted/60" />
        <div className="h-4 w-80 max-w-full rounded-lg bg-muted/40" />
      </div>

      {variant === "form" ? (
        <div className="space-y-4">
          <div className="h-36 w-full rounded-2xl bg-muted/40" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="h-24 rounded-2xl bg-muted/35" />
            <div className="h-24 rounded-2xl bg-muted/35" />
          </div>
        </div>
      ) : variant === "list" ? (
        <div className="space-y-3">
          {Array.from({ length: cards }).map((_, i) => (
            <div key={i} className="h-20 w-full rounded-2xl bg-muted/35" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: cards }).map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-muted/35" />
          ))}
        </div>
      )}
    </div>
  );
}
