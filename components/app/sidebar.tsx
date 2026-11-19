"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Film,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { signOut } from "@/lib/auth-client";
import { resetAnalytics } from "@/lib/posthog";
import { useBillingSummary } from "@/hooks/use-billing-summary";
import { billingPlanMessageKey } from "@/lib/billing-plans";
import { getUpgradeState } from "@/components/billing/upgrade-prompt";
import { QueueStatusBar } from "@/components/app/queue-status-bar";
import { Announcements } from "@/components/announcements";
import { ThemeToggle } from "@/components/theme-toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

export interface NavItemDef {
  href: string;
  label: string;
  icon: typeof Film;
  active: boolean;
}

interface SidebarProps {
  user: { id: string; name?: string | null; email?: string | null };
  items: NavItemDef[];
  onOpenPalette: () => void;
  immersive?: boolean;
}

function initials(name?: string | null, email?: string | null) {
  const source = name?.trim() || email || "?";
  return source.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
}

export function Sidebar({ user, items, onOpenPalette, immersive = false }: SidebarProps) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [billing] = useBillingSummary(Boolean(user));

  useEffect(() => {
    try {
      const saved = localStorage.getItem("artemis_sidebar_collapsed");
      if (saved !== null) {
        setCollapsed(saved === "true");
      }
    } catch {}
  }, []);

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("artemis_sidebar_collapsed", String(next));
    } catch {}
  };

  const isCompact = immersive || collapsed;

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-all duration-200 ease-in-out z-20",
        !immersive && "md:flex",
        isCompact ? "w-16 items-center px-2" : "w-60 px-3"
      )}
    >
      {/* Brand Header */}
      <div className={cn("flex h-14 w-full items-center", isCompact ? "justify-center" : "justify-between px-1")}>
        <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
          <Image src="/logo.png" alt="" width={24} height={24} className="size-6 dark:invert shrink-0" priority />
          {!isCompact && <span className="truncate">ArtemisStudio</span>}
        </Link>

        {!immersive && !isCompact && (
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label="Collapse sidebar"
            className="flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors"
          >
            <PanelLeftClose className="size-4" />
          </button>
        )}
      </div>

      {/* Primary Action Button */}
      <SidebarLinkItem
        compact={isCompact}
        href="/"
        label={t("nav.newGeneration")}
        shortcut="N"
        className="mb-3 mt-1 bg-foreground text-background hover:bg-foreground/90 hover:text-background font-semibold"
      >
        <Plus className="size-4 shrink-0" />
      </SidebarLinkItem>

      {/* Main Nav Items */}
      <nav aria-label={t("search.mainNav")} className="flex w-full flex-col gap-0.5">
        {items.map((item) => (
          <SidebarLinkItem
            key={item.href}
            compact={isCompact}
            href={item.href}
            label={item.label}
            active={item.active}
          >
            <item.icon className="size-4 shrink-0" />
          </SidebarLinkItem>
        ))}
      </nav>

      {/* Quick Search Palette Trigger */}
      <button
        type="button"
        onClick={onOpenPalette}
        className={cn(
          "mt-3 flex h-9 w-full items-center gap-2 rounded-lg border border-sidebar-border bg-background text-sm text-muted-foreground transition-colors hover:text-foreground",
          isCompact ? "justify-center px-0" : "px-2.5"
        )}
        aria-label={t("search.generations")}
      >
        <Search className="size-4 shrink-0" />
        {!isCompact && (
          <>
            <span className="flex-1 text-left text-xs">{t("search.label")}</span>
            <Kbd>⌘K</Kbd>
          </>
        )}
      </button>

      {/* Footer System Tray */}
      <div className="mt-auto w-full space-y-2 pb-3 pt-2 border-t border-sidebar-border/40">
        <QueueStatusBar compact={isCompact} />
        <Announcements key={user.id} userId={user.id} compact={isCompact} className="w-full" />
        {!isCompact && billing?.monetization_enabled && <UsageMiniCard billing={billing} />}

        {/* User Account Row */}
        <SidebarUserRow compact={isCompact} name={user.name} email={user.email} />

        {/* Expand toggle in icon mode */}
        {!immersive && isCompact && (
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label="Expand sidebar"
            className="flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors mx-auto mt-1"
          >
            <PanelLeftOpen className="size-4" />
          </button>
        )}
      </div>
    </aside>
  );
}

function SidebarLinkItem({
  href,
  label,
  active,
  compact,
  shortcut,
  className,
  children,
}: {
  href: string;
  label: string;
  active?: boolean;
  compact: boolean;
  shortcut?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const link = (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={compact ? label : undefined}
      className={cn(
        "flex h-9 w-full items-center gap-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring select-none",
        compact ? "justify-center px-0" : "px-2.5",
        active
          ? "bg-background text-foreground shadow-xs ring-1 ring-sidebar-border font-semibold"
          : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
        className
      )}
    >
      {children}
      {!compact && <span className="flex-1 truncate">{label}</span>}
      {!compact && shortcut && <span className="text-[11px] opacity-60 font-mono">{shortcut}</span>}
    </Link>
  );

  if (!compact) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" className="font-medium text-xs">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function UsageMiniCard({ billing }: { billing: NonNullable<ReturnType<typeof useBillingSummary>[0]> }) {
  const t = useTranslations("shell");
  const tCommon = useTranslations("common");
  const limit = billing.minute_limit ?? null;
  const used = billing.usage_minutes ?? 0;
  const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <Link
      href="/settings#plan"
      className="group block rounded-xl border border-sidebar-border bg-background p-2.5 text-xs transition-colors hover:border-foreground/20"
    >
      <div className="flex items-center justify-between">
        <span className="font-semibold">{tCommon(`plans.${billingPlanMessageKey(billing.plan)}`)}</span>
        <span className="text-muted-foreground tabular-nums">
          {limit ? t("usage.minutesOf", { used, limit }) : t("usage.minutes", { used })}
        </span>
      </div>
      {limit ? (
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
        </div>
      ) : null}
    </Link>
  );
}

function SidebarUserRow({
  compact,
  name,
  email,
}: {
  compact: boolean;
  name?: string | null;
  email?: string | null;
}) {
  const t = useTranslations("shell");
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      resetAnalytics();
      window.location.assign("/sign-in");
    } catch {
      toast.error(t("user.signOutError"));
      setSigningOut(false);
    }
  };

  return (
    <div className={cn("flex items-center gap-1.5 rounded-lg", compact ? "flex-col" : "px-1 py-0.5")}>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-amber-400 text-xs font-semibold text-white shadow-xs">
        {initials(name, email)}
      </span>
      {!compact && (
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-xs font-medium">{name || t("user.creator")}</p>
          <p className="truncate text-[10px] text-muted-foreground">{email}</p>
        </div>
      )}
      <ThemeToggle tooltipSide={compact ? "right" : "top"} className="size-7 p-1" />
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            aria-label={t("user.signOut")}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground disabled:opacity-50 transition-colors"
          >
            <LogOut className="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side={compact ? "right" : "top"}>
          {signingOut ? t("user.signingOut") : t("user.signOut")}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
