"use client";

import React, { useRef } from "react";
import { Timer, Clapperboard, Captions, CaptionsOff, Crop, Wand2, Check, Upload, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CaptionSizeControl } from "@/components/caption-size-control";
import { FontSelectOption, type FontOption } from "@/components/font-select-option";
import { CaptionPreview } from "./caption-preview";
import { FramingGlyph } from "./framing-glyph";
import { CLIP_LENGTHS, type ClipLength } from "@/lib/clip-duration";
import { OUTPUT_FORMATS, type OutputFormat } from "@/lib/create-settings";
import { FONT_SEARCH_THRESHOLD } from "@/lib/video-upload";
import { FONT_TEMPLATE_DEFAULT_VALUE } from "@/lib/font-options";
import { cn } from "@/lib/utils";

const COLOR_SWATCHES = ["#FFFFFF", "#000000", "#FFD700", "#FF6B6B", "#4ECDC4", "#45B7D1"];

export interface CaptionTemplateItem {
  id: string;
  name: string;
  description: string;
  font_family?: string;
  font_size?: number;
  font_color?: string;
}

export interface ComposerSectionsParams {
  t: ReturnType<typeof useTranslations<"home">>;
  controlsDisabled: boolean;
  selectedLength: ClipLength;
  onSelectLength: (len: ClipLength) => void;
  reelCount: number;
  setReelCount: (cnt: number) => void;
  addSubtitles: boolean;
  setAddSubtitles: (val: boolean) => void;
  captionTemplate: string;
  setCaptionTemplate: (val: string) => void;
  availableTemplates: CaptionTemplateItem[];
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
  youtubeThumbnailUrl: string | null;
  outputFormat: OutputFormat;
  setOutputFormat: (val: OutputFormat) => void;
  cutLongPauses: boolean;
  setCutLongPauses: (val: boolean) => void;
  pauseThresholdMs: string;
  setPauseThresholdMs: (val: string) => void;
  removeFillerWords: boolean;
  setRemoveFillerWords: (val: boolean) => void;
  filteredWords: string;
  setFilteredWords: (val: string) => void;
  includeBroll: boolean;
  setIncludeBroll: (val: boolean) => void;
  brollAvailable: boolean;
  hookMode?: boolean;
  setHookMode?: (val: boolean) => void;
}

/**
 * Builds the comprehensive modular sections for ComposerSettings
 * with interactive live previews for captions, typography, and framing.
 */
export function buildComposerSections(p: ComposerSectionsParams) {
  const { t } = p;
  const filteredFonts = p.availableFonts.filter((f) => {
    const kw = p.fontSearch.toLowerCase().trim();
    return !kw || f.display_name.toLowerCase().includes(kw) || f.name.toLowerCase().includes(kw);
  });

  const selectedTemplate = p.availableTemplates.find((tmpl) => tmpl.id === p.captionTemplate);
  const previewFontFamily = p.fontFamily ?? selectedTemplate?.font_family ?? "TikTokSans-Regular";
  const previewFontSize = p.fontSize ?? selectedTemplate?.font_size ?? 24;
  const previewFontColor = p.fontColor ?? selectedTemplate?.font_color ?? "#FFFFFF";
  const customized = p.fontFamily !== null || p.fontSize !== null || p.fontColor !== null;
  const captionSummary = p.addSubtitles ? selectedTemplate?.name || t("defaultTemplate") : t("noCaptions");

  return [
    {
      id: "length",
      label: t("clipLength.picker"),
      icon: <Timer className="size-4" />,
      value: t(`clipLength.${p.selectedLength}`),
      content: (
        <div className="space-y-3">
          <p className="text-sm font-semibold">{t("clipLength.title")}</p>
          <div role="radiogroup" aria-label={t("clipLength.title")} className="grid gap-1">
            {CLIP_LENGTHS.map((len) => (
              <button
                key={len}
                type="button"
                role="radio"
                aria-checked={p.selectedLength === len}
                disabled={p.controlsDisabled}
                onClick={() => p.onSelectLength(len)}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors hover:bg-muted disabled:opacity-50",
                  p.selectedLength === len && "bg-muted font-medium"
                )}
              >
                <span>{t(`clipLength.${len}`)}</span>
                {p.selectedLength === len && <Check className="size-4 text-brand" />}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{t("clipLength.hint")}</p>
        </div>
      ),
    },
    {
      id: "reels",
      label: "Reels Count",
      icon: <Clapperboard className="size-4" />,
      value: `${p.reelCount} Reels`,
      content: (
        <div className="space-y-3">
          <p className="text-sm font-semibold">Viral Shorts Count</p>
          <div role="radiogroup" aria-label="Reel Count" className="grid grid-cols-5 gap-1.5">
            {[1, 3, 10, 20, 50].map((cnt) => (
              <button
                key={cnt}
                type="button"
                role="radio"
                aria-checked={p.reelCount === cnt}
                onClick={() => p.setReelCount(cnt)}
                className={cn(
                  "flex flex-col items-center justify-center rounded-xl border py-2.5 text-xs font-semibold transition-all",
                  p.reelCount === cnt ? "border-brand bg-brand/10 text-brand ring-1 ring-brand/40 shadow-xs" : "border-border/60 text-muted-foreground hover:bg-muted"
                )}
              >
                <span className="text-base font-bold">{cnt}</span>
                <span className="text-[10px]">{cnt === 50 ? "Max" : "Reels"}</span>
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Select how many viral 9:16 vertical shorts Artemis extracts from this video.</p>
        </div>
      ),
    },
    {
      id: "captions",
      label: t("captions"),
      icon: p.addSubtitles ? <Captions className="size-4" /> : <CaptionsOff className="size-4" />,
      value: captionSummary,
      flush: true,
      content: (
        <div className="grid gap-0 sm:h-full sm:grid-cols-[minmax(0,1fr)_180px]">
          <div className="min-w-0 space-y-4 overflow-y-auto p-4">
            <div className="flex items-center justify-between border-b pb-3">
              <label htmlFor="add-captions-switch" className="text-sm font-semibold cursor-pointer">{t("captions")}</label>
              <Switch id="add-captions-switch" checked={p.addSubtitles} onCheckedChange={p.setAddSubtitles} disabled={p.controlsDisabled} />
            </div>

            <div className={cn("space-y-2.5", !p.addSubtitles && "pointer-events-none opacity-40")}>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("captionStyle")}</p>
              <div className="flex flex-col gap-1.5" role="radiogroup">
                {(p.availableTemplates.length ? p.availableTemplates : [{ id: "default", name: "Default", description: "Clean bold animated style" }]).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    role="radio"
                    aria-checked={p.captionTemplate === tpl.id}
                    onClick={() => p.setCaptionTemplate(tpl.id)}
                    className={cn(
                      "flex items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors border",
                      p.captionTemplate === tpl.id ? "border-brand bg-brand/10 font-medium" : "border-transparent hover:bg-muted/40"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="size-3 rounded-full border shrink-0" style={{ backgroundColor: tpl.font_color || "#FFF" }} />
                      <div className="min-w-0">
                        <span className="block text-xs font-semibold text-foreground truncate">{tpl.name}</span>
                        <span className="block text-[11px] text-muted-foreground truncate">{tpl.description}</span>
                      </div>
                    </div>
                    {p.captionTemplate === tpl.id && <Check className="size-3.5 text-brand shrink-0" />}
                  </button>
                ))}
              </div>
            </div>

            <div className={cn("space-y-3 border-t pt-3", !p.addSubtitles && "pointer-events-none opacity-40")}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("customize")}</p>
                {customized && (
                  <button type="button" onClick={() => { p.setFontFamily(null); p.setFontSize(null); p.setFontColor(null); }} className="text-xs text-muted-foreground underline">
                    {t("resetTemplate")}
                  </button>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span>{t("font")}</span>
                  <Button type="button" variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={() => p.canUploadCustomFonts ? null : p.onUpgradePrompt()}>
                    <Upload className="size-3 mr-1" />{p.isUploadingFont ? t("status.uploadingFont") : t("uploadFont")}
                  </Button>
                </div>
                <Select value={p.fontFamily ?? FONT_TEMPLATE_DEFAULT_VALUE} onValueChange={(val) => p.setFontFamily(val === FONT_TEMPLATE_DEFAULT_VALUE ? null : val)}>
                  <SelectTrigger className="h-9 w-full text-xs"><SelectValue placeholder={t("templateDefault")} /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={FONT_TEMPLATE_DEFAULT_VALUE}>{t("templateDefault")}</SelectItem>
                    {filteredFonts.map((font) => <FontSelectOption key={font.name} font={font} />)}
                  </SelectContent>
                </Select>
              </div>
              <CaptionSizeControl value={p.fontSize} onChange={p.setFontSize} disabled={p.controlsDisabled || !p.addSubtitles} />
              <div className="space-y-1.5">
                <span className="text-xs font-medium">{t("color")}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={() => p.setFontColor(null)} className={cn("h-7 rounded-full border px-2.5 text-xs", p.fontColor === null ? "border-foreground bg-foreground text-background" : "hover:bg-muted")}>
                    {t("template")}
                  </button>
                  {COLOR_SWATCHES.map((color) => (
                    <button key={color} type="button" onClick={() => p.setFontColor(color)} style={{ backgroundColor: color }} className={cn("size-6 rounded-full border-2 transition-transform hover:scale-110", p.fontColor === color ? "border-foreground ring-2 ring-brand/40" : "border-border/60")} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Live Preview Panel */}
          <div className="hidden border-l bg-muted/30 p-3 sm:block">
            <CaptionPreview thumbnail={p.youtubeThumbnailUrl} fontFamily={previewFontFamily} fontSize={previewFontSize} color={previewFontColor} />
            <p className="mt-2 text-center text-[10px] text-muted-foreground font-medium">{t("livePreview")}</p>
          </div>
        </div>
      ),
    },
    {
      id: "framing",
      label: t("framing"),
      icon: <Crop className="size-4" />,
      value: t(`framingOptions.${p.outputFormat}.label`),
      content: (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("framing")}</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {OUTPUT_FORMATS.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={p.outputFormat === id}
                onClick={() => p.setOutputFormat(id)}
                className={cn("rounded-xl border p-3 text-left transition-all", p.outputFormat === id ? "border-foreground ring-1 ring-foreground bg-accent/40" : "hover:bg-accent/20")}
              >
                <FramingGlyph kind={id} />
                <span className="mt-2 block text-xs font-semibold">{t(`framingOptions.${id}.label`)}</span>
                <span className="block text-[11px] text-muted-foreground">{t(`framingOptions.${id}.hint`)}</span>
              </button>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: "cleanup",
      label: t("cleanup"),
      icon: <Wand2 className="size-4" />,
      content: (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label htmlFor="cut-pauses-switch" className="text-sm font-semibold cursor-pointer">{t("shortenPauses")}</label>
              <p className="text-xs text-muted-foreground">{t("shortenPausesHint")}</p>
            </div>
            <Switch id="cut-pauses-switch" checked={p.cutLongPauses} onCheckedChange={p.setCutLongPauses} />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <label htmlFor="filler-words-switch" className="text-sm font-semibold cursor-pointer">{t("removeFillers")}</label>
              <p className="text-xs text-muted-foreground">{t("removeFillersHint")}</p>
            </div>
            <Switch id="filler-words-switch" checked={p.removeFillerWords} onCheckedChange={p.setRemoveFillerWords} />
          </div>
        </div>
      ),
    },
    ...(typeof p.hookMode === "boolean" && p.setHookMode ? [{
      id: "hook",
      label: "Viral Hook Mode",
      icon: <Zap className="size-4 text-amber-500" />,
      value: p.hookMode ? t("composerSettings.on") : t("composerSettings.off"),
      content: (
        <div className="flex items-center justify-between">
          <div>
            <label htmlFor="hook-mode-switch" className="text-sm font-semibold cursor-pointer">Viral Hook Intro</label>
            <p className="text-xs text-muted-foreground">Restructures opening seconds with high-retention hook and B-roll tease</p>
          </div>
          <Switch id="hook-mode-switch" checked={p.hookMode} onCheckedChange={p.setHookMode} disabled={p.controlsDisabled} />
        </div>
      ),
    }] : []),
    ...(p.brollAvailable ? [{
      id: "broll",
      label: t("broll"),
      icon: <Clapperboard className="size-4" />,
      value: p.includeBroll ? t("composerSettings.on") : t("composerSettings.off"),
      content: (
        <div className="flex items-center justify-between">
          <div>
            <label htmlFor="include-broll-switch" className="text-sm font-semibold cursor-pointer">{t("broll")}</label>
            <p className="text-xs text-muted-foreground">{t("brollHint")}</p>
          </div>
          <Switch id="include-broll-switch" checked={p.includeBroll} onCheckedChange={p.setIncludeBroll} disabled={p.controlsDisabled} />
        </div>
      ),
    }] : []),
  ];
}
