"use client";

import React, { useRef } from "react";
import { Check, Upload, Captions, CaptionsOff } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CaptionSizeControl } from "@/components/caption-size-control";
import { FontSelectOption, type FontOption } from "@/components/font-select-option";
import { FONT_SEARCH_THRESHOLD } from "@/lib/video-upload";
import { FONT_TEMPLATE_DEFAULT_VALUE } from "@/lib/font-options";
import { cn } from "@/lib/utils";

export interface CaptionTemplate {
  id: string;
  name: string;
  description: string;
  animation: string;
  font_family?: string;
  font_size?: number;
  font_color?: string;
}

const COLOR_SWATCHES = ["#FFFFFF", "#000000", "#FFD700", "#FF6B6B", "#4ECDC4", "#45B7D1"];

interface CaptionSettingsTabProps {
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
  disabled?: boolean;
}

/**
 * Captions & Typography controls: preset templates, custom font,
 * text size, and color swatches.
 */
export function CaptionSettingsTab({
  addSubtitles,
  setAddSubtitles,
  captionTemplate,
  setCaptionTemplate,
  availableTemplates,
  fontFamily,
  setFontSize,
  fontColor,
  setFontColor,
  fontSize,
  setFontFamily,
  availableFonts,
  fontSearch,
  setFontSearch,
  onFontUpload,
  isUploadingFont,
  canUploadCustomFonts,
  onUpgradePrompt,
  disabled = false,
}: CaptionSettingsTabProps) {
  const fontUploadInputRef = useRef<HTMLInputElement | null>(null);

  const filteredFonts = availableFonts.filter((font) => {
    const keyword = fontSearch.toLowerCase().trim();
    return !keyword || font.display_name.toLowerCase().includes(keyword) || font.name.toLowerCase().includes(keyword);
  });

  const templatesList = availableTemplates.length
    ? availableTemplates
    : [{ id: "default", name: "Default Viral", description: "Clean bold animated subtitle style", animation: "" }];

  return (
    <div className="space-y-4">
      {/* Subtitles toggle */}
      <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/20 p-3">
        <div className="flex items-center gap-2.5">
          {addSubtitles ? (
            <Captions className="size-4 text-brand" />
          ) : (
            <CaptionsOff className="size-4 text-muted-foreground" />
          )}
          <div>
            <label htmlFor="caption-toggle-switch" className="text-sm font-semibold cursor-pointer">
              Generate Animated Subtitles
            </label>
            <p className="text-xs text-muted-foreground">Auto-transcribe and burn word-level animated captions</p>
          </div>
        </div>
        <Switch
          id="caption-toggle-switch"
          checked={addSubtitles}
          onCheckedChange={setAddSubtitles}
          disabled={disabled}
        />
      </div>

      {/* Preset templates */}
      <div className={cn("space-y-2.5 transition-opacity", !addSubtitles && "opacity-40 pointer-events-none")}>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Subtitle Style Presets
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {templatesList.map((tpl) => {
            const active = captionTemplate === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled || !addSubtitles}
                onClick={() => setCaptionTemplate(tpl.id)}
                className={cn(
                  "flex items-center justify-between rounded-xl border p-2.5 text-left transition-all",
                  active
                    ? "border-brand bg-brand/10 text-foreground ring-1 ring-brand/50 shadow-sm"
                    : "border-border/60 hover:border-border hover:bg-muted/40 text-muted-foreground hover:text-foreground"
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="size-3.5 shrink-0 rounded-full border border-border shadow-xs"
                    style={{ backgroundColor: tpl.font_color || "#FFF" }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate text-foreground">{tpl.name}</p>
                    <p className="text-[11px] truncate text-muted-foreground">{tpl.description}</p>
                  </div>
                </div>
                {active && <Check className="size-4 text-brand shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Font & Color Customization */}
      <div className={cn("space-y-3 border-t border-border/50 pt-3", !addSubtitles && "opacity-40 pointer-events-none")}>
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Typography & Accent
          </p>
          {(fontFamily !== null || fontSize !== null || fontColor !== null) && (
            <button
              type="button"
              onClick={() => { setFontFamily(null); setFontSize(null); setFontColor(null); }}
              className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            >
              Reset to preset
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">Font Family</span>
              <input ref={fontUploadInputRef} type="file" accept=".ttf,.otf" onChange={onFontUpload} className="hidden" />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 text-[11px] px-1.5"
                disabled={disabled || isUploadingFont}
                onClick={() => canUploadCustomFonts ? fontUploadInputRef.current?.click() : onUpgradePrompt()}
              >
                <Upload className="size-3 mr-1" />
                {isUploadingFont ? "Uploading..." : "Upload Font"}
              </Button>
            </div>
            {availableFonts.length > FONT_SEARCH_THRESHOLD && (
              <Input
                value={fontSearch}
                onChange={(e) => setFontSearch(e.target.value)}
                placeholder="Search fonts..."
                className="h-8 text-xs"
              />
            )}
            <Select
              value={fontFamily ?? FONT_TEMPLATE_DEFAULT_VALUE}
              onValueChange={(val) => setFontFamily(val === FONT_TEMPLATE_DEFAULT_VALUE ? null : val)}
            >
              <SelectTrigger className="h-9 w-full text-xs">
                <SelectValue placeholder="Preset Default" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={FONT_TEMPLATE_DEFAULT_VALUE}>Preset Default Font</SelectItem>
                {filteredFonts.map((font) => (
                  <FontSelectOption key={font.name} font={font} />
                ))}
              </SelectContent>
            </Select>
          </div>

          <CaptionSizeControl value={fontSize} onChange={setFontSize} disabled={disabled || !addSubtitles} />
        </div>

        {/* Color Palette */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-foreground">Highlight Color</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFontColor(null)}
              className={cn(
                "h-7 rounded-full border px-2 text-[11px] font-medium transition-colors",
                fontColor === null
                  ? "border-foreground bg-foreground text-background"
                  : "border-border/60 hover:bg-muted"
              )}
            >
              Preset
            </button>
            {COLOR_SWATCHES.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setFontColor(color)}
                style={{ backgroundColor: color }}
                className={cn(
                  "size-6 rounded-full border-2 transition-transform hover:scale-110",
                  fontColor === color ? "border-foreground ring-2 ring-primary/40" : "border-border/60"
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
