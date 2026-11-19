"use client";

import React from "react";
import { AlertCircle, SlidersHorizontal, MessageSquareText } from "lucide-react";
import { AppShell } from "@/components/app/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PaymentFailedBanner } from "@/components/payment-failed-banner";
import { SubscriptionCancelBanner } from "@/components/subscription-cancel-banner";
import { UpgradeDialog, getUpgradeState } from "@/components/billing/upgrade-prompt";
import { FeatureTourHost } from "@/components/feature-tour";
import { getYouTubeThumbnailUrl, validateVideoSourceUrl } from "@/lib/video-upload";
import { useHomeState } from "./home/use-home-state";
import { HeroHeader } from "./home/hero-header";
import { VideoComposer } from "./home/video-composer";
import { AIPromptCollapsible } from "./home/ai-prompt-collapsible";
import { StudioControlsPanel } from "./home/studio-controls-panel";
import { RecentGenerations } from "./home/recent-generations";
import { cn } from "@/lib/utils";

/**
 * Artemis AI Studio Main Workspace: Redesigned with clean aesthetics,
 * icon-style collapsible cards, dynamic smooth animations, and modular architecture.
 */
export default function HomeApp() {
  const state = useHomeState();

  if (state.isPending || !state.session?.user) {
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

  const urlSource = state.url.trim()
    ? validateVideoSourceUrl(state.url).source
    : undefined;

  const hasSource = Boolean(state.file || state.url.trim());
  const canSubmit = hasSource && !state.isLoading;

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-8 sm:px-8 md:pt-14">
        {/* Subscription / Billing Banners */}
        {state.billingSummary?.cancel_at && state.billingSummary.subscription_provider === "stripe" && (
          <SubscriptionCancelBanner
            cancelAt={state.billingSummary.cancel_at}
            onRestarted={() => state.updateBillingSummary({ cancel_at: null })}
            className="mb-6"
          />
        )}
        {upgradeState?.needsPayment && <PaymentFailedBanner className="mb-6" />}

        {/* Hero Section & Workflow Pill Bar */}
        <HeroHeader
          userName={state.session.user.name}
          activeWorkflow={state.activeWorkflow}
          workflowsEnabled={state.workflowsEnabled}
          offeredWorkflows={state.offeredWorkflows}
          onSelectWorkflow={state.setWorkflow}
          controlsDisabled={state.isLoading}
          upgradeState={upgradeState}
          onUpgradePrompt={state.openUpgrade}
          subtitle="Generate high-retention viral reels, vertical shorts, and engaging clips with AI."
        />

        {/* Central Creation Workspace */}
        <div className="mx-auto mt-6 max-w-3xl space-y-3.5">
          {/* Main Video Composer */}
          <VideoComposer
            url={state.url}
            onChangeUrl={state.changeUrl}
            onBlurUrl={() => {}}
            onPasteUrl={() => { state.pastedIntoUrl.current = true; }}
            file={state.file}
            onAttachFile={state.attachFile}
            youtubeThumbnailUrl={youtubeThumbnailUrl}
            urlSource={urlSource}
            controlsDisabled={state.isLoading}
            isLoading={state.isLoading}
            statusMessage={state.statusMessage}
            useMemes={state.useMemes}
            setUseMemes={state.setUseMemes}
            refMedia={state.refMedia}
            setRefMedia={state.setRefMedia}
            activeWorkflow={state.activeWorkflow}
            topic={state.topic}
            setTopic={state.setTopic}
            showTopicIssue={state.showTopicIssue}
            topicProblem={null}
            topicInputRef={state.topicInputRef}
            urlInputRef={state.urlInputRef}
            fileInputRef={state.fileInputRef}
            rescue={state.rescue}
            suggestion={state.suggestion}
            onUndoRescue={() => state.setRescue(null)}
            onMoveToInstructions={() => {
              if (state.rescue?.text) {
                state.setInstructions((p) => p ? `${p}\n${state.rescue!.text}` : state.rescue!.text);
                state.setPromptOpen(true);
                state.setRescue(null);
              }
            }}
            onApplySuggestion={(intent) => {
              if (intent.workflow) state.setWorkflow(intent.workflow);
              state.setSuggestion(null);
            }}
            onSubmit={state.handleSubmit}
            canSubmit={canSubmit}
            instructionsOpen={state.promptOpen}
            onToggleInstructions={() => state.setPromptOpen(!state.promptOpen)}
            hasInstructions={Boolean(state.instructions.trim())}
          />

          {/* Quick-toggle action bar for collapsible sections */}
          <div className="flex items-center justify-between px-1 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => state.setPromptOpen(!state.promptOpen)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition-all shadow-2xs select-none",
                  state.promptOpen || state.instructions.trim()
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold"
                    : "border-border/60 bg-muted/30 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <MessageSquareText className="size-3.5" />
                <span>AI Prompt</span>
                {state.instructions.trim() && (
                  <span className="size-1.5 rounded-full bg-amber-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() => state.setSettingsOpen(!state.settingsOpen)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition-all shadow-2xs select-none",
                  state.settingsOpen
                    ? "border-brand/40 bg-brand/10 text-brand font-semibold"
                    : "border-border/60 bg-muted/30 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <SlidersHorizontal className="size-3.5" />
                <span>Studio Settings</span>
                <span className="rounded-md bg-muted px-1.5 py-0.2 text-[10px] text-muted-foreground font-semibold">
                  {state.reelCount} Reels · {state.outputFormat}
                </span>
              </button>
            </div>

            {state.isLoading && state.statusMessage && (
              <span className="text-xs text-muted-foreground animate-pulse font-medium">
                {state.statusMessage}
              </span>
            )}
          </div>

          {/* Collapsible 1: AI Prompt & Custom Instructions */}
          <AIPromptCollapsible
            instructions={state.instructions}
            setInstructions={state.setInstructions}
            isOpen={state.promptOpen}
            onToggle={() => state.setPromptOpen(!state.promptOpen)}
            disabled={state.isLoading}
          />

          {/* Collapsible 2: Studio Settings & Controls */}
          <StudioControlsPanel
            isOpen={state.settingsOpen}
            onToggle={() => state.setSettingsOpen(!state.settingsOpen)}
            reelCount={state.reelCount}
            setReelCount={state.setReelCount}
            selectedLength={state.clipLength}
            onSelectLength={state.setClipLength}
            outputFormat={state.outputFormat}
            setOutputFormat={state.setOutputFormat}
            addSubtitles={state.addSubtitles}
            setAddSubtitles={state.setAddSubtitles}
            captionTemplate={state.captionTemplate}
            setCaptionTemplate={state.setCaptionTemplate}
            availableTemplates={state.availableTemplates}
            fontFamily={state.fontFamily}
            setFontFamily={state.setFontFamily}
            fontSize={state.fontSize}
            setFontSize={state.setFontSize}
            fontColor={state.fontColor}
            setFontColor={state.setFontColor}
            availableFonts={state.availableFonts}
            fontSearch={state.fontSearch}
            setFontSearch={state.setFontSearch}
            onFontUpload={() => {}}
            isUploadingFont={state.isUploadingFont}
            canUploadCustomFonts={true}
            onUpgradePrompt={() => state.openUpgrade({ kind: "custom_fonts" })}
            cutLongPauses={state.cutLongPauses}
            setCutLongPauses={state.setCutLongPauses}
            pauseThresholdMs={state.pauseThresholdMs}
            setPauseThresholdMs={state.setPauseThresholdMs}
            removeFillerWords={state.removeFillerWords}
            setRemoveFillerWords={state.setRemoveFillerWords}
            brollAvailable={state.brollAvailable}
            includeBroll={state.includeBroll}
            setIncludeBroll={state.setIncludeBroll}
            onResetSettings={state.resetSettings}
            disabled={state.isLoading}
          />

          {/* Error Alert Display */}
          {state.error && (
            <Alert className="border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/40 animate-fadeIn">
              <AlertCircle className="size-4 text-red-500" />
              <AlertDescription className="text-sm text-red-700 dark:text-red-300">
                {state.error}
              </AlertDescription>
            </Alert>
          )}
        </div>

        {/* Recent Creations Section */}
        <RecentGenerations recent={state.recent} />

        {/* Feature Tour & Upgrade Dialog */}
        <FeatureTourHost
          enabled={Boolean(state.session.user.id)}
          busy={hasSource || state.isLoading || state.upgradeReason !== null}
        />

        <UpgradeDialog
          open={state.upgradeReason !== null}
          onOpenChange={(open) => { if (!open) state.setUpgradeReason(null); }}
          reason={state.upgradeReason ?? state.lastUpgradeReason}
          billing={state.billingSummary}
          source="home"
        />
      </main>
    </AppShell>
  );
}
