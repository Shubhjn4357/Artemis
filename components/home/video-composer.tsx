"use client";

import React, { useState } from "react";
import {
  FileVideo, Link2, Loader2, MessageSquareText, Paperclip, Sparkles, Target, Upload, ArrowUp, X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { VideoSourceIcon, type VideoSourceKind } from "@/components/video-source-icon";
import { RefMediaPicker, type ReferenceMedia } from "@/components/app/ref-media-picker";
import { Button } from "@/components/ui/button";
import { TOPIC_MAX_CHARS, type Workflow } from "@/lib/workflows";
import { type WorkflowIntent } from "@/lib/workflow-intent";
import { cn } from "@/lib/utils";

export type UrlRescue =
  | { kind: "moved"; text: string; undo: { url: string | null; instructions: string; open: boolean } }
  | { kind: "notALink"; text: string };

interface VideoComposerProps {
  url: string;
  onChangeUrl: (val: string) => void;
  onBlurUrl: (val: string) => void;
  onPasteUrl: () => void;
  file: File | null;
  onAttachFile: (file: File | null) => void;
  youtubeThumbnailUrl: string | null;
  urlSource?: VideoSourceKind;
  controlsDisabled: boolean;
  isLoading: boolean;
  statusMessage: string;
  useMemes: boolean;
  setUseMemes: (val: boolean) => void;
  refMedia: ReferenceMedia | null;
  setRefMedia: (media: ReferenceMedia | null) => void;
  activeWorkflow: Workflow;
  topic: string;
  setTopic: (val: string) => void;
  showTopicIssue: boolean;
  topicProblem: string | null;
  topicInputRef: React.RefObject<HTMLInputElement | null>;
  urlInputRef: React.RefObject<HTMLInputElement | null>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  rescue: UrlRescue | null;
  suggestion: WorkflowIntent | null;
  onUndoRescue: () => void;
  onMoveToInstructions: () => void;
  onApplySuggestion: (intent: WorkflowIntent) => void;
  onSubmit: (e?: React.FormEvent) => void;
  canSubmit: boolean;
  instructionsOpen: boolean;
  onToggleInstructions: () => void;
  hasInstructions: boolean;
}

function formatBytes(bytes: number) {
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let idx = 0;
  while (size >= 1024 && idx < units.length - 1) {
    size /= 1024;
    idx += 1;
  }
  return `${size.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

/**
 * Primary Video Composer card: drag & drop dropzone, YouTube URL input,
 * Memes switch, Reference Media picker, and submission trigger.
 */
export function VideoComposer({
  url,
  onChangeUrl,
  onBlurUrl,
  onPasteUrl,
  file,
  onAttachFile,
  youtubeThumbnailUrl,
  urlSource,
  controlsDisabled,
  isLoading,
  statusMessage,
  useMemes,
  setUseMemes,
  refMedia,
  setRefMedia,
  activeWorkflow,
  topic,
  setTopic,
  showTopicIssue,
  topicProblem,
  topicInputRef,
  urlInputRef,
  fileInputRef,
  rescue,
  suggestion,
  onUndoRescue,
  onMoveToInstructions,
  onApplySuggestion,
  onSubmit,
  canSubmit,
  instructionsOpen,
  onToggleInstructions,
  hasInstructions,
}: VideoComposerProps) {
  const t = useTranslations("home");
  const [isDragging, setIsDragging] = useState(false);

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); if (!controlsDisabled) setIsDragging(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragging(false); }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (!controlsDisabled) onAttachFile(e.dataTransfer.files?.[0] ?? null);
      }}
      className={cn(
        "relative rounded-2xl border border-border/80 bg-card/90 shadow-lg backdrop-blur-md transition-all duration-200",
        "focus-within:border-brand/60 focus-within:ring-2 focus-within:ring-brand/20",
        isDragging && "border-brand ring-4 ring-brand/20 bg-brand/5"
      )}
    >
      <input
        id="video-upload"
        type="file"
        accept="video/*"
        ref={fileInputRef}
        onChange={(e) => onAttachFile(e.target.files?.[0] ?? null)}
        disabled={controlsDisabled}
        className="hidden"
      />

      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-2xl bg-background/95 text-sm font-semibold text-brand">
          <Upload className="size-8 animate-bounce text-brand" />
          <span>{t("drop")}</span>
        </div>
      )}

      {/* Main input bar */}
      <div className="flex items-center gap-3 p-3 sm:p-4">
        {file ? (
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-muted/60 p-2.5 pr-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-foreground text-background">
              <FileVideo className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{file.name}</p>
              <p className="text-xs text-muted-foreground">{t("readyToUpload", { size: formatBytes(file.size) })}</p>
            </div>
            <button
              type="button"
              onClick={() => onAttachFile(null)}
              disabled={isLoading}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-background hover:text-foreground transition-colors"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <>
            {youtubeThumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={youtubeThumbnailUrl}
                alt="Thumbnail"
                className="hidden h-11 w-20 shrink-0 rounded-lg object-cover sm:block shadow-xs border border-border/60"
              />
            ) : (
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted/80 text-muted-foreground shadow-xs">
                {urlSource ? <VideoSourceIcon source={urlSource} className="size-5" /> : <Link2 className="size-5" />}
              </span>
            )}

            <div className="min-w-0 flex-1">
              <input
                id="youtube-url"
                ref={urlInputRef}
                type="url"
                autoFocus
                autoComplete="off"
                placeholder={t("urlPlaceholder")}
                value={url}
                onPaste={onPasteUrl}
                onChange={(e) => onChangeUrl(e.target.value)}
                onBlur={(e) => onBlurUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    onSubmit();
                  }
                }}
                disabled={controlsDisabled}
                className="h-11 w-full bg-transparent text-sm sm:text-base outline-none placeholder:text-muted-foreground/70 disabled:cursor-not-allowed"
              />
            </div>
          </>
        )}

        {/* Action pills on the right side */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Memes Switch */}
          <button
            type="button"
            onClick={() => setUseMemes(!useMemes)}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all border select-none shadow-xs",
              useMemes
                ? "bg-amber-500/15 border-amber-500/50 text-amber-600 dark:text-amber-400 ring-2 ring-amber-500/20"
                : "bg-muted/40 border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
            title="Auto-insert viral punchline memes"
          >
            <span className="text-sm">🎭</span>
            <span className="hidden sm:inline">Memes:</span>
            <span>{useMemes ? "ON" : "OFF"}</span>
          </button>

          {/* Reference Media Picker */}
          <RefMediaPicker reference={refMedia} onSelect={setRefMedia} disabled={controlsDisabled} />

          {/* Upload file trigger */}
          {!file && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={controlsDisabled}
              className="flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors shadow-xs"
              title="Upload local video file"
            >
              <Paperclip className="size-3.5" />
              <span className="hidden md:inline">{t("upload")}</span>
            </button>
          )}

          {/* Primary Submit Button */}
          <Button
            type="button"
            size="icon"
            onClick={() => onSubmit()}
            disabled={!canSubmit}
            className="size-10 rounded-full bg-brand text-brand-foreground shadow-md hover:bg-brand/90 disabled:opacity-50 transition-all hover:scale-105 active:scale-95"
          >
            {isLoading ? <Loader2 className="size-5 animate-spin" /> : <ArrowUp className="size-5" />}
          </Button>
        </div>
      </div>

      {/* Topic workflow row */}
      {activeWorkflow === "topic" && (
        <div className="flex items-center gap-2 border-t border-border/40 px-4 py-2 bg-muted/20">
          <Target className="size-4 text-brand shrink-0" />
          <input
            id="workflow-topic"
            ref={topicInputRef}
            type="text"
            maxLength={TOPIC_MAX_CHARS}
            placeholder={t("topic.placeholder")}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            disabled={controlsDisabled}
            className="h-9 w-full bg-transparent text-xs sm:text-sm outline-none placeholder:text-muted-foreground/70"
          />
          {showTopicIssue && topicProblem && (
            <span className="text-xs text-destructive shrink-0 font-medium">{t("topic.required")}</span>
          )}
        </div>
      )}

      {/* URL Rescue and Suggestions */}
      {(rescue || suggestion?.workflow) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border/40 px-4 py-2 text-xs text-muted-foreground bg-muted/10">
          {rescue?.kind === "moved" && (
            <span>
              Instructions moved: &quot;{rescue.text.slice(0, 40)}...&quot;{" "}
              <button type="button" onClick={onUndoRescue} className="font-semibold text-foreground underline ml-1">
                Undo
              </button>
            </span>
          )}
          {rescue?.kind === "notALink" && (
            <button
              type="button"
              onClick={onMoveToInstructions}
              className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-foreground font-medium"
            >
              <MessageSquareText className="size-3" />
              Move text to instructions
            </button>
          )}
          {suggestion?.workflow && (
            <button
              type="button"
              onClick={() => onApplySuggestion(suggestion)}
              className="inline-flex items-center gap-1 rounded-full bg-brand/10 border border-brand/30 px-2.5 py-0.5 text-brand font-medium"
            >
              <Sparkles className="size-3" />
              Switch to {suggestion.workflow}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
