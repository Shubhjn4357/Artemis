"use client";

import React from "react";
import { X } from "lucide-react";
import {
  COLOUR_TONALITIES,
  CppFacetFilterState,
  CppStyleFacets,
} from "@/lib/cpp-styles-types";

interface AtlasFacetsProps {
  open: boolean;
  facets: CppStyleFacets;
  filters: CppFacetFilterState;
  resultCount: number;
  onChangeFilter: <K extends keyof CppFacetFilterState>(key: K, value: CppFacetFilterState[K]) => void;
  onClear: () => void;
  onClose: () => void;
}

const PRIMARY_GROUPS: Array<{ key: Exclude<keyof CppFacetFilterState, "simple" | "colour">; label: string }> = [
  { key: "collection", label: "Collection" },
  { key: "mood", label: "Mood" },
  { key: "scale", label: "Scale" },
];

const TECH_GROUPS: Array<{ key: Exclude<keyof CppFacetFilterState, "simple" | "colour">; label: string }> = [
  { key: "family", label: "Visual Family" },
  { key: "camera", label: "Camera" },
  { key: "light", label: "Light" },
  { key: "movement", label: "Movement" },
];

export function AtlasFacets({
  open,
  facets,
  filters,
  resultCount,
  onChangeFilter,
  onClear,
  onClose,
}: AtlasFacetsProps) {
  if (!open) return null;

  return (
    <aside
      aria-label="Filter C++ 3D styles"
      className="atlas-sheet atlas-open fixed right-4 top-20 z-40 max-h-[calc(100dvh-160px)] w-[min(92vw,420px)] overflow-y-auto rounded-[20px] p-5 sm:right-7"
    >
      <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
        <h2 className="font-serif text-lg text-[#faf8f2]">Filter styles</h2>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-[#bcbcc2] hover:text-[#ffdb86]"
          >
            Clear filters
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="rounded-full p-1 text-[#bcbcc2] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {/* Quick toggle */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={filters.simple}
            onClick={() => onChangeFilter("simple", !filters.simple)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              filters.simple
                ? "border-[#ffdb86] bg-[#ffdb86]/15 text-[#ffdb86]"
                : "border-white/15 bg-white/5 text-[#dfdfe2] hover:border-white/30"
            }`}
          >
            Simple &amp; Restrained
          </button>
        </div>

        {/* Colour Swatches */}
        {facets.colour.length > 0 && (
          <section>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-[#9d9da6]">Colour</h3>
            <div className="flex flex-wrap gap-1.5">
              {facets.colour.map((col) => {
                const active = filters.colour === col;
                return (
                  <button
                    key={col}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeFilter("colour", active ? "" : col)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition ${
                      active
                        ? "border-[#ffdb86] bg-[#ffdb86]/15 text-[#ffdb86]"
                        : "border-white/12 bg-white/5 text-[#e4e4e8] hover:bg-white/10"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full ring-1 ring-white/25"
                      style={{ backgroundColor: COLOUR_TONALITIES[col] ?? "#88888d" }}
                    />
                    {col}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Collection, Mood, Scale */}
        {PRIMARY_GROUPS.map(({ key, label }) => {
          const vals = facets[key] ?? [];
          if (!vals.length) return null;
          return (
            <section key={key}>
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-[#9d9da6]">{label}</h3>
              <div className="flex flex-wrap gap-1.5">
                {vals.map((val) => {
                  const active = filters[key] === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeFilter(key, active ? "" : val)}
                      className={`rounded-full border px-3 py-1 text-xs transition ${
                        active
                          ? "border-[#ffdb86] bg-[#ffdb86]/15 text-[#ffdb86]"
                          : "border-white/12 bg-white/5 text-[#e4e4e8] hover:bg-white/10"
                      }`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}

        {/* Technical Details */}
        <details className="rounded-xl border border-white/10 bg-black/20 p-3">
          <summary className="cursor-pointer text-xs font-medium text-[#dfdfe2] hover:text-[#ffdb86]">
            Technique, camera &amp; movement
          </summary>
          <div className="mt-3 space-y-3.5">
            {TECH_GROUPS.map(({ key, label }) => {
              const vals = facets[key] ?? [];
              if (!vals.length) return null;
              return (
                <section key={key}>
                  <h4 className="mb-1.5 text-[11px] uppercase tracking-wider text-[#9d9da6]">{label}</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {vals.map((val) => {
                      const active = filters[key] === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onChangeFilter(key, active ? "" : val)}
                          className={`rounded-full border px-2.5 py-1 text-xs transition ${
                            active
                              ? "border-[#ffdb86] bg-[#ffdb86]/15 text-[#ffdb86]"
                              : "border-white/12 bg-white/5 text-[#e4e4e8] hover:bg-white/10"
                          }`}
                        >
                          {val}
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </details>
      </div>

      <div className="mt-5 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-full bg-[#ffdb86] py-2.5 text-center text-sm font-semibold text-[#1a1712] transition hover:bg-[#ffe5ac]"
        >
          Show {resultCount} {resultCount === 1 ? "style" : "styles"}
        </button>
      </div>
    </aside>
  );
}
