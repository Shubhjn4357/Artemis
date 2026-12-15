"use client";

import React, { useMemo } from "react";
import { Bookmark, Search } from "lucide-react";
import {
  AtlasGroupOrder,
  CppSpriteSheetSpec,
  CppStyleSummary,
  formatStyleNumber,
  getStyleGroupValue,
} from "@/lib/cpp-styles-types";
import { getBackendUrl } from "@/lib/backend-url-client";

interface AtlasGridProps {
  items: CppStyleSummary[];
  spriteSheet: CppSpriteSheetSpec | null;
  groupOrder: AtlasGroupOrder;
  bookmarksOnly: boolean;
  bookmarkSet: Set<number>;
  onToggleBookmark: (num: number) => void;
  onSelectStyle: (style: CppStyleSummary) => void;
  onResetEmpty: () => void;
}

const CLUSTER_KEYS = new Set<AtlasGroupOrder>([
  "collection",
  "family",
  "mood",
  "scale",
  "camera",
  "light",
  "movement",
  "colour",
]);

export function AtlasGrid({
  items,
  spriteSheet,
  groupOrder,
  bookmarksOnly,
  bookmarkSet,
  onToggleBookmark,
  onSelectStyle,
  onResetEmpty,
}: AtlasGridProps) {
  const baseUrl = getBackendUrl().replace(/\/$/, "");
  const showGroupHeadings = CLUSTER_KEYS.has(groupOrder);

  const groupedSections = useMemo(() => {
    if (!showGroupHeadings) {
      return [{ heading: "", entries: items }];
    }
    const groups: Array<{ heading: string; entries: CppStyleSummary[] }> = [];
    for (const item of items) {
      const heading = getStyleGroupValue(item, groupOrder) || "Other";
      const last = groups[groups.length - 1];
      if (last && last.heading === heading) {
        last.entries.push(item);
      } else {
        groups.push({ heading, entries: [item] });
      }
    }
    return groups;
  }, [items, groupOrder, showGroupHeadings]);

  if (items.length === 0) {
    return (
      <div className="flex min-h-[75dvh] flex-col items-center justify-center gap-4 px-6 text-center text-[#c6c8bf]">
        {bookmarksOnly ? (
          <Bookmark className="h-8 w-8 text-[#ffdb86]" />
        ) : (
          <Search className="h-8 w-8 text-[#ffdb86]" />
        )}
        <h2 className="font-serif text-2xl text-[#faf8f2]">
          {bookmarksOnly ? "Your bookmarks" : "No matching styles"}
        </h2>
        <p className="max-w-sm text-sm text-[#bcbcc2]">
          {bookmarksOnly
            ? "Use the bookmark button on any 3D style tile to save it to your collection."
            : "Try a shorter search term or clear one of your active filters."}
        </p>
        <button
          type="button"
          onClick={onResetEmpty}
          className="rounded-full border border-[#ffdb86]/40 px-4 py-2 text-sm font-medium text-[#ffdb86] transition hover:bg-[#ffdb86]/15"
        >
          Browse all 630 styles
        </button>
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-[2100px] px-4 pb-28 pt-28 sm:px-8 sm:pt-32">
      <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {groupedSections.map((group) => (
          <React.Fragment key={group.heading || "all"}>
            {group.heading && (
              <h2 className="col-span-full mt-4 border-b border-white/10 pb-2 font-serif text-xl text-[#ffdb86]">
                {group.heading}
              </h2>
            )}
            {group.entries.map((item) => {
              const isSaved = bookmarkSet.has(item.number);
              return (
                <article key={item.number} className="group relative flex flex-col">
                  <button
                    type="button"
                    onClick={() => onSelectStyle(item)}
                    className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#0d0e0c] text-left ring-1 ring-white/10 transition hover:ring-[#ffdb86]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffdb86]"
                    aria-label={`${formatStyleNumber(item.number)} · ${item.name}`}
                  >
                    {spriteSheet ? (
                      <div
                        role="img"
                        aria-label={item.description || item.name}
                        className="h-full w-full transition duration-300 group-hover:scale-[1.03]"
                        style={{
                          backgroundImage: `url("${baseUrl}${spriteSheet.url}")`,
                          backgroundSize: `${spriteSheet.cols * 100}% ${spriteSheet.rows * 100}%`,
                          backgroundPosition: `${(((item.number - 1) % spriteSheet.cols) / Math.max(1, spriteSheet.cols - 1)) * 100}% ${(Math.floor((item.number - 1) / spriteSheet.cols) / Math.max(1, spriteSheet.rows - 1)) * 100}%`,
                          backgroundRepeat: "no-repeat",
                        }}
                      />
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={`${baseUrl}${item.still_url}`}
                        alt={item.description || item.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    aria-pressed={isSaved}
                    aria-label={isSaved ? "Remove bookmark" : "Bookmark style"}
                    onClick={() => onToggleBookmark(item.number)}
                    className={`absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full bg-[#0d0d12]/70 ring-1 ring-white/15 transition ${
                      isSaved ? "text-[#ffdb86]" : "text-white hover:text-[#ffdb86]"
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />
                  </button>

                  <div className="mt-2.5 flex items-baseline gap-2.5 pr-4">
                    <span className="shrink-0 text-xs font-normal text-[#a0a298]">
                      {formatStyleNumber(item.number)}
                    </span>
                    <span className="truncate text-[15px] font-medium tracking-[-0.012em] text-[#faf8f2] group-hover:text-[#ffdb86]">
                      {item.name}
                    </span>
                  </div>
                </article>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </main>
  );
}
