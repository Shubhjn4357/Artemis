"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Pause,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { backendFetch, getBackendUrl } from "@/lib/backend-url-client";
import { CppStyleSummary, formatStyleNumber } from "@/lib/cpp-styles-types";
import { ScreeningInspector } from "./screening-inspector";

interface ScreeningModalProps {
  style: CppStyleSummary | null;
  isBookmarked: boolean;
  compilerAvailable: boolean;
  onToggleBookmark: (num: number) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onUseInStudio: (style: CppStyleSummary) => void;
  onFindSimilar: (style: CppStyleSummary) => void;
}

export function ScreeningModal({
  style,
  isBookmarked,
  compilerAvailable,
  onToggleBookmark,
  onClose,
  onPrev,
  onNext,
  onUseInStudio,
  onFindSimilar,
}: ScreeningModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [renderedPreviewUrl, setRenderedPreviewUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [stillLoaded, setStillLoaded] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (!style) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onPrev();
      else if (e.key === "ArrowRight") onNext();
      else if (e.key.toLowerCase() === "b") onToggleBookmark(style.number);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [style, onClose, onPrev, onNext, onToggleBookmark]);

  if (!style) return null;

  const baseUrl = getBackendUrl().replace(/\/$/, "");
  const activeVideoSrc = renderedPreviewUrl
    ? `${baseUrl}${renderedPreviewUrl}`
    : style.has_sample && style.sample_url
      ? `${baseUrl}${style.sample_url}`
      : null;

  const triggerLiveRender = async () => {
    setRendering(true);
    try {
      const res = await backendFetch(`/api/cpp-styles/${style.number}/render-preview`, { method: "POST" });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || "C++20 compiler unavailable for live preview");
      }
      const json = (await res.json()) as { preview_url?: string };
      if (json.preview_url) setRenderedPreviewUrl(json.preview_url);
      toast.success(`Rendered live C++20 preview for #${formatStyleNumber(style.number)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to render preview");
    } finally {
      setRendering(false);
    }
  };

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
      setPlaying(true);
    } else {
      vid.pause();
      setPlaying(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Style ${style.number} screening`}
      className="fixed inset-0 z-50 grid place-items-center p-4 sm:p-8"
    >
      <div className="fixed inset-0 bg-[#050608]/75 backdrop-blur-sm" onClick={onClose} />

      <div className={`relative z-10 flex w-full flex-col ${notesOpen ? "max-w-[1440px]" : "max-w-[1120px]"}`}>
        {/* Floating controls */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close screening (Esc)"
          className="atlas-glass absolute -top-13 right-0 z-20 grid h-10 w-10 place-items-center rounded-full text-[#eeeef1] transition hover:bg-[#eeeef0] hover:text-[#141418]"
        >
          <X className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous style"
          className="atlas-glass absolute -left-14 top-[calc(50%-45px)] z-20 hidden h-10 w-10 place-items-center rounded-full text-[#eeeef1] transition hover:bg-[#eeeef0] hover:text-[#141418] xl:grid"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onNext}
          aria-label="Next style"
          className="atlas-glass absolute -right-14 top-[calc(50%-45px)] z-20 hidden h-10 w-10 place-items-center rounded-full text-[#eeeef1] transition hover:bg-[#eeeef0] hover:text-[#141418] xl:grid"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        {/* Screening Film Case */}
        <div className="overflow-hidden rounded-[20px] bg-[#18181b] shadow-[0_24px_95px_rgba(0,0,0,0.85),0_0_0_1px_rgba(255,255,255,0.16)]">
          <div className="flex flex-col lg:flex-row">
            <div className="relative aspect-video flex-1 min-w-0 bg-[#09090a]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${baseUrl}${style.still_url}`}
                alt={style.name}
                fetchPriority="high"
                onLoad={() => setStillLoaded(true)}
                onError={() => setStillLoaded(true)}
                className="relative z-0 block h-full w-full object-contain"
              />
              {activeVideoSrc && stillLoaded ? (
                <video
                  ref={videoRef}
                  src={activeVideoSrc}
                  autoPlay
                  loop
                  muted
                  playsInline
                  onClick={togglePlay}
                  onLoadedData={(e) => {
                    if (e.currentTarget.videoWidth > 0) setVideoReady(true);
                  }}
                  onPlaying={(e) => {
                    if (e.currentTarget.videoWidth > 0) setVideoReady(true);
                  }}
                  onError={() => setVideoReady(false)}
                  onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                  className={`absolute inset-0 z-10 h-full w-full cursor-pointer object-contain transition-opacity duration-200 ${
                    videoReady ? "opacity-100" : "opacity-0"
                  }`}
                />
              ) : (
                compilerAvailable && (
                  <button
                    type="button"
                    onClick={triggerLiveRender}
                    disabled={rendering}
                    className="atlas-glass absolute bottom-4 left-4 z-10 flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-[#ffdb86] transition hover:bg-black/80"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {rendering ? "Compiling & Rendering C++20…" : "Render 3s Live C++20 Sample"}
                  </button>
                )
              )}

              <button
                type="button"
                aria-label={isBookmarked ? "Remove bookmark (B)" : "Bookmark style (B)"}
                aria-pressed={isBookmarked}
                onClick={() => onToggleBookmark(style.number)}
                className={`absolute right-3 top-3 z-20 grid h-10 w-10 place-items-center rounded-full bg-black/65 ring-1 ring-white/20 transition ${
                  isBookmarked ? "text-[#ffdb86]" : "text-white hover:text-[#ffdb86]"
                }`}
              >
                <Bookmark className={`h-5 w-5 ${isBookmarked ? "fill-current" : ""}`} />
              </button>
            </div>

            {notesOpen && (
              <ScreeningInspector
                key={style.number}
                style={style}
                onFindSimilar={(s) => {
                  onFindSimilar(s);
                  onClose();
                }}
                onClose={() => setNotesOpen(false)}
              />
            )}
          </div>

          {/* Transport Bar (when video is active) */}
          {activeVideoSrc && (
            <div className="flex h-11 items-center gap-4 border-b border-white/10 bg-[#18181b] px-5 text-xs text-[#c9cac1]">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? "Pause" : "Play"}
                className="text-white hover:text-[#ffdb86]"
              >
                {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
              </button>
              <input
                type="range"
                min={0}
                max={Math.max(0.1, duration)}
                step={0.05}
                value={progress}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (videoRef.current) videoRef.current.currentTime = val;
                  setProgress(val);
                }}
                aria-label="Seek preview"
                className="h-1.5 flex-1 cursor-pointer accent-[#ffdb86]"
              />
              <span className="tabular-nums">
                {progress.toFixed(1)}s / {duration.toFixed(1)}s
              </span>
            </div>
          )}

          {/* Header & Split CTA */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-7">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-3">
                <span className="text-base font-normal text-[#ffdb86]">{formatStyleNumber(style.number)}</span>
                <h2 className="truncate font-serif text-xl text-[#faf9f6] sm:text-3xl">{style.name}</h2>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#b3b3ba] sm:text-sm">
                <span>{style.collection}</span>
                <span>·</span>
                <span>{style.mood}</span>
                <span>·</span>
                <span>{style.camera} camera</span>
                <span>·</span>
                <span>{style.light} light</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPrev}
                className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-[#dfdfe2] hover:text-[#ffdb86] xl:hidden"
                aria-label="Previous"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onNext}
                className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-[#dfdfe2] hover:text-[#ffdb86] xl:hidden"
                aria-label="Next"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <div className="inline-flex items-center overflow-hidden rounded-full bg-[#ffdb86] text-[#201d18]">
                <button
                  type="button"
                  onClick={() => onUseInStudio(style)}
                  className="flex h-10.5 items-center gap-2 px-4.5 text-sm font-semibold transition hover:bg-black/10"
                >
                  <Clapperboard className="h-4 w-4" />
                  <span>Direct with Style</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNotesOpen((v) => !v)}
                  aria-expanded={notesOpen}
                  aria-label="Toggle recipe and C++ source inspector"
                  className="relative flex h-10.5 w-10 items-center justify-center border-l border-[#191309]/25 transition hover:bg-black/10"
                >
                  <ChevronDown className={`h-4 w-4 transition-transform ${notesOpen ? "rotate-180" : ""}`} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
