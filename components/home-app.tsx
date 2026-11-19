"use client";

import React, { useRef } from "react";
import Link from "next/link";
import {
  AlertCircle, ArrowUp, ChevronDown, FileVideo, Info, Link2, Loader2, MessageSquareText,
  Paperclip, SlidersHorizontal, Upload, X, Zap,
} from "lucide-react";
import { AppShell } from "@/components/app/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PaymentFailedBanner } from "@/components/payment-failed-banner";
import { SubscriptionCancelBanner } from "@/components/subscription-cancel-banner";
import { UpgradeDialog, getUpgradeState } from "@/components/billing/upgrade-prompt";
import { FeatureTourHost } from "@/components/feature-tour";
import { ComposerSettings } from "@/components/composer-settings";
import { VideoSourceIcon } from "@/components/video-source-icon";
import { WorkflowPicker } from "@/components/workflow-picker";
import { VideoDownloadStatus } from "@/components/app/video-download-status";
import { RefMediaPicker } from "@/components/app/ref-media-picker";
import { getYouTubeThumbnailUrl, validateVideoSourceUrl, formatUploadLimit } from "@/lib/video-upload";
import { INSTRUCTIONS_MAX_CHARS, TOPIC_MAX_CHARS } from "@/lib/workflows";
import { useHomeState } from "./home/use-home-state";
import { buildComposerSections } from "./home/composer-settings-sections";
import { RecentGenerations } from "./home/recent-generations";
import { PlanStatusNudge } from "./home/plan-status-nudge";
import { Chip } from "./home/chip";
import { cn } from "@/lib/utils";

/**
 * Compact Creator Workspace: Classic card layout with live caption & framing previews,
 * inline AI editing prompt, and unified studio controls.
 */
export default function HomeApp() {
  const state = useHomeState();
  const fontUploadRef = useRef<HTMLInputElement | null>(null);

  if (state.isPending && !state.session?.user) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-2xl space-y-4">
          <Skeleton className="mx-auto h-9 w-64 rounded-full" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const upgradeState = state.billingSummary?.monetization_enabled
    ? getUpgradeState(state.billingSummary)
    : null;

  const youtubeThumbnailUrl = !state.file && state.url.trim()
    ? getYouTubeThumbnailUrl(state.url)
    : null;

  const urlSource = state.url.trim() ? validateVideoSourceUrl(state.url).source : undefined;
  const hasSource = Boolean(state.file || state.url.trim());
  const canSubmit = hasSource && !state.isLoading;

  const sections = buildComposerSections({
    t: state.t,
    controlsDisabled: state.isLoading,
    selectedLength: state.clipLength,
    onSelectLength: state.setClipLength,
    reelCount: state.reelCount,
    setReelCount: state.setReelCount,
    addSubtitles: state.addSubtitles,
    setAddSubtitles: state.setAddSubtitles,
    captionTemplate: state.captionTemplate,
    setCaptionTemplate: state.setCaptionTemplate,
    availableTemplates: state.availableTemplates,
    fontFamily: state.fontFamily,
    setFontFamily: state.setFontFamily,
    fontSize: state.fontSize,
    setFontSize: state.setFontSize,
    fontColor: state.fontColor,
    setFontColor: state.setFontColor,
    availableFonts: state.availableFonts,
    fontSearch: state.fontSearch,
    setFontSearch: state.setFontSearch,
    onFontUpload: () => {},
    isUploadingFont: state.isUploadingFont,
    canUploadCustomFonts: true,
    onUpgradePrompt: () => state.openUpgrade({ kind: "custom_fonts" }),
    youtubeThumbnailUrl,
    outputFormat: state.outputFormat,
    setOutputFormat: state.setOutputFormat,
    cutLongPauses: state.cutLongPauses,
    setCutLongPauses: state.setCutLongPauses,
    pauseThresholdMs: state.pauseThresholdMs,
    setPauseThresholdMs: state.setPauseThresholdMs,
    removeFillerWords: state.removeFillerWords,
    setRemoveFillerWords: state.setRemoveFillerWords,
    filteredWords: "",
    setFilteredWords: () => {},
    includeBroll: state.includeBroll,
    setIncludeBroll: state.setIncludeBroll,
    brollAvailable: state.brollAvailable,
    hookMode: state.hookMode,
    setHookMode: state.setHookMode,
  });

  const settingsSummary = `${state.reelCount} Reels · ${state.clipLength} · ${state.outputFormat}`;

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-8 sm:px-8 md:pt-14">
        {state.billingSummary?.cancel_at && state.billingSummary.subscription_provider === "stripe" && (
          <SubscriptionCancelBanner cancelAt={state.billingSummary.cancel_at} onRestarted={() => state.updateBillingSummary({ cancel_at: null })} className="mb-6" />
        )}
        {upgradeState?.needsPayment && <PaymentFailedBanner className="mb-6" />}

        {/* Hero Section */}
        <div className="mx-auto max-w-3xl text-center space-y-3">
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
            Welcome back, <span className="text-gradient bg-clip-text text-transparent bg-gradient-to-r from-brand to-amber-500">{state.session?.user?.name?.split(" ")[0] || "Creator"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">{state.t(`subtitleByWorkflow.${state.activeWorkflow}`)}</p>
          {upgradeState && <PlanStatusNudge state={upgradeState} onUpgrade={state.openUpgrade} />}
          <VideoDownloadStatus />
          {state.workflowsEnabled && (
            <div className="pt-2">
              <WorkflowPicker value={state.activeWorkflow} onChange={state.setWorkflow} disabled={state.isLoading} available={state.offeredWorkflows} labelId="workflow-picker" />
            </div>
          )}
        </div>

        {/* Compact Composer Card */}
        <div className="mx-auto mt-6 max-w-3xl">
          <form
            onSubmit={state.handleSubmit}
            className="rounded-2xl border border-border/80 bg-card shadow-lg backdrop-blur-md transition-all focus-within:border-foreground/30 focus-within:ring-2 focus-within:ring-ring/20"
          >
            <input type="file" accept="video/*" ref={state.fileInputRef} onChange={(e) => state.attachFile(e.target.files?.[0] ?? null)} disabled={state.isLoading} className="hidden" />
            <input type="file" accept=".ttf,.otf" ref={fontUploadRef} onChange={() => {}} className="hidden" />

            <div className="flex items-center gap-3 p-3 sm:p-4">
              {state.file ? (
                <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-muted/60 p-2.5 pr-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-foreground text-background"><FileVideo className="size-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{state.file.name}</p>
                    <p className="text-xs text-muted-foreground">{state.file.size ? `${(state.file.size / (1024 * 1024)).toFixed(1)} MB` : "Ready to upload"}</p>
                  </div>
                  <button type="button" onClick={() => state.attachFile(null)} className="rounded-lg p-1 text-muted-foreground hover:bg-background"><X className="size-4" /></button>
                </div>
              ) : (
                <>
                  {youtubeThumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={youtubeThumbnailUrl} alt="" className="hidden h-11 w-20 shrink-0 rounded-lg object-cover sm:block border" />
                  ) : (
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                      {urlSource ? <VideoSourceIcon source={urlSource} className="size-5" /> : <Link2 className="size-5" />}
                    </span>
                  )}
                  <input
                    id="youtube-url"
                    ref={state.urlInputRef}
                    type="url"
                    autoFocus
                    placeholder={state.t("urlPlaceholder")}
                    value={state.url}
                    onPaste={() => { state.pastedIntoUrl.current = true; }}
                    onChange={(e) => state.changeUrl(e.target.value)}
                    disabled={state.isLoading}
                    className="h-11 w-full bg-transparent text-sm sm:text-base outline-none placeholder:text-muted-foreground/70"
                  />
                </>
              )}

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => state.setHookMode(!state.hookMode)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border transition-all",
                    state.hookMode ? "bg-amber-500/15 border-amber-500/50 text-amber-600 dark:text-amber-400" : "bg-muted/40 border-border/60 text-muted-foreground hover:bg-muted"
                  )}
                  title="Viral Hook Cold-Open & Retention Intro"
                >
                  <Zap className="size-3 text-amber-500" />
                  <span className="hidden sm:inline">Hook:</span>
                  <span>{state.hookMode ? "ON" : "OFF"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => state.setUseMemes(!state.useMemes)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border transition-all",
                    state.useMemes ? "bg-indigo-500/15 border-indigo-500/50 text-indigo-600 dark:text-indigo-400" : "bg-muted/40 border-border/60 text-muted-foreground hover:bg-muted"
                  )}
                >
                  <span>🎭</span>
                  <span className="hidden sm:inline">Memes:</span>
                  <span>{state.useMemes ? "ON" : "OFF"}</span>
                </button>
                <RefMediaPicker reference={state.refMedia} onSelect={state.setRefMedia} disabled={state.isLoading} />
              </div>
            </div>

            {/* Inline AI Prompt Field */}
            {state.promptOpen && (
              <div className="flex items-start gap-2 border-t border-border/50 px-4 py-2.5 bg-muted/15 animate-fadeIn">
                <MessageSquareText className="size-4 text-brand mt-2 shrink-0" />
                <div className="flex-1 min-w-0">
                  <Textarea
                    rows={1}
                    maxLength={INSTRUCTIONS_MAX_CHARS}
                    placeholder="Describe how to edit (e.g. snappy cuts, keep punchline finish, neon glow captions)..."
                    value={state.instructions}
                    onChange={(e) => state.setInstructions(e.target.value)}
                    className="min-h-9 resize-none border-0 bg-transparent p-0 text-xs sm:text-sm shadow-none focus-visible:ring-0"
                  />
                </div>
                <button type="button" onClick={() => { state.setInstructions(""); state.setPromptOpen(false); }} className="text-muted-foreground hover:text-foreground p-1">
                  <X className="size-3.5" />
                </button>
              </div>
            )}

            {/* Bottom Controls Bar */}
            <div className="flex items-center gap-1.5 border-t border-border/40 px-3 py-2.5 sm:px-4">
              {!state.file && (
                <Chip onClick={() => state.fileInputRef.current?.click()} disabled={state.isLoading}>
                  <Paperclip className="size-3.5" /><span className="hidden sm:inline">{state.t("upload")}</span>
                </Chip>
              )}

              <Chip onClick={() => state.setPromptOpen(!state.promptOpen)} active={state.promptOpen || Boolean(state.instructions.trim())}>
                <MessageSquareText className="size-3.5 text-brand" />
                <span>AI Prompt</span>
              </Chip>

              <ComposerSettings
                label={state.t("composerSettings.chip")}
                footer={<button type="button" onClick={state.resetSettings} className="w-full text-left text-xs text-muted-foreground hover:text-foreground">Reset to defaults</button>}
                sections={sections}
                trigger={
                  <Chip active={state.settingsOpen} className="min-w-0">
                    <SlidersHorizontal className="size-3.5 shrink-0" />
                    <span className="truncate">{settingsSummary}</span>
                    <ChevronDown className="size-3 opacity-60 shrink-0" />
                  </Chip>
                }
              />

              <div className="ml-auto flex items-center gap-2 shrink-0">
                {state.isLoading && state.statusMessage && (
                  <span className="hidden text-xs text-muted-foreground sm:inline-block animate-pulse">{state.statusMessage}</span>
                )}
                <Popover>
                  <PopoverTrigger asChild>
                    <button type="button" className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                      <Info className="size-4" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-64 text-xs space-y-1.5 p-3">
                    <p className="font-semibold text-foreground">Upload Limits</p>
                    <p className="text-muted-foreground">Up to 3GB local video or 4-hour YouTube source.</p>
                  </PopoverContent>
                </Popover>

                <Button
                  type="submit"
                  size="icon"
                  disabled={!canSubmit}
                  className="size-9 rounded-full bg-brand text-brand-foreground shadow-sm hover:bg-brand/90 disabled:opacity-50"
                >
                  {state.isLoading ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
                </Button>
              </div>
            </div>
          </form>

          {state.error && (
            <Alert className="mt-4 border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/40">
              <AlertCircle className="size-4 text-red-500" />
              <AlertDescription className="text-sm text-red-700 dark:text-red-300">{state.error}</AlertDescription>
            </Alert>
          )}
        </div>

        <RecentGenerations recent={state.recent} onDeleted={state.handleDeleteRecent} />
        <FeatureTourHost enabled={Boolean(state.session?.user?.id)} busy={hasSource || state.isLoading} />
        <UpgradeDialog open={state.upgradeReason !== null} onOpenChange={(open) => { if (!open) state.setUpgradeReason(null); }} reason={state.upgradeReason ?? state.lastUpgradeReason} billing={state.billingSummary} source="home" />
      </main>
    </AppShell>
  );
}
