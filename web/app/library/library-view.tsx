"use client";

import { removeTaskDrafts } from "@/lib/editor/draft-cache";
import { useEffect, useState, useCallback, useRef } from "react";
import { useTranslations } from "next-intl";
import { ACTIVE_TASK_STATUSES, RETRYABLE_TASK_STATUSES } from "@/components/app/status-badge";
import { AppShell } from "@/components/app/app-shell";
import {
  InteractiveReply,
  PageSkeleton,
  StudioPageHeader,
  StudioSurface,
} from "@/components/studio/studio-surface";
import { Button } from "@/components/ui/button";

import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { GenerationCard } from "@/components/app/generation-card";
import { fetchGenerations, type GenerationSummary } from "@/lib/generations";
import { groupByOriginalVideo, type LibrarySort } from "@/lib/library-groups";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useSession } from "@/lib/auth-client";
import { formatSupportMessage, parseApiError } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import { StorageVideosView } from "@/components/library/storage-videos-view";
import { Youtube } from "@/components/icons";
import {
  Film,
  PlayCircle,
  Plus,
  Search,
  Loader2,
  PauseCircle,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";

type Task = GenerationSummary;

type BatchAction = "cancel" | "retry" | "delete" | null;

const fetchTasksList = fetchGenerations;

async function buildSupportError(response: Response, fallbackMessage: string) {
  const parsed = await parseApiError(response, fallbackMessage);
  return formatSupportMessage(parsed);
}

export default function LibraryView() {
  const t = useTranslations("library");
  const { data: session, isPending } = useSession();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [batchNotice, setBatchNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const [activeBatchAction, setActiveBatchAction] = useState<BatchAction>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "ready" | "active" | "attention">("all");
  const [sort, setSort] = useState<LibrarySort>("newest");
  const [activeTab, setActiveTab] = useState<"storage" | "tasks">("storage");
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key === "/" && !target?.closest("input, textarea, select, [contenteditable=true]")) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const handleGenDeleted = (e: Event) => {
      const customEvent = e as CustomEvent<{ id: string }>;
      if (customEvent.detail?.id) {
        setTasks((prev) => prev.filter((t) => t.id !== customEvent.detail.id));
        setSelectedTaskIds((prev) => prev.filter((id) => id !== customEvent.detail.id));
      }
    };
    window.addEventListener("generation-deleted", handleGenDeleted);
    return () => window.removeEventListener("generation-deleted", handleGenDeleted);
  }, []);

  useEffect(() => {
    const loadTasks = async () => {
      if (!session?.user?.id) {
        setTasks([]);
        setSelectedTaskIds([]);
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError(null);
        const nextTasks = await fetchTasksList();
        setTasks(nextTasks);
        setSelectedTaskIds((current) =>
          current.filter((taskId) => nextTasks.some((task) => task.id === taskId)),
        );
      } catch (err) {
        console.error("Error fetching tasks:", err);
        setError(err instanceof Error ? err.message : t("loadError"));
      } finally {
        setIsLoading(false);
      }
    };

    void loadTasks();
  }, [session?.user?.id, t]);

  const refreshTasks = useCallback(async () => {
    const nextTasks = await fetchTasksList();
    setTasks(nextTasks);
    setSelectedTaskIds((current) =>
      current.filter((taskId) => nextTasks.some((task) => task.id === taskId)),
    );
  }, []);

  const hasActiveTasks = tasks.some((task) => ACTIVE_TASK_STATUSES.includes(task.status));
  useEffect(() => {
    if (!session?.user?.id || !hasActiveTasks) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try { await refreshTasks(); }
      catch { /* Preserve the last list during a transient network outage. */ }
      if (!stopped) timer = setTimeout(refresh, 5000);
    };
    timer = setTimeout(refresh, 5000);
    const onFocus = () => { void refreshTasks().catch(() => {}); };
    window.addEventListener("focus", onFocus);
    return () => { stopped = true; clearTimeout(timer); window.removeEventListener("focus", onFocus); };
  }, [session?.user?.id, hasActiveTasks, refreshTasks]);

  const selectedTasks = tasks.filter((task) => selectedTaskIds.includes(task.id));
  const selectedCount = selectedTasks.length;
  const completedCount = tasks.filter((task) => task.status === "completed").length;
  const activeCount = tasks.filter((task) => ACTIVE_TASK_STATUSES.includes(task.status)).length;
  const attentionCount = tasks.filter((task) => RETRYABLE_TASK_STATUSES.includes(task.status)).length;
  const cancelableCount = selectedTasks.filter((task) =>
    ACTIVE_TASK_STATUSES.includes(task.status),
  ).length;
  const retryableCount = selectedTasks.filter((task) =>
    RETRYABLE_TASK_STATUSES.includes(task.status),
  ).length;
  const allVisibleSelected = tasks.length > 0 && tasks.every((task) => selectedTaskIds.includes(task.id));
  const someSelected = selectedCount > 0 && !allVisibleSelected;

  const handleToggleTask = (taskId: string) => {
    setBatchNotice(null);
    setSelectedTaskIds((current) => {
      if (current.includes(taskId)) {
        return current.filter((id) => id !== taskId);
      }
      return [...current, taskId];
    });
  };

  const handleToggleAllVisible = () => {
    setBatchNotice(null);
    if (allVisibleSelected) {
      setSelectedTaskIds([]);
      return;
    }
    setSelectedTaskIds(tasks.map((task) => task.id));
  };

  const runBatchAction = async (
    action: Exclude<BatchAction, null>,
    targetTaskIds: string[],
    requestFactory: (taskId: string) => Promise<Response>,
    labels: {
      empty: string;
      fallback: string;
      success: (count: number) => string;
      partial: (successCount: number, failureCount: number, firstError: string) => string;
    },
  ) => {
    if (!session?.user?.id) return;

    if (targetTaskIds.length === 0) {
      setBatchNotice({ tone: "error", message: labels.empty });
      return;
    }

    setActiveBatchAction(action);
    setBatchNotice(null);

    const results = await Promise.allSettled(
      targetTaskIds.map(async (taskId) => {
        const response = await requestFactory(taskId);
        if (!response.ok) {
          throw new Error(await buildSupportError(response, labels.fallback));
        }
        return taskId;
      }),
    );

    const fulfilled = results.filter(
      (result): result is PromiseFulfilledResult<string> => result.status === "fulfilled",
    );
    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );

    try {
      if (fulfilled.length > 0) await refreshTasks();

      if (rejected.length === 0) {
        setBatchNotice({ tone: "success", message: labels.success(fulfilled.length) });
      } else {
        const firstFailure = rejected[0]?.reason;
        const firstError =
          firstFailure instanceof Error
            ? firstFailure.message
            : typeof firstFailure === "string"
              ? firstFailure
              : labels.fallback;
        setBatchNotice({
          tone: "error",
          message: labels.partial(fulfilled.length, rejected.length, firstError),
        });
      }
    } catch (refreshError) {
      console.error("Error refreshing task list:", refreshError);
      setBatchNotice({
        tone: "error",
        message:
          refreshError instanceof Error
            ? refreshError.message
            : t("refreshError"),
      });
    } finally {
      setActiveBatchAction(null);
    }
  };

  const handleCancelSelected = async () => {
    const targetTaskIds = selectedTasks
      .filter((task) => ACTIVE_TASK_STATUSES.includes(task.status))
      .map((task) => task.id);

    await runBatchAction(
      "cancel",
      targetTaskIds,
      (taskId) => fetch(`/api/tasks/${encodeURIComponent(taskId)}/cancel`, { method: "POST" }),
      {
        empty: t("cancel.empty"),
        fallback: t("cancel.fallback"),
        success: (count) => t("cancel.success", { count }),
        partial: (s, f, err) => t("cancel.partial", { success: s, failed: f, error: err }),
      },
    );
  };

  const handleRetrySelected = async () => {
    const targetTaskIds = selectedTasks
      .filter((task) => RETRYABLE_TASK_STATUSES.includes(task.status))
      .map((task) => task.id);

    await runBatchAction(
      "retry",
      targetTaskIds,
      (taskId) => fetch(`/api/tasks/${encodeURIComponent(taskId)}/resume`, { method: "POST" }),
      {
        empty: t("retry.empty"),
        fallback: t("retry.fallback"),
        success: (count) => t("retry.success", { count }),
        partial: (s, f, err) => t("retry.partial", { success: s, failed: f, error: err }),
      },
    );
  };

  const handleDeleteSelected = async () => {
    const targetTaskIds = [...selectedTaskIds];

    // Optimistically update list without full UI refresh
    setTasks((prev) => prev.filter((t) => !targetTaskIds.includes(t.id)));
    setSelectedTaskIds([]);

    await runBatchAction(
      "delete",
      targetTaskIds,
      async (taskId) => {
        const response = await fetch(`/api/tasks/${encodeURIComponent(taskId)}`, { method: "DELETE" });
        if (response.ok) removeTaskDrafts(taskId);
        return response;
      },
      {
        empty: t("delete.empty"),
        fallback: t("delete.fallback"),
        success: (count) => t("delete.success", { count }),
        partial: (s, f, err) => t("delete.partial", { success: s, failed: f, error: err }),
      },
    );

    setShowDeleteDialog(false);
  };

  /* ── Loading / Auth gates ─────────────────────────────────── */

  if (isPending) {
    return (
      <AppShell>
        <PageSkeleton variant="cards" cards={5} />
      </AppShell>
    );
  }

  /* ── Main render ──────────────────────────────────────────── */

  const query = search.trim().toLowerCase();
  const visibleTasks = tasks.filter((task) => {
    if (query && !task.source_title.toLowerCase().includes(query)) return false;
    if (filter === "ready") return task.status === "completed";
    if (filter === "active") return ACTIVE_TASK_STATUSES.includes(task.status);
    if (filter === "attention") return RETRYABLE_TASK_STATUSES.includes(task.status);
    return true;
  });
  const filters: { id: typeof filter; label: string; count: number }[] = [
    { id: "all", label: t("filters.all"), count: tasks.length },
    { id: "ready", label: t("filters.ready"), count: completedCount },
    { id: "active", label: t("filters.active"), count: activeCount },
    { id: "attention", label: t("filters.attention"), count: attentionCount },
  ];

  const renderGenerationGrid = (items: Task[]) => (
    <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((task, idx) => (
        <GenerationCard
          key={`${task.id}-${idx}`}
          generation={task}
          showStatus
          selected={selectedTaskIds.includes(task.id)}
          onToggle={() => handleToggleTask(task.id)}
          selectionDisabled={activeBatchAction !== null}
          onDeleted={(deletedId) => {
            setTasks((prev) => prev.filter((t) => t.id !== deletedId));
            setSelectedTaskIds((prev) => prev.filter((id) => id !== deletedId));
          }}
        />
      ))}
    </div>
  );

  return (
    <AppShell>
      <main className={cn("mx-auto w-full max-w-6xl px-4 py-8 space-y-6", selectedCount > 0 && "pb-32")}>
        <StudioPageHeader
          title={t("title")}
          subtitle="Browse rendered shorts in storage, launch YouTube Studio manual publishing, or inspect pipeline tasks."
          icon={<Film className="size-5" />}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {activeTab === "tasks" && (
                <div className="relative flex-1 sm:w-64 sm:flex-none">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    ref={searchRef}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t("searchPlaceholder")}
                    aria-label={t("searchLabel")}
                    className="h-9 rounded-xl border-0 bg-muted/50 pl-9 pr-8"
                  />
                  <Kbd className="absolute right-2 top-1/2 -translate-y-1/2">/</Kbd>
                </div>
              )}
              <Button asChild size="sm" className="h-9 rounded-xl">
                <Link href="/"><Plus className="size-4 mr-1" /><span>{t("new")}</span></Link>
              </Button>
            </div>
          }
        />

        {/* Top Tab Bar: Storage Videos vs Pipeline Tasks */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("storage")}
            className={cn(
              "flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all",
              activeTab === "storage"
                ? "bg-foreground text-background shadow-sm"
                : "bg-muted/35 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            <Youtube className="size-4 text-red-500" />
            Rendered Videos & Storage
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("tasks")}
            className={cn(
              "flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all",
              activeTab === "tasks"
                ? "bg-foreground text-background shadow-sm"
                : "bg-muted/35 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            <PlayCircle className="size-4 text-purple-500" />
            Generation Tasks & Pipelines
          </button>
        </div>

        {activeTab === "storage" ? (
          <StudioSurface>
            <StorageVideosView />
          </StudioSurface>
        ) : !session?.user ? (
          <StudioSurface className="mx-auto max-w-4xl py-16 text-center">
            <h2 className="text-xl font-bold text-foreground mb-2">{t("signInTitle")}</h2>
            <p className="text-muted-foreground mb-6 text-sm">{t("signInBody")}</p>
            <Link href="/sign-in"><Button size="sm">{t("signIn")}</Button></Link>
          </StudioSurface>
        ) : (
          <>
            {!isLoading && !error && tasks.length > 0 && (
          <div className="scrollbar-none -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <div className="flex shrink-0 items-center gap-1.5" role="tablist" aria-label={t("filterLabel")}>
              {filters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.id}
                  onClick={() => setFilter(item.id)}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
                    filter === item.id ? "bg-foreground text-background" : "bg-muted/40 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                  <span className={cn("tabular-nums", filter === item.id ? "opacity-70" : "opacity-60")}>{item.count}</span>
                </button>
              ))}
            </div>
            <div className="ml-auto inline-flex shrink-0 rounded-xl bg-muted/40 p-0.5" role="tablist" aria-label={t("sortLabel")}>
              {(["newest", "video"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={sort === value}
                  onClick={() => setSort(value)}
                  className={cn(
                    "h-7 rounded-lg px-3 text-xs font-medium transition-colors",
                    sort === value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t(`sort.${value}`)}
                </button>
              ))}
            </div>
          <div className="hidden items-center gap-2 pl-4 sm:flex">
            <Checkbox
              id="select-all"
              checked={allVisibleSelected ? true : someSelected ? "indeterminate" : false}
              onCheckedChange={handleToggleAllVisible}
              disabled={activeBatchAction !== null}
              aria-label={t("selectAllGenerations")}
            />
            <label htmlFor="select-all" className="text-xs text-muted-foreground">
              {selectedCount > 0 ? t("selectedOf", { selected: selectedCount, total: tasks.length }) : t("selectAll")}
            </label>
          </div>
        </div>
      )}

      <InteractiveReply
        running={activeBatchAction !== null}
        progress={activeBatchAction !== null ? 65 : 0}
        loadingLabel={
          activeBatchAction === "delete"
            ? "Deleting selected items..."
            : activeBatchAction === "retry"
              ? "Retrying selected tasks..."
              : "Canceling selected tasks..."
        }
        reply={
          batchNotice
            ? { tone: batchNotice.tone, message: batchNotice.message }
            : error
              ? { tone: "error", message: error }
              : null
        }
        onDismiss={() => {
          setBatchNotice(null);
          setError(null);
        }}
      />

      <div>
        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />)}
          </div>
        ) : error ? (
          <StudioSurface className="py-12 text-center">
            <p className="text-sm text-muted-foreground">{error}</p>
          </StudioSurface>
        ) : tasks.length === 0 ? (
          <StudioSurface className="flex flex-col items-center px-6 py-20 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-background/80"><PlayCircle className="size-7 text-muted-foreground" /></span>
            <h2 className="mt-4 text-lg font-semibold">{t("emptyTitle")}</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">{t("emptyBody")}</p>
            <Button asChild className="mt-6 rounded-xl"><Link href="/">{t("create")}</Link></Button>
          </StudioSurface>
        ) : visibleTasks.length === 0 ? (
          <StudioSurface className="px-6 py-16 text-center text-sm text-muted-foreground">
            {query ? t("noQuery", { query: search.trim() }) : t("noFilter")}
          </StudioSurface>
        ) : sort === "video" ? (
          <div className="space-y-8">
            {groupByOriginalVideo(visibleTasks).map((group) => (
              <section key={group.key}>
                <h2 className="mb-3 truncate font-display text-lg font-semibold tracking-tight">{group.title}</h2>
                {renderGenerationGrid(group.tasks)}
              </section>
            ))}
          </div>
        ) : (
          renderGenerationGrid(visibleTasks)
        )}
      </div>

      {/* ── Floating batch command bar ────────────────────────── */}
      {selectedCount > 0 && (
        <div
          className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 pb-4 pointer-events-none md:bottom-0 md:pb-6 md:pl-64"
          style={{ animation: "command-bar-in 0.25s cubic-bezier(0.16, 1, 0.3, 1) both" }}
        >
          <div
            className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-stone-800 bg-stone-950 px-2 py-2 shadow-2xl dark:border-stone-700 dark:bg-stone-800"
            style={{ animation: "command-bar-pulse 3s ease-in-out infinite" }}
          >
            {/* Select all checkbox */}
            <div className="flex items-center gap-2.5 pl-2 pr-3">
              <Checkbox
                checked={allVisibleSelected ? true : someSelected ? "indeterminate" : false}
                onCheckedChange={handleToggleAllVisible}
                disabled={activeBatchAction !== null}
                aria-label={t("selectAll")}
                className="border-stone-600 data-[state=checked]:bg-white data-[state=checked]:text-stone-950 data-[state=checked]:border-white data-[state=indeterminate]:bg-stone-500 data-[state=indeterminate]:border-stone-500"
              />
              <span className="text-sm font-medium text-white tabular-nums">
                {selectedCount}
                <span className="text-stone-400 ml-0.5">
                  {" "}{t("selected")}
                </span>
              </span>
            </div>

            <Separator orientation="vertical" className="h-6 bg-stone-700 dark:bg-stone-600" />

            {/* Action buttons */}
            <div className="flex items-center gap-0.5 px-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleCancelSelected()}
                    disabled={cancelableCount === 0 || activeBatchAction !== null}
                    className="text-stone-300 hover:text-white hover:bg-stone-800 disabled:text-stone-600 disabled:hover:bg-transparent dark:hover:bg-stone-700 dark:disabled:text-stone-500"
                  >
                    {activeBatchAction === "cancel" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <PauseCircle className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">{t("cancel.action")}</span>
                    {cancelableCount > 0 && (
                      <span className="text-xs text-stone-500 dark:text-stone-400">{cancelableCount}</span>
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={8}>
                  {t("cancel.tooltip", { count: cancelableCount })}
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleRetrySelected()}
                    disabled={retryableCount === 0 || activeBatchAction !== null}
                    className="text-stone-300 hover:text-white hover:bg-stone-800 disabled:text-stone-600 disabled:hover:bg-transparent dark:hover:bg-stone-700 dark:disabled:text-stone-500"
                  >
                    {activeBatchAction === "retry" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RotateCcw className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">{t("retry.action")}</span>
                    {retryableCount > 0 && (
                      <span className="text-xs text-stone-500 dark:text-stone-400">{retryableCount}</span>
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={8}>
                  {t("retry.tooltip", { count: retryableCount })}
                </TooltipContent>
              </Tooltip>

              <Separator orientation="vertical" className="h-6 bg-stone-700 dark:bg-stone-600" />

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowDeleteDialog(true)}
                    disabled={selectedCount === 0 || activeBatchAction !== null}
                    className="text-red-400 hover:text-red-300 hover:bg-red-950/50 disabled:text-stone-600 disabled:hover:bg-transparent dark:hover:bg-red-950/60 dark:disabled:text-stone-500"
                  >
                    {activeBatchAction === "delete" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">{t("delete.action")}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={8}>
                  {t("delete.tooltip", { count: selectedCount })}
                </TooltipContent>
              </Tooltip>
            </div>

            <Separator orientation="vertical" className="h-6 bg-stone-700 dark:bg-stone-600" />

            {/* Clear selection */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    setSelectedTaskIds([]);
                    setBatchNotice(null);
                  }}
                  disabled={activeBatchAction !== null}
                  className="text-stone-400 hover:text-white hover:bg-stone-800 rounded-xl dark:hover:bg-stone-700"
                  aria-label={t("clearSelection")}
                >
                  <X className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={8}>
                {t("clearSelection")}
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      )}

      {/* ── Delete confirmation dialog ────────────────────────── */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("delete.title", { count: selectedCount })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("delete.description", { count: selectedCount })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={activeBatchAction === "delete"}>{t("cancelDialog")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDeleteSelected()}
              disabled={activeBatchAction === "delete" || selectedCount === 0}
              className="bg-red-600 hover:bg-red-700"
            >
              {activeBatchAction === "delete" ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t("delete.pending")}
                </>
              ) : (
                t("delete.action")
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
        </>
      )}
      </main>
    </AppShell>
  );
}
