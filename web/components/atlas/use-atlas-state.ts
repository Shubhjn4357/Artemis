"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { backendFetch } from "@/lib/backend-url-client";
import {
  AtlasGroupOrder,
  AtlasSurfaceMode,
  CppAtlasResponse,
  CppFacetFilterState,
  CppSpriteSheetSpec,
  CppStatusInfo,
  CppStyleFacets,
  CppStyleSummary,
  EMPTY_FACET_FILTERS,
  getStyleGroupValue,
} from "@/lib/cpp-styles-types";

const BOOKMARKS_KEY = "artemis:cpp3d:bookmarks:v1";

function loadStoredBookmarks(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is number => typeof v === "number" && Number.isInteger(v));
  } catch {
    return [];
  }
}

export function useAtlasState() {
  const [items, setItems] = useState<CppStyleSummary[]>([]);
  const [facets, setFacets] = useState<CppStyleFacets>({
    collection: [],
    family: [],
    mood: [],
    scale: [],
    camera: [],
    light: [],
    movement: [],
    colour: [],
  });
  const [statusInfo, setStatusInfo] = useState<CppStatusInfo | null>(null);
  const [spriteSheet, setSpriteSheet] = useState<CppSpriteSheetSpec | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState<string>("");
  const [filters, setFilters] = useState<CppFacetFilterState>(EMPTY_FACET_FILTERS);
  const [bookmarksOnly, setBookmarksOnly] = useState<boolean>(false);
  const [bookmarkSet, setBookmarkSet] = useState<Set<number>>(() => new Set());
  const [surface, setSurface] = useState<AtlasSurfaceMode>("globe");
  const [groupOrder, setGroupOrder] = useState<AtlasGroupOrder>("number");
  const [shuffleSeed, setShuffleSeed] = useState<number>(1);
  const [motionEnabled, setMotionEnabled] = useState<boolean>(true);
  const [pivotStyle, setPivotStyle] = useState<CppStyleSummary | null>(null);
  const [similarOrderIds, setSimilarOrderIds] = useState<number[] | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const saved = loadStoredBookmarks();
      if (saved.length > 0) setBookmarkSet(new Set(saved));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [atlasRes, statusRes] = await Promise.all([
          backendFetch("/api/cpp-styles/atlas"),
          backendFetch("/api/cpp-styles/status"),
        ]);
        if (!atlasRes.ok) {
          throw new Error(`Atlas load failed (${atlasRes.status})`);
        }
        const atlasJson = (await atlasRes.json()) as CppAtlasResponse;
        if (active && atlasJson.ok) {
          setItems(atlasJson.items);
          setFacets(atlasJson.facets);
          setSpriteSheet(atlasJson.sprite ?? null);
        }
        if (active && statusRes.ok) {
          const st = (await statusRes.json()) as CppStatusInfo;
          setStatusInfo(st);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load C++ 3D Atlas");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const persistBookmarks = useCallback((next: Set<number>) => {
    setBookmarkSet(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(Array.from(next).sort((a, b) => a - b)));
    }
  }, []);

  const toggleBookmark = useCallback(
    (num: number) => {
      const next = new Set(bookmarkSet);
      if (next.has(num)) next.delete(num);
      else next.add(num);
      persistBookmarks(next);
    },
    [bookmarkSet, persistBookmarks]
  );

  const exportBookmarksJson = useCallback(() => {
    const payload = { version: 1, styles: Array.from(bookmarkSet).sort((a, b) => a - b) };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "artemis-cpp-3d-bookmarks.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [bookmarkSet]);

  const importBookmarksFile = useCallback(
    async (file: File): Promise<number> => {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const list =
        Array.isArray(parsed)
          ? parsed
          : typeof parsed === "object" && parsed !== null && "styles" in parsed && Array.isArray(parsed.styles)
            ? parsed.styles
            : [];
      const next = new Set(bookmarkSet);
      for (const entry of list) {
        const num = typeof entry === "number" ? entry : Number(entry);
        if (Number.isInteger(num) && num >= 1 && num <= 630) next.add(num);
      }
      persistBookmarks(next);
      return next.size;
    },
    [bookmarkSet, persistBookmarks]
  );

  const findSimilar = useCallback(async (style: CppStyleSummary) => {
    setPivotStyle(style);
    try {
      const res = await backendFetch(`/api/cpp-styles/${style.number}/similar?limit=60`);
      if (res.ok) {
        const json = (await res.json()) as { items?: CppStyleSummary[] };
        setSimilarOrderIds([style.number, ...(json.items ?? []).map((x) => x.number)]);
      }
    } catch {
      setSimilarOrderIds(null);
    }
  }, []);

  const clearPivot = useCallback(() => {
    setPivotStyle(null);
    setSimilarOrderIds(null);
  }, []);

  const clearAllFilters = useCallback(() => {
    setFilters(EMPTY_FACET_FILTERS);
    setQuery("");
    setBookmarksOnly(false);
    clearPivot();
  }, [clearPivot]);

  const triggerShuffle = useCallback(() => {
    setGroupOrder("shuffle");
    setShuffleSeed((prev) => prev + 1);
  }, []);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (bookmarksOnly && !bookmarkSet.has(item.number)) return false;
      if (pivotStyle && similarOrderIds && !similarOrderIds.includes(item.number)) return false;
      if (filters.simple && !item.simple) return false;
      if (filters.collection && item.collection !== filters.collection) return false;
      if (filters.family && item.family !== filters.family) return false;
      if (filters.mood && item.mood !== filters.mood) return false;
      if (filters.scale && item.scale !== filters.scale) return false;
      if (filters.camera && item.camera !== filters.camera) return false;
      if (filters.light && item.light !== filters.light) return false;
      if (filters.movement && item.movement !== filters.movement) return false;
      if (filters.colour && item.colour !== filters.colour) return false;
      if (!q) return true;
      const hay = `${item.number} ${item.code} ${item.name} ${item.title} ${item.description} ${item.collection} ${item.mood} ${item.light} ${item.camera} ${item.tags.join(" ")}`.toLowerCase();
      return hay.includes(q);
    });

    if (pivotStyle && similarOrderIds) {
      const rank = new Map<number, number>(similarOrderIds.map((id, idx) => [id, idx]));
      return [...list].sort((a, b) => (rank.get(a.number) ?? 999) - (rank.get(b.number) ?? 999));
    }

    if (groupOrder === "shuffle") {
      return [...list].sort((a, b) => {
        const ha = Math.sin(a.number * 12.9898 + shuffleSeed * 78.233) * 43758.5453;
        const hb = Math.sin(b.number * 12.9898 + shuffleSeed * 78.233) * 43758.5453;
        return (ha - Math.floor(ha)) - (hb - Math.floor(hb));
      });
    }

    if (groupOrder === "number") {
      return [...list].sort((a, b) => a.number - b.number);
    }

    return [...list].sort((a, b) => {
      const av = getStyleGroupValue(a, groupOrder);
      const bv = getStyleGroupValue(b, groupOrder);
      const cmp = av.localeCompare(bv);
      return cmp !== 0 ? cmp : a.number - b.number;
    });
  }, [items, query, bookmarksOnly, bookmarkSet, pivotStyle, similarOrderIds, filters, groupOrder, shuffleSeed]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.simple) count++;
    if (filters.collection) count++;
    if (filters.family) count++;
    if (filters.mood) count++;
    if (filters.scale) count++;
    if (filters.camera) count++;
    if (filters.light) count++;
    if (filters.movement) count++;
    if (filters.colour) count++;
    return count;
  }, [filters]);

  return {
    items,
    filteredItems,
    facets,
    spriteSheet,
    statusInfo,
    loading,
    error,
    query,
    setQuery,
    filters,
    setFilters,
    activeFilterCount,
    bookmarksOnly,
    setBookmarksOnly,
    bookmarkSet,
    toggleBookmark,
    exportBookmarksJson,
    importBookmarksFile,
    surface,
    setSurface,
    groupOrder,
    setGroupOrder,
    motionEnabled,
    setMotionEnabled,
    pivotStyle,
    findSimilar,
    clearPivot,
    clearAllFilters,
    triggerShuffle,
  };
}
