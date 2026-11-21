"use client";

import React from "react";
import { Radio, Sparkles, CheckCircle2, Shield, Activity } from "lucide-react";
import { Youtube } from "@/components/icons";
import { AppShell } from "@/components/app/app-shell";
import { Badge } from "@/components/ui/badge";
import { useSniperState } from "@/components/sniper/use-sniper-state";
import { StreamerGrid } from "@/components/sniper/streamer-grid";
import { LayoutGeometryCustomizer } from "@/components/sniper/layout-geometry-customizer";
import { AudioPipelineControls } from "@/components/sniper/audio-pipeline-controls";
import { ReadyClipsVault } from "@/components/sniper/ready-clips-vault";
import { StudioUploadDialog } from "@/components/sniper/studio-upload-dialog";

export default function SniperPage() {
  const state = useSniperState();

  return (
    <AppShell>
      <div className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {/* Header Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border/40">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="size-8 rounded-lg bg-red-600/20 border border-red-500/30 flex items-center justify-center text-red-500">
                <Radio className="size-5 animate-pulse" />
              </div>
              <h1 className="text-2xl font-black tracking-tight text-foreground">
                Live Stream Sniper & Viral Studio
              </h1>
            </div>
            <p className="text-xs md:text-sm text-muted-foreground">
              Autonomous Dual-HLS Video & Audio Muxing • 1080x1000 Reference Layout • Zero-Quota Studio Uploads
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="text-xs py-1 px-2.5 border-emerald-500/40 text-emerald-400 bg-emerald-500/10">
              <CheckCircle2 className="size-3.5 mr-1" />
              7 Streamers Monitored
            </Badge>
            <Badge variant="outline" className="text-xs py-1 px-2.5 border-indigo-500/40 text-indigo-400 bg-indigo-500/10">
              <Activity className="size-3.5 mr-1" />
              Dual-HLS 192k AAC
            </Badge>
            <Badge variant="outline" className="text-xs py-1 px-2.5 border-red-500/40 text-red-400 bg-red-500/10">
              <Youtube className="size-3.5 mr-1" />
              @unoptimiseai
            </Badge>
          </div>
        </div>

        {/* Section 1: Multi-Streamer Grid */}
        <StreamerGrid
          targets={state.targets}
          onTriggerSnipe={state.triggerSnipe}
          onTriggerLongEpisode={state.triggerLongEpisode}
          onSaveTargets={state.saveTargets}
          activeJobId={state.activeJobId}
          jobStatus={state.jobStatus}
        />

        {/* Section 2: Layout & Geometry Customizer with Interactive Drag Handle */}
        <LayoutGeometryCustomizer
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
          facecamCorner={state.facecamCorner}
          setFacecamCorner={state.setFacecamCorner}
        />

        {/* Section 3: Dual-HLS Audio & Warmth Mastering Controls */}
        <AudioPipelineControls
          warmthBlend={state.warmthBlend}
          setWarmthBlend={state.setWarmthBlend}
        />

        {/* Section 4: Production Vault & Upload Staging */}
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
    </AppShell>
  );
}
