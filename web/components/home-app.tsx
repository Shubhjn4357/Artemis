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
import { LivePreviewCard } from "@/components/app/studio-primitives";
import {
  CollapsiblePanel,
  InteractiveReply,
  StudioPageHeader,
} from "@/components/studio/studio-surface";
import "@/styles/create.css";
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

  const previewAspect = state.outputFormat === "original" ? "16:9" : "9:16";

  const uploadedPreviewUrl = React.useMemo(
    () => (state.file ? URL.createObjectURL(state.file) : null),
    [state.file]
  );

  React.useEffect(() => {
    return () => {
      if (uploadedPreviewUrl) URL.revokeObjectURL(uploadedPreviewUrl);
    };
  }, [uploadedPreviewUrl]);

  return (
    <AppShell>
      <main className="page-create flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 space-y-6">
          <StudioPageHeader
            title="Create Clips"
            subtitle="Paste a link or drop a video to generate ready-to-post shorts."
            icon={<Sparkles className="size-5" />}
            actions={
              <div className="flex items-center gap-2">
                <Link href="/sniper">
                  <Badge
                    variant="secondary"
                    className="cursor-pointer border-0 bg-muted/50 px-3 py-1 text-xs font-medium hover:bg-muted"
                  >
                    <Radio className="mr-1.5 size-3 text-red-500" />
                    Live Sniper ({sniper.targets.length})
                  </Badge>
                </Link>
                <Link href="/voice">
                  <Badge
                    variant="secondary"
                    className="cursor-pointer border-0 bg-muted/50 px-3 py-1 text-xs font-medium hover:bg-muted"
                  >
                    <Sparkles className="mr-1.5 size-3 text-brand" />
                    Voice Studio
                  </Badge>
                </Link>
              </div>
            }
          />

          <InteractiveReply
            running={state.isLoading}
            progress={state.isLoading ? 60 : 0}
            loadingLabel={state.statusMessage || "Preparing video pipeline..."}
            reply={state.error ? { tone: "error", message: state.error } : null}
            onDismiss={() => state.setError(null)}
          />
        {state.billingSummary?.cancel_at && state.billingSummary.subscription_provider === "stripe" && (
          <SubscriptionCancelBanner
            cancelAt={state.billingSummary.cancel_at}
            onRestarted={() => state.updateBillingSummary({ cancel_at: null })}
            className="mb-4"
          />
        )}
        {upgradeState?.needsPayment && <PaymentFailedBanner className="mb-4" />}
        {upgradeState && <PlanStatusNudge state={upgradeState} onUpgrade={state.openUpgrade} />}
        <VideoDownloadStatus />

        {state.workflowsEnabled && (
          <div className="mb-5">
            <WorkflowPicker
              value={state.activeWorkflow}
              onChange={state.setWorkflow}
              disabled={state.isLoading}
              available={state.offeredWorkflows}
              labelId="workflow-picker"
            />
          </div>
        )}

        {/* Responsive Split Stage: Composer on left, Live Output Preview on right */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_270px] lg:items-start">
          <CardComposer
            state={state}
            sections={sections}
            settingsSummary={settingsSummary}
            youtubeThumbnailUrl={youtubeThumbnailUrl}
            urlSource={urlSource}
            canSubmit={canSubmit}
          />

          <div className="mx-auto w-full max-w-[270px] lg:sticky lg:top-6">
            <LivePreviewCard
              aspect={previewAspect}
              label={`${state.outputFormat || "9:16"} · ${state.clipLength}`}
              badge={
                <span className="rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-medium text-emerald-300 backdrop-blur-sm">
                  {state.addSubtitles ? state.captionTemplate : "No captions"}
                </span>
              }
              media={
                uploadedPreviewUrl ? (
                  <video
                    src={uploadedPreviewUrl}
                    muted
                    loop
                    autoPlay
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : youtubeThumbnailUrl ? (
                  <img
                    src={youtubeThumbnailUrl}
                    alt="Source preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-zinc-900 to-zinc-950 p-4 text-center">
                    <Activity className="mb-2 size-6 text-zinc-500" />
                    <p className="text-xs font-medium text-zinc-300">Live Frame Preview</p>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Paste a link or upload a video to preview
                    </p>
                  </div>
                )
              }
              footer={
                state.addSubtitles ? (
                  <div className="text-center">
                    <p
                      className="truncate font-bold tracking-tight"
                      style={{
                        fontFamily: state.fontFamily || "inherit",
                        color: state.fontColor || "#ffffff",
                        fontSize: `${Math.min(Math.max((state.fontSize ?? 24) * 0.45, 12), 18)}px`,
                      }}
                    >
                      THIS IS YOUR LIVE CAPTION
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {state.reelCount} clips · {state.fontFamily}
                    </p>
                  </div>
                ) : (
                  <p className="text-center text-[11px] text-muted-foreground">
                    {state.reelCount} clips · Clean video (no captions)
                  </p>
                )
              }
            />
          </div>
        </div>

        <CollapsiblePanel
          title="Ready Clips Vault"
          subtitle="Completed clips ready for quick download or upload"
          badge={sniper.readyClips.length > 0 ? `${sniper.readyClips.length}` : undefined}
          icon={<Activity className="size-4" />}
          defaultOpen={sniper.readyClips.length > 0}
        >
          <ReadyClipsVault
            clips={sniper.readyClips}
            onOpenUploadDialog={(clip) => {
              sniper.setSelectedClipForUpload(clip);
              sniper.setIsUploadDialogOpen(true);
            }}
            onRefresh={sniper.fetchReadyClips}
            isLoading={sniper.isLoadingClips}
          />
        </CollapsiblePanel>

        <CollapsiblePanel
          title="Recent Generations"
          subtitle="Previously created projects and clip batches"
          badge={(state.recent?.length ?? 0) > 0 ? `${state.recent?.length ?? 0}` : undefined}
          icon={<Sparkles className="size-4" />}
          defaultOpen={(state.recent?.length ?? 0) > 0}
        >
          <RecentGenerations recent={state.recent} onDeleted={state.handleDeleteRecent} />
        </CollapsiblePanel>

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
        </div>
      </main>
    </AppShell>
  );
}
