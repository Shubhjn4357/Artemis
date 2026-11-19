"use client";

import React, { useState } from "react";
import {
  SlidersHorizontal, Clapperboard, Timer, Crop, Captions, Wand2, Check, RotateCcw,
} from "lucide-react";
import { CollapsiblePanel } from "./collapsible-panel";
import { CaptionSettingsTab, type CaptionTemplate } from "./caption-settings-tab";
import { Switch } from "@/components/ui/switch";
import { CLIP_LENGTHS, type ClipLength } from "@/lib/clip-duration";
import { OUTPUT_FORMATS, type OutputFormat } from "@/lib/create-settings";
import { type FontOption } from "@/components/font-select-option";
import { cn } from "@/lib/utils";

interface StudioControlsPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  reelCount: number;
  setReelCount: (count: number) => void;
  selectedLength: ClipLength;
  onSelectLength: (length: ClipLength) => void;
  outputFormat: OutputFormat;
  setOutputFormat: (format: OutputFormat) => void;
  addSubtitles: boolean;
  setAddSubtitles: (val: boolean) => void;
  captionTemplate: string;
  setCaptionTemplate: (val: string) => void;
  availableTemplates: CaptionTemplate[];
  fontFamily: string | null;
  setFontFamily: (val: string | null) => void;
  fontSize: number | null;
  setFontSize: (val: number | null) => void;
  fontColor: string | null;
  setFontColor: (val: string | null) => void;
  availableFonts: FontOption[];
  fontSearch: string;
  setFontSearch: (val: string) => void;
  onFontUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isUploadingFont: boolean;
  canUploadCustomFonts: boolean;
  onUpgradePrompt: () => void;
  cutLongPauses: boolean;
  setCutLongPauses: (val: boolean) => void;
  pauseThresholdMs: string;
  setPauseThresholdMs: (val: string) => void;
  removeFillerWords: boolean;
  setRemoveFillerWords: (val: boolean) => void;
  brollAvailable: boolean;
  includeBroll: boolean;
  setIncludeBroll: (val: boolean) => void;
  onResetSettings: () => void;
  disabled?: boolean;
}

type TabKey = "reels" | "duration" | "framing" | "captions" | "cleanup";

function formatLabel(fmt: OutputFormat): string {
  switch (fmt) {
    case "vertical": return "9:16 Vertical";
    case "vertical_fit": return "Vertical Fit";
    case "vertical_pan": return "Dynamic Pan";
    case "vertical_split": return "Split Screen";
    case "original": return "Original Ratio";
    default: return fmt;
  }
}

/**
 * Collapsible Studio Controls Panel with icon navigation tabs for:
 * Reels Count, Duration, Framing, Animated Subtitles, and AI Audio Cleanup.
 */
export function StudioControlsPanel(props: StudioControlsPanelProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("reels");

  const tabs = [
    { key: "reels" as const, label: `${props.reelCount} Reels`, icon: <Clapperboard className="size-3.5" /> },
    { key: "duration" as const, label: props.selectedLength === "auto" ? "Auto Length" : props.selectedLength, icon: <Timer className="size-3.5" /> },
    { key: "framing" as const, label: formatLabel(props.outputFormat), icon: <Crop className="size-3.5" /> },
    { key: "captions" as const, label: props.addSubtitles ? "Captions ON" : "No Captions", icon: <Captions className="size-3.5" /> },
    { key: "cleanup" as const, label: "AI Cleanup", icon: <Wand2 className="size-3.5" /> },
  ];

  return (
    <CollapsiblePanel
      id="studio-controls-section"
      icon={<SlidersHorizontal className="size-4 text-brand" />}
      title="Studio Settings & Video Controls"
      subtitle={`${props.reelCount} Reels · ${props.selectedLength} · ${formatLabel(props.outputFormat)} · Subtitles: ${props.addSubtitles ? "ON" : "OFF"}`}
      summaryBadge={
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="rounded-md bg-muted px-2 py-0.5 font-medium">{props.reelCount} Reels</span>
          <span className="rounded-md bg-muted px-2 py-0.5 font-medium">{formatLabel(props.outputFormat)}</span>
        </div>
      }
      isOpen={props.isOpen}
      onToggle={props.onToggle}
      disabled={props.disabled}
    >
      <div className="space-y-4">
        {/* Sub-navigation tabs with icons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {tabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all select-none",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                      : "bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={props.onResetSettings}
            disabled={props.disabled}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors ml-auto"
            title="Reset settings to defaults"
          >
            <RotateCcw className="size-3" />
            Reset
          </button>
        </div>

        {/* Tab 1: Viral Reels Count */}
        {activeTab === "reels" && (
          <div className="space-y-2.5 animate-fadeIn">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Viral Shorts & Reels Count
            </p>
            <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Reels Count">
              {[1, 3, 10, 20, 50].map((count) => {
                const active = props.reelCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => props.setReelCount(count)}
                    disabled={props.disabled}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-xl border py-3 transition-all",
                      active
                        ? "border-brand bg-brand/10 text-brand ring-1 ring-brand/50 shadow-sm"
                        : "border-border/60 hover:border-border hover:bg-muted/40 text-muted-foreground"
                    )}
                  >
                    <span className="text-lg font-bold text-foreground">{count}</span>
                    <span className="text-[11px] font-medium">{count === 50 ? "Max Batch" : "Reels"}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              Select how many top-ranking viral clips to produce from this source.
            </p>
          </div>
        )}

        {/* Tab 2: Duration */}
        {activeTab === "duration" && (
          <div className="space-y-2.5 animate-fadeIn">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Clip Target Duration
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Clip Duration">
              {CLIP_LENGTHS.map((len) => {
                const active = props.selectedLength === len;
                return (
                  <button
                    key={len}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => props.onSelectLength(len)}
                    disabled={props.disabled}
                    className={cn(
                      "flex items-center justify-between rounded-xl border p-2.5 text-xs font-medium transition-all",
                      active
                        ? "border-brand bg-brand/10 text-foreground ring-1 ring-brand/50"
                        : "border-border/60 hover:bg-muted/40 text-muted-foreground"
                    )}
                  >
                    <span className="capitalize">{len}</span>
                    {active && <Check className="size-3.5 text-brand" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Framing / Aspect Ratio */}
        {activeTab === "framing" && (
          <div className="space-y-2.5 animate-fadeIn">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Framing & Aspect Ratio
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Aspect Ratio">
              {OUTPUT_FORMATS.map((fmt) => {
                const active = props.outputFormat === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => props.setOutputFormat(fmt)}
                    disabled={props.disabled}
                    className={cn(
                      "flex flex-col items-center rounded-xl border p-3 text-center transition-all",
                      active
                        ? "border-brand bg-brand/10 ring-1 ring-brand/50 shadow-sm"
                        : "border-border/60 hover:bg-muted/40"
                    )}
                  >
                    <div className={cn(
                      "flex items-center justify-center rounded border border-current mb-2",
                      fmt.startsWith("vertical") ? "w-4 h-6" : "w-6 h-4"
                    )} />
                    <span className="text-xs font-semibold text-foreground">{formatLabel(fmt)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 4: Subtitles */}
        {activeTab === "captions" && (
          <div className="animate-fadeIn">
            <CaptionSettingsTab
              addSubtitles={props.addSubtitles}
              setAddSubtitles={props.setAddSubtitles}
              captionTemplate={props.captionTemplate}
              setCaptionTemplate={props.setCaptionTemplate}
              availableTemplates={props.availableTemplates}
              fontFamily={props.fontFamily}
              setFontFamily={props.setFontFamily}
              fontSize={props.fontSize}
              setFontSize={props.setFontSize}
              fontColor={props.fontColor}
              setFontColor={props.setFontColor}
              availableFonts={props.availableFonts}
              fontSearch={props.fontSearch}
              setFontSearch={props.setFontSearch}
              onFontUpload={props.onFontUpload}
              isUploadingFont={props.isUploadingFont}
              canUploadCustomFonts={props.canUploadCustomFonts}
              onUpgradePrompt={props.onUpgradePrompt}
              disabled={props.disabled}
            />
          </div>
        )}

        {/* Tab 5: AI Cleanup & B-Roll */}
        {activeTab === "cleanup" && (
          <div className="space-y-3 animate-fadeIn">
            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/20 p-3">
              <div>
                <label htmlFor="cut-pauses-switch" className="text-sm font-semibold cursor-pointer">
                  Cut Dead Air & Awkward Pauses
                </label>
                <p className="text-xs text-muted-foreground">Trim silent gaps longer than threshold to boost viewer retention</p>
              </div>
              <Switch id="cut-pauses-switch" checked={props.cutLongPauses} onCheckedChange={props.setCutLongPauses} disabled={props.disabled} />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/20 p-3">
              <div>
                <label htmlFor="remove-fillers-switch" className="text-sm font-semibold cursor-pointer">
                  Remove Filler Words (um, uh, you know)
                </label>
                <p className="text-xs text-muted-foreground">Automatically clean disfluencies from spoken audio track</p>
              </div>
              <Switch id="remove-fillers-switch" checked={props.removeFillerWords} onCheckedChange={props.setRemoveFillerWords} disabled={props.disabled} />
            </div>

            {props.brollAvailable && (
              <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/20 p-3">
                <div>
                  <label htmlFor="broll-switch" className="text-sm font-semibold cursor-pointer">
                    Smart B-Roll & Visual Assets
                  </label>
                  <p className="text-xs text-muted-foreground">Insert contextually relevant stock footage cutaways</p>
                </div>
                <Switch id="broll-switch" checked={props.includeBroll} onCheckedChange={props.setIncludeBroll} disabled={props.disabled} />
              </div>
            )}
          </div>
        )}
      </div>
    </CollapsiblePanel>
  );
}
