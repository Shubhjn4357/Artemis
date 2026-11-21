"use client";

import React, { useState } from "react";
import { Activity, CheckCircle2, Radio, Shield, Sparkles } from "lucide-react";
import { Youtube } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { useSniperState } from "@/components/sniper/use-sniper-state";
import { StreamerGrid } from "@/components/sniper/streamer-grid";
import { ReadyClipsVault } from "@/components/sniper/ready-clips-vault";
import { StudioUploadDialog } from "@/components/sniper/studio-upload-dialog";
import { CreatorModeSelector, type CreatorWorkflowMode } from "./creator-mode-selector";
import { CollapsibleOptionsPanel } from "./collapsible-options-panel";
import { CreatorClipperPanel } from "./creator-clipper-panel";
import { CreatorBlueprintPanel } from "./creator-blueprint-panel";

interface Props {
  initialMode?: CreatorWorkflowMode;
}

export function UnifiedCreatorStudio({ initialMode = "sniper" }: Props) {
  const [mode, setMode] = useState<CreatorWorkflowMode>(initialMode);
  const state = useSniperState();

  React.useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  return (
    <div className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Studio Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border/40">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="size-8 rounded-lg bg-red-600/20 border border-red-500/30 flex items-center justify-center text-red-500">
              <Radio className="size-5 animate-pulse" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-foreground">
              Creator Studio
            </h1>
          </div>
          <p className="text-xs md:text-sm text-muted-foreground">
            Unified Autonomous Stream Sniper • AI URL Ingest • Gemini Blueprints • Zero-Quota Studio
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="text-xs py-1 px-2.5 border-emerald-500/40 text-emerald-400 bg-emerald-500/10">
            <CheckCircle2 className="size-3.5 mr-1" />
            {state.targets.length} Streamers Ready
          </Badge>
          <Badge variant="outline" className="text-xs py-1 px-2.5 border-indigo-500/40 text-indigo-400 bg-indigo-500/10">
            <Activity className="size-3.5 mr-1" />
            1080x1920 Reframer
          </Badge>
          <Badge variant="outline" className="text-xs py-1 px-2.5 border-red-500/40 text-red-400 bg-red-500/10">
            <Youtube className="size-3.5 mr-1" />
            @unoptimiseai
          </Badge>
        </div>
      </div>

      {/* 1. Compact Icon-Style Workflow Mode Selector */}
      <CreatorModeSelector
        mode={mode}
        onSelectMode={setMode}
        activeCount={state.targets.length}
      />

      {/* 2. Active Mode Workspace Panel */}
      {mode === "sniper" && (
        <StreamerGrid
          targets={state.targets}
          onTriggerSnipe={state.triggerSnipe}
          onTriggerLongEpisode={state.triggerLongEpisode}
          onSaveTargets={state.saveTargets}
          activeJobId={state.activeJobId}
          jobStatus={state.jobStatus}
        />
      )}

      {mode === "clipper" && <CreatorClipperPanel />}

      {mode === "blueprint" && <CreatorBlueprintPanel />}

      {/* 3. Compact Collapsible Layout & Styling Presets Drawer */}
      <CollapsibleOptionsPanel
        videoTopY={state.videoTopY}
        setVideoTopY={state.setVideoTopY}
        badgeColor={state.badgeColor}
        setBadgeColor={state.setBadgeColor}
        hookText={state.hookText}
        setHookText={state.setHookText}
        badgeText={state.badgeText}
        setBadgeText={state.setBadgeText}
        fitMode={state.fitMode}
        setFitMode={state.setFitMode}
        warmthBlend={state.warmthBlend}
        setWarmthBlend={state.setWarmthBlend}
      />

      {/* 4. Production Vault & Upload Staging */}
      <ReadyClipsVault
        clips={state.readyClips}
        onOpenUploadDialog={(clip) => {
          state.setSelectedClipForUpload(clip);
          state.setIsUploadDialogOpen(true);
        }}
        onRefresh={state.fetchReadyClips}
        isLoading={state.isLoadingClips}
      />

      {/* Zero-Quota YouTube Studio Upload Dialog */}
      <StudioUploadDialog
        open={state.isUploadDialogOpen}
        onOpenChange={state.setIsUploadDialogOpen}
        clip={state.selectedClipForUpload}
        onUpload={state.uploadToYouTubeStudio}
        isUploading={state.isUploadingStudio}
      />
    </div>
  );
}
