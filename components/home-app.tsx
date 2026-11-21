"use client";

import React from "react";
import Link from "next/link";
import { Activity, Radio, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app/app-shell";
import { Badge } from "@/components/ui/badge";
import { PaymentFailedBanner } from "@/components/payment-failed-banner";
import { SubscriptionCancelBanner } from "@/components/subscription-cancel-banner";
import { UpgradeDialog, getUpgradeState } from "@/components/billing/upgrade-prompt";
import { FeatureTourHost } from "@/components/feature-tour";
import { WorkflowPicker } from "@/components/workflow-picker";
import { VideoDownloadStatus } from "@/components/app/video-download-status";
import { Youtube } from "@/components/icons";
import { ReadyClipsVault } from "@/components/sniper/ready-clips-vault";
import { StudioUploadDialog } from "@/components/sniper/studio-upload-dialog";
import { useSniperState } from "@/components/sniper/use-sniper-state";
import { getYouTubeThumbnailUrl, validateVideoSourceUrl } from "@/lib/video-upload";
import { useHomeState } from "./home/use-home-state";
import { buildComposerSections } from "./home/composer-settings-sections";
import { RecentGenerations } from "./home/recent-generations";
import { PlanStatusNudge } from "./home/plan-status-nudge";
import { CardComposer } from "./home/card-composer";

/**
 * Artemis Classic Card Composer with Collapsible Framing Presets,
 * Live Stream Sniper Quick Monitor, and Zero-Quota YouTube Studio Vault.
 */
export default function HomeApp() {
  const state = useHomeState();
  const sniper = useSniperState();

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
      <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-8 sm:px-8 md:pt-12 space-y-8">
        {state.billingSummary?.cancel_at && state.billingSummary.subscription_provider === "stripe" && (
          <SubscriptionCancelBanner
            cancelAt={state.billingSummary.cancel_at}
            onRestarted={() => state.updateBillingSummary({ cancel_at: null })}
            className="mb-6"
          />
        )}
        {upgradeState?.needsPayment && <PaymentFailedBanner className="mb-6" />}

        {/* Hero Section with Quick Status Badges */}
        <div className="mx-auto max-w-3xl text-center space-y-3.5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link href="/sniper">
              <Badge
                variant="outline"
                className="cursor-pointer border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs py-0.5 px-2.5 transition-colors"
              >
                <Radio className="size-3 mr-1 animate-pulse" />
                Stream Sniper ({sniper.targets.length} targets)
              </Badge>
            </Link>
            <Badge variant="outline" className="border-indigo-500/30 bg-indigo-500/10 text-indigo-400 text-xs py-0.5 px-2.5">
              <Activity className="size-3 mr-1" />
              1080x1920 Reframer
            </Badge>
            <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs py-0.5 px-2.5">
              <Youtube className="size-3 mr-1" />
              @unoptimiseai
            </Badge>
          </div>

          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
            Welcome back,{" "}
            <span className="text-gradient bg-clip-text text-transparent bg-gradient-to-r from-brand to-amber-500">
              {state.session?.user?.name?.split(" ")[0] || "Creator"}
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">{state.t(`subtitleByWorkflow.${state.activeWorkflow}`)}</p>
          {upgradeState && <PlanStatusNudge state={upgradeState} onUpgrade={state.openUpgrade} />}
          <VideoDownloadStatus />
          {state.workflowsEnabled && (
            <div className="pt-1">
              <WorkflowPicker
                value={state.activeWorkflow}
                onChange={state.setWorkflow}
                disabled={state.isLoading}
                available={state.offeredWorkflows}
                labelId="workflow-picker"
              />
            </div>
          )}
        </div>

        {/* Classic Card Composer with Collapsible Options Panel */}
        <CardComposer
          state={state}
          sections={sections}
          settingsSummary={settingsSummary}
          youtubeThumbnailUrl={youtubeThumbnailUrl}
          urlSource={urlSource}
          canSubmit={canSubmit}
        />

        {/* Integrated Production Vault & Zero-Quota YouTube Studio Upload */}
        <div className="mx-auto max-w-4xl pt-2">
          <ReadyClipsVault
            clips={sniper.readyClips}
            onOpenUploadDialog={(clip) => {
              sniper.setSelectedClipForUpload(clip);
              sniper.setIsUploadDialogOpen(true);
            }}
            onRefresh={sniper.fetchReadyClips}
            isLoading={sniper.isLoadingClips}
          />
        </div>

        {/* Recent Generations */}
        <div className="mx-auto max-w-4xl">
          <RecentGenerations recent={state.recent} onDeleted={state.handleDeleteRecent} />
        </div>

        {/* Studio Upload Assistant Dialog */}
        <StudioUploadDialog
          open={sniper.isUploadDialogOpen}
          onOpenChange={sniper.setIsUploadDialogOpen}
          clip={sniper.selectedClipForUpload}
          onUpload={sniper.uploadToYouTubeStudio}
          isUploading={sniper.isUploadingStudio}
        />

        <FeatureTourHost enabled={Boolean(state.session?.user?.id)} busy={hasSource || state.isLoading} />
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
