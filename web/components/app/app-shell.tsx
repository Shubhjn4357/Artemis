"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  Bot,
  Calendar,
  Film,
  MessageSquare,
  Mic,
  Palette,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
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
  labelKey: "studio" | "create" | "autopilot" | "director" | "sniper" | "editor" | "creator" | "animation" | "library" | "voice" | "styles" | "social" | "analytics" | "agents" | "settings";
  icon: typeof Film;
  match: (path: string) => boolean;
  mobile?: boolean;
  social?: boolean;
};

const NAV: NavConfig[] = [
  { href: "/studio", labelKey: "studio", icon: MessageSquare, match: (p) => p.startsWith("/studio") },
  { href: "/", labelKey: "create", icon: Sparkles, match: (p) => p === "/" || p.startsWith("/ai-creator") },
  { href: "/autopilot", labelKey: "autopilot", icon: Bot, match: (p) => p.startsWith("/autopilot") },
  { href: "/voice", labelKey: "voice", icon: Mic, match: (p) => p.startsWith("/voice"), mobile: false },
  { href: "/styles", labelKey: "styles", icon: Palette, match: (p) => p.startsWith("/styles"), mobile: false },
  { href: "/editor", labelKey: "editor", icon: SlidersHorizontal, match: (p) => p.startsWith("/editor") || p.startsWith("/director") || /^\/tasks\/[^/]+\/edit/.test(p) },
  { href: "/library", labelKey: "library", icon: Film, match: (p) => p.startsWith("/library") || (p.startsWith("/tasks") && !p.endsWith("/edit")) },
  { href: "/social", labelKey: "social", icon: Calendar, match: (p) => p.startsWith("/social") || p.startsWith("/schedule") },
  { href: "/settings", labelKey: "settings", icon: Settings, match: (p) => p.startsWith("/settings") },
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

  const immersive = /^\/(tasks\/[^/]+\/edit|editor\/[^/]+)/.test(pathname);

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
      const labelMap: Record<string, string> = {
        studio: "Chat Studio",
        create: "Create Video",
        autopilot: "Autopilot",
        voice: "Voice Library",
        styles: "Style Templates",
        director: "Director",
        animation: "Studio 3D",
        editor: "Editor",
        library: "My Videos",
        social: "Social",
        settings: "Settings",
      };
      const label = labelMap[item.labelKey] || t(`nav.${item.labelKey}`);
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
          className="fixed inset-x-0 bottom-0 z-40 grid border-t border-border/60 bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl shadow-[0_-6px_24px_rgba(0,0,0,0.08)] md:hidden"
        >
          {mobileNav.map((item) => {
            const active = item.match(pathname);
            const mobileLabels: Record<string, string> = {
              studio: "Studio",
              create: "Create",
              autopilot: "Autopilot",
              styles: "Styles",
              voice: "Voices",
              director: "Director",
              animation: "3D",
              editor: "Editor",
              library: "Videos",
              social: "Social",
              settings: "Settings",
            };
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors",
                  active ? "text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-6 rounded-full bg-brand" aria-hidden="true" />
                )}
                <item.icon className={cn("size-[19px] transition-transform", active && "scale-105 text-brand")} />
                <span className="truncate max-w-full px-1">{mobileLabels[item.labelKey] || t(`nav.${item.labelKey}`)}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}

      {user ? <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} /> : null}
    </div>
  );
}
