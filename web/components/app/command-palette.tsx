"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Bot,
  Calendar,
  ChartColumn,
  CornerDownLeft,
  Film,
  ListChecks,
  ListOrdered,
  Mic,
  Play,
  Plus,
  Search,
  Settings,
  Share2,
  Sparkles,
  Target,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { StatusBadge } from "@/components/app/status-badge";
import { useSocialAccess } from "@/hooks/use-social-access";
import { availableWorkflows, useWorkflowsInfo } from "@/components/workflow-picker";
import { fetchGenerations, timeAgo, type GenerationSummary } from "@/lib/generations";
import { cn } from "@/lib/utils";

type PaletteEntry = {
  id: string;
  label: string;
  hint?: string;
  href: string;
  icon: typeof Film;
  generation?: GenerationSummary;
};

const WORKFLOW_SHORTCUTS = [
  { id: "series", icon: ListOrdered },
  { id: "topic", icon: Target },
  { id: "recap", icon: ListChecks },
  { id: "trailer", icon: Play },
] as const;

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("shell");
  const tHome = useTranslations("home");
  const locale = useLocale();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [generations, setGenerations] = useState<GenerationSummary[]>([]);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    void fetchGenerations().then(setGenerations).catch(() => {});
  }, [open]);

  const socialAccess = useSocialAccess(open);
  const workflowsInfo = useWorkflowsInfo(open);
  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const offered = availableWorkflows(workflowsInfo);
    const actions: PaletteEntry[] = [
      { id: "new", label: t("nav.newGeneration"), hint: t("palette.newHint"), href: "/", icon: Plus },
      ...WORKFLOW_SHORTCUTS.filter((shortcut) => offered.has(shortcut.id)).map((shortcut) => ({
        id: `new-${shortcut.id}`,
        label: tHome(`palette.${shortcut.id}`),
        href: `/?workflow=${shortcut.id}`,
        icon: shortcut.icon,
      })),
      { id: "autopilot", label: "Viral Autopilot", hint: "Autonomous research, creation & publishing", href: "/autopilot", icon: Sparkles },
      { id: "editor", label: "Pro Editor & Director", hint: "AI storyboard, color grading, keyframes & timeline", href: "/editor", icon: Film },
      { id: "artemis-plans", label: "Artemis Styles & Pricing", hint: "Director styles, 30-day planner & plans", href: "/makeable", icon: Sparkles },
      { id: "library", label: "Library", hint: "Projects, clips & Google Drive", href: "/library", icon: Film },
      { id: "sniper", label: "Stream Sniper", hint: "Watch streams & auto-clip", href: "/sniper", icon: Target },
      { id: "voice", label: "Voice Studio", hint: "AI voiceover & dubbing", href: "/voice", icon: Mic },
      { id: "social-sched", label: "Social & Publishing", hint: "Calendar & connected accounts", href: "/social", icon: Calendar },
      { id: "autodm", label: "Instagram AutoDM & Insights", hint: "Comment-to-DM, follow gate & reel stats", href: "/social/autodm", icon: Share2 },
      { id: "schedule-queue", label: "Auto-Retry Queue", hint: "Background cron tasks", href: "/schedule", icon: Calendar },
      ...(socialAccess === true
        ? [
            { id: "social", label: "Connected Accounts", hint: "YouTube, Instagram & social login", href: "/social?tab=accounts", icon: Share2 },
            { id: "analytics", label: "Analytics", hint: "Views & post performance", href: "/analytics", icon: ChartColumn },
          ]
        : []),
      { id: "keys", label: "API Keys", hint: "Developer & MCP access keys", href: "/settings/api-keys", icon: Bot },
      { id: "settings", label: "Settings", hint: "Backend URL, Drive & AI keys", href: "/settings", icon: Settings },
    ].filter((entry) => !q || entry.label.toLowerCase().includes(q));

    const matches = generations
      .filter((gen) => !q || gen.source_title.toLowerCase().includes(q))
      .slice(0, 8)
      .map((gen) => ({
        id: gen.id,
        label: gen.source_title,
        hint: timeAgo(gen.created_at, locale),
        href: `/tasks/${gen.id}`,
        icon: Film,
        generation: gen,
      }));
    return [...actions, ...matches];
  }, [generations, query, socialAccess, workflowsInfo, t, tHome, locale]);

  const go = useCallback(
    (entry: PaletteEntry | undefined) => {
      if (!entry) return;
      onOpenChange(false);
      router.push(entry.href);
    },
    [onOpenChange, router]
  );

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="top-[18%] max-w-xl translate-y-0 gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">{t("search.dialog")}</DialogTitle>
        <div className="flex items-center gap-3 border-b px-4">
          <Search className="size-4 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((i) => Math.min(entries.length - 1, i + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((i) => Math.max(0, i - 1));
              }
              if (e.key === "Enter") {
                e.preventDefault();
                go(entries[active]);
              }
            }}
            placeholder={t("search.placeholder")}
            aria-label={t("search.inputLabel")}
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <Kbd>esc</Kbd>
        </div>
        <div ref={listRef} className="max-h-80 overflow-y-auto p-1.5" role="listbox">
          {entries.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              {t("search.empty", { query })}
            </p>
          )}
          {entries.map((entry, index) => (
            <button
              key={entry.id}
              type="button"
              role="option"
              aria-selected={index === active}
              data-index={index}
              onMouseMove={() => setActive(index)}
              onClick={() => go(entry)}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm",
                index === active && "bg-accent"
              )}
            >
              <entry.icon className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{entry.label}</span>
              {entry.generation ? <StatusBadge status={entry.generation.status} /> : null}
              {entry.hint && <span className="shrink-0 text-xs text-muted-foreground">{entry.hint}</span>}
              {index === active && <CornerDownLeft className="size-3.5 text-muted-foreground" />}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
