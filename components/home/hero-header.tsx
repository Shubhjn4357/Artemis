"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { WorkflowPicker } from "@/components/workflow-picker";
import { VideoDownloadStatus } from "@/components/app/video-download-status";
import { type Workflow } from "@/lib/workflows";
import { type UpgradeReason, getUpgradeState } from "@/components/billing/upgrade-prompt";
import { PlanStatusNudge } from "@/components/home/plan-status-nudge";

interface HeroHeaderProps {
  userName?: string | null;
  activeWorkflow: Workflow;
  workflowsEnabled: boolean;
  offeredWorkflows: ReadonlySet<Workflow>;
  onSelectWorkflow: (wf: Workflow) => void;
  controlsDisabled: boolean;
  upgradeState: ReturnType<typeof getUpgradeState> | null;
  onUpgradePrompt: (reason: UpgradeReason) => void;
  subtitle: string;
}

/**
 * Modern Clean Hero Header with greeting, dynamic workflow subtitle,
 * and icon workflow switcher.
 */
export function HeroHeader({
  userName,
  activeWorkflow,
  workflowsEnabled,
  offeredWorkflows,
  onSelectWorkflow,
  controlsDisabled,
  upgradeState,
  onUpgradePrompt,
  subtitle,
}: HeroHeaderProps) {
  const firstName = userName ? userName.split(" ")[0] : "Creator";

  return (
    <div className="mx-auto max-w-3xl text-center space-y-4">
      {/* Brand badge */}
      <div className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/5 px-3.5 py-1 text-xs font-semibold text-brand backdrop-blur-sm shadow-xs">
        <Sparkles className="size-3.5" />
        <span>Artemis AI Viral Video Engine</span>
      </div>

      {/* Main Title */}
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl text-foreground">
        Welcome back, <span className="text-gradient bg-clip-text text-transparent bg-gradient-to-r from-brand to-amber-500">{firstName}</span>
      </h1>

      <p className="mx-auto max-w-xl text-sm sm:text-base text-muted-foreground leading-relaxed">
        {subtitle}
      </p>

      {upgradeState && (
        <PlanStatusNudge state={upgradeState} onUpgrade={onUpgradePrompt} />
      )}

      <VideoDownloadStatus />

      {/* Workflows Pill Switcher */}
      {workflowsEnabled && (
        <div className="pt-2">
          <WorkflowPicker
            value={activeWorkflow}
            onChange={onSelectWorkflow}
            disabled={controlsDisabled}
            available={offeredWorkflows}
            labelId="workflow-selection-picker"
          />
        </div>
      )}
    </div>
  );
}
