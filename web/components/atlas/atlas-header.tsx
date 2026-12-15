"use client";

import React, { useEffect, useRef } from "react";
import { Bookmark, Plus, Radio, Search, SlidersHorizontal, X } from "lucide-react";
import {
  AtlasSurfaceMode,
  CppFacetFilterState,
  CppStyleSummary,
  WorkspaceDrawer,
  formatStyleNumber,
} from "@/lib/cpp-styles-types";
import { AtlasHeaderMenu } from "./atlas-header-menu";

interface AtlasHeaderProps {
  totalCount: number;
  filteredCount: number;
  bookmarkCount: number;
  bookmarksOnly: boolean;
  onSelectBookmarksOnly: (val: boolean) => void;
  query: string;
  onQueryChange: (val: string) => void;
  activeFilterCount: number;
  filtersOpen: boolean;
  onToggleFilters: () => void;
  filters: CppFacetFilterState;
  onClearFilterKey: (key: keyof CppFacetFilterState) => void;
  onClearAllFilters: () => void;
  pivotStyle: CppStyleSummary | null;
  onClearPivot: () => void;
  surface: AtlasSurfaceMode;
  onChangeSurface: (mode: AtlasSurfaceMode) => void;
  activeDrawer: WorkspaceDrawer;
  onOpenDrawer: (drawer: WorkspaceDrawer) => void;
  autopilotEnabled: boolean;
  onExportBookmarks: () => void;
  onImportBookmarks: (file: File) => void;
  onOpenShortcuts: () => void;
  onResetHome: () => void;
}

export function AtlasHeader(props: AtlasHeaderProps) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const activeFilterEntries: Array<{ key: keyof CppFacetFilterState; label: string }> = [];
  if (props.filters.simple) activeFilterEntries.push({ key: "simple", label: "Simple" });
  const filterKeys: Array<Exclude<keyof CppFacetFilterState, "simple">> = [
    "collection",
    "family",
    "mood",
    "scale",
    "camera",
    "light",
    "movement",
    "colour",
  ];
  for (const k of filterKeys) {
    const val = props.filters[k];
    if (val) activeFilterEntries.push({ key: k, label: val });
  }

  const isRefined =
    Boolean(props.query.trim()) ||
    activeFilterEntries.length > 0 ||
    Boolean(props.pivotStyle) ||
    props.bookmarksOnly;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-2 px-4 pt-4 sm:px-7 sm:pt-5">
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={props.onResetHome}
          className="pointer-events-auto group flex items-center gap-2.5 text-left text-[#fffdfa] drop-shadow-[0_1px_14px_rgba(0,0,0,0.65)] transition hover:text-[#ffdb86]"
          aria-label="Artemis C++ 3D Styles home"
        >
          <svg
            className="h-7 w-9 overflow-visible drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
            viewBox="0 0 52 40"
            aria-hidden="true"
          >
            <path
              className="origin-center transition-transform duration-500 group-hover:scale-x-110"
              d="M10 9 1.9 20 10 31M42 9l8.1 11L42 31"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.55"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <g className="origin-center transition-transform duration-500 group-hover:rotate-[120deg]">
              <path fill="#ffdf96" d="m26 4 13.9 8L26 20l-13.9-8Z" />
              <path fill="#ffb954" d="M12.1 12 26 20v16l-13.9-8Z" />
              <path fill="#e67636" d="M39.9 12 26 20v16l13.9-8Z" />
            </g>
          </svg>
          <span className="text-[20px] font-bold tracking-[-0.045em] sm:text-[25px]">
            Artemis <span className="text-[0.83em] font-semibold tracking-[-0.08em] text-[#ffdb86]">C++</span>{" "}
            <em className="font-medium not-italic">3D Studio</em>
          </span>
        </button>

        {/* Center Floating Scope Pill */}
        <div
          role="group"
          aria-label="Workspace"
          className="atlas-glass pointer-events-auto order-3 flex w-full items-center justify-center gap-0.5 rounded-[28px] p-1 lg:order-2 lg:w-auto"
        >
          <button
            type="button"
            aria-pressed={!props.bookmarksOnly && props.activeDrawer === "none"}
            onClick={() => {
              props.onOpenDrawer("none");
              props.onSelectBookmarksOnly(false);
            }}
            className={`flex h-8.5 items-center gap-1.5 rounded-[22px] px-3.5 text-[13.5px] font-medium transition ${
              !props.bookmarksOnly && props.activeDrawer === "none"
                ? "bg-[#faf8f2] text-[#17171a]"
                : "text-[#dfdfe2] hover:bg-white/10 hover:text-white"
            }`}
          >
            All {props.totalCount > 0 && <span className="text-xs opacity-70">{props.totalCount}</span>}
          </button>

          <button
            type="button"
            aria-pressed={props.bookmarksOnly && props.activeDrawer === "none"}
            onClick={() => {
              props.onOpenDrawer("none");
              props.onSelectBookmarksOnly(true);
            }}
            className={`flex h-8.5 items-center gap-1.5 rounded-[22px] px-3.5 text-[13.5px] font-medium transition ${
              props.bookmarksOnly && props.activeDrawer === "none"
                ? "bg-[#faf8f2] text-[#17171a]"
                : "text-[#dfdfe2] hover:bg-white/10 hover:text-white"
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${props.bookmarksOnly ? "fill-current" : ""}`} />
            <span>Saved</span>
            {props.bookmarkCount > 0 && <span className="text-xs opacity-75">{props.bookmarkCount}</span>}
          </button>

          <button
            type="button"
            aria-pressed={props.activeDrawer === "create"}
            onClick={() => props.onOpenDrawer(props.activeDrawer === "create" ? "none" : "create")}
            className={`flex h-8.5 items-center gap-1.5 rounded-[22px] px-3.5 text-[13.5px] font-semibold transition ${
              props.activeDrawer === "create" ? "bg-[#ffdb86] text-[#1a1712]" : "text-[#ffdb86] hover:bg-white/10"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Film</span>
          </button>

          <button
            type="button"
            aria-pressed={props.activeDrawer === "autopilot"}
            onClick={() => props.onOpenDrawer(props.activeDrawer === "autopilot" ? "none" : "autopilot")}
            className={`flex h-8.5 items-center gap-1.5 rounded-[22px] px-3.5 text-[13.5px] font-medium transition ${
              props.activeDrawer === "autopilot"
                ? "bg-[#faf8f2] text-[#17171a]"
                : "text-[#dfdfe2] hover:bg-white/10 hover:text-white"
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>Autopilot</span>
            {props.autopilotEnabled && (
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" title="Running" />
            )}
          </button>
        </div>

        {/* Right Finder & Overflow Menu */}
        <div className="pointer-events-auto order-2 flex items-center gap-2 lg:order-3">
          <div className="atlas-glass flex h-11 items-center rounded-[28px] transition-shadow focus-within:ring-1 focus-within:ring-[#ffdb86]/60">
            <label className="flex h-full w-36 cursor-text items-center gap-2 px-3.5 text-[#bcbcc2] transition-all focus-within:w-52 sm:w-44 sm:focus-within:w-64">
              <Search className="h-4 w-4 shrink-0" />
              <input
                ref={searchRef}
                type="search"
                value={props.query}
                onChange={(e) => props.onQueryChange(e.target.value)}
                placeholder="Search styles…"
                spellCheck={false}
                aria-label="Search C++ 3D styles"
                className="w-full bg-transparent text-sm text-[#fafafa] placeholder:text-[#dfdfe2]/80 focus:outline-none"
              />
              {props.query ? (
                <button
                  type="button"
                  onClick={() => props.onQueryChange("")}
                  aria-label="Clear search"
                  className="text-[#bcbcc2] hover:text-[#ffdb86]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="hidden rounded border border-white/20 px-1.5 py-0.5 text-[11px] text-[#bcbcc2] sm:inline">
                  /
                </kbd>
              )}
            </label>

            <button
              type="button"
              onClick={props.onToggleFilters}
              aria-expanded={props.filtersOpen}
              aria-label="Filter styles"
              className={`relative flex h-full items-center gap-1.5 border-l border-white/20 px-3.5 text-sm transition ${
                props.activeFilterCount > 0 || props.filtersOpen
                  ? "text-[#ffdb86]"
                  : "text-[#dfdfe2] hover:text-[#ffdb86]"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              {props.activeFilterCount > 0 && (
                <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#ffdb86] px-1 text-[11px] font-semibold text-[#1a1712]">
                  {props.activeFilterCount}
                </span>
              )}
            </button>
          </div>

          <AtlasHeaderMenu
            surface={props.surface}
            onChangeSurface={props.onChangeSurface}
            onOpenDrawer={props.onOpenDrawer}
            onExportBookmarks={props.onExportBookmarks}
            onImportBookmarks={props.onImportBookmarks}
            onOpenShortcuts={props.onOpenShortcuts}
          />
        </div>
      </div>

      {/* Active filter pills & result counter row */}
      {(isRefined || props.pivotStyle) && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 pt-0.5">
          {props.pivotStyle && (
            <button
              type="button"
              onClick={props.onClearPivot}
              className="atlas-glass flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-[#ffdb86] hover:bg-white/15"
            >
              Like #{formatStyleNumber(props.pivotStyle.number)} · {props.pivotStyle.name}
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {activeFilterEntries.map((entry) => (
            <button
              key={entry.key}
              type="button"
              onClick={() => props.onClearFilterKey(entry.key)}
              className="atlas-glass flex items-center gap-1.5 rounded-full px-3 py-1 text-xs text-[#faf8f2] hover:text-[#ffdb86]"
            >
              <span>{entry.label}</span>
              <X className="h-3 w-3" />
            </button>
          ))}
          {(activeFilterEntries.length > 1 || props.query.trim()) && (
            <button
              type="button"
              onClick={props.onClearAllFilters}
              className="rounded-full px-2.5 py-1 text-xs text-[#bcbcc2] underline underline-offset-4 hover:text-[#ffdb86]"
            >
              Clear all
            </button>
          )}
          <span className="rounded-full bg-[#09090b]/70 px-2.5 py-0.5 text-xs text-[#bcbcc2]" aria-live="polite">
            {props.filteredCount} {props.filteredCount === 1 ? "style" : "styles"}
          </span>
        </div>
      )}
    </header>
  );
}
