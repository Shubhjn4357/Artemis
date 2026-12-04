"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  Calendar,
  ChartColumn,
  Film,
  Mic,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Bot,
  Radio,
  Wand2,
  Clapperboard,
} from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { useSocialAccess } from "@/hooks/use-social-access";
import { QueueStatusBar } from "@/components/app/queue-status-bar";
import { Announcements } from "@/components/announcements";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAppTheme } from "@/components/theme-provider";
import { Sidebar, type NavItemDef } from "@/components/app/sidebar";
import { ArtemisIcon } from "@/components/brand/artemis-icon";
import { CommandPalette } from "@/components/app/command-palette";
import { cn } from "@/lib/utils";

type NavConfig = {
  href: string;
  labelKey: "create" | "sniper" | "editor" | "creator" | "animation" | "library" | "voice" | "social" | "analytics" | "agents" | "settings";
  icon: typeof Film;
  match: (path: string) => boolean;
  mobile?: boolean;
  social?: boolean;
};

const NAV: NavConfig[] = [
  { href: "/", labelKey: "create", icon: Sparkles, match: (p) => p === "/" },
  { href: "/ai-creator", labelKey: "creator", icon: Wand2, match: (p) => p.startsWith("/ai-creator") },
  { href: "/animation-studio", labelKey: "animation", icon: Clapperboard, match: (p) => p.startsWith("/animation-studio") },
  { href: "/sniper", labelKey: "sniper", icon: Radio, match: (p) => p.startsWith("/sniper") },
  { href: "/voice", labelKey: "voice", icon: Mic, match: (p) => p.startsWith("/voice") },
  { href: "/library", labelKey: "library", icon: Film, match: (p) => p.startsWith("/library") || p.startsWith("/tasks") },
  { href: "/schedule", labelKey: "social", icon: Calendar, match: (p) => p.startsWith("/schedule") || p.startsWith("/social") },
  { href: "/analytics", labelKey: "analytics", icon: ChartColumn, match: (p) => p.startsWith("/analytics"), social: true },
  { href: "/settings/api-keys", labelKey: "agents", icon: Bot, match: (p) => p.startsWith("/settings/api-keys"), mobile: false },
  { href: "/settings", labelKey: "settings", icon: Settings, match: (p) => p === "/settings" },
];

/**
 * Signed-in application chrome:
 * Collapsible sidebar on desktop, tab bar on mobile, ⌘K command palette everywhere.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("shell");
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);

  const immersive = /^\/tasks\/[^/]+\/edit/.test(pathname);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable=true], [role=dialog]");
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        router.push("/");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const localDefaultUser = {
    id: "local_creator",
    name: "Creator",
    email: "creator@local",
    image: null,
  };
  const user = session?.user || localDefaultUser;
  useAppTheme(Boolean(user));
  const admin = Boolean((user as { is_admin?: boolean } | undefined)?.is_admin);
  const socialAccess = useSocialAccess(Boolean(user));

  const items: NavItemDef[] = NAV
    .filter((item) => !item.social || socialAccess === true)
    .map((item) => {
      let label = item.labelKey === "animation" ? "Animation Studio" : t(`nav.${item.labelKey}`);
      if (item.labelKey === "creator") label = "AI Creator";
      else if (item.labelKey === "sniper") label = "Stream Sniper";
      else if (item.labelKey === "voice") label = "Voice Studio";
      else if (item.labelKey === "create") label = "Create";
      else if (item.labelKey === "social") label = "Schedule & Social";
      return {
        href: item.href,
        label,
        icon: item.icon,
        active: item.match(pathname),
      };
    });

  if (admin) {
    items.push({
      href: "/admin",
      label: t("nav.admin"),
      icon: Shield,
      active: pathname.startsWith("/admin"),
    });
  }

  const mobileNav = NAV.filter((item) => item.mobile !== false && (!item.social || socialAccess === true));

  return (
    <div data-app-shell={user ? "" : undefined} className={cn("flex min-h-dvh bg-canvas")}>
      <Sidebar
        user={user}
        items={items}
        onOpenPalette={() => setPaletteOpen(true)}
        immersive={immersive}
      />

      <div className={cn("flex min-w-0 flex-1 flex-col", !immersive && "pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0")}>
        {!immersive ? (
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/80 px-4 backdrop-blur md:hidden">
            <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
              <ArtemisIcon size={22} className="size-[22px] shrink-0" />
              ArtemisStudio
            </Link>
            <div className="flex items-center gap-1">
              <QueueStatusBar compact />
              <Announcements key={user.id} userId={user.id} compact />
              <ThemeToggle tooltipSide="bottom" className="rounded-lg p-2 hover:bg-accent [&_svg]:size-5" />
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label={t("search.generations")}
                className="rounded-lg p-2 text-muted-foreground hover:bg-accent"
              >
                <Search className="size-5" />
              </button>
            </div>
          </header>
        ) : null}

        {children}
      </div>

      {user && !immersive ? (
        <nav
          aria-label={t("search.mobileNav")}
          style={{ gridTemplateColumns: `repeat(${mobileNav.length}, minmax(0, 1fr))` }}
          className="fixed inset-x-0 bottom-0 z-40 grid border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          {mobileNav.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  active ? "text-foreground font-semibold" : "text-muted-foreground"
                )}
              >
                <item.icon className={cn("size-5", active && "text-brand")} />
                {t(`nav.${item.labelKey}`)}
              </Link>
            );
          })}
        </nav>
      ) : null}

      {user ? <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} /> : null}
    </div>
  );
}
