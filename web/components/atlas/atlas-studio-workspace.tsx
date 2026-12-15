"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { backendFetch } from "@/lib/backend-url-client";
import {
  CppFacetFilterState,
  CppStyleSummary,
  WorkspaceDrawer,
} from "@/lib/cpp-styles-types";
import { AtlasDock } from "./atlas-dock";
import { AtlasFacets } from "./atlas-facets";
import { AtlasGrid } from "./atlas-grid";
import { AtlasHeader } from "./atlas-header";
import { AtlasSpatialCanvas } from "./atlas-spatial-canvas";
import { ScreeningModal } from "./screening-modal";
import { ShortcutsModal } from "./shortcuts-modal";
import { useAtlasState } from "./use-atlas-state";
import { AutopilotDrawer } from "@/components/drawers/autopilot-drawer";
import { CreateFilmDrawer } from "@/components/drawers/create-film-drawer";
import { LibraryDrawer } from "@/components/drawers/library-drawer";
import { SocialSettingsDrawer } from "@/components/drawers/social-settings-drawer";

function isValidDrawer(val: string | null): WorkspaceDrawer {
  if (val === "create" || val === "autopilot" || val === "library" || val === "social" || val === "settings") {
    return val;
  }
  return "none";
}

export function AtlasStudioWorkspace() {
  const searchParams = useSearchParams();
  const atlas = useAtlasState();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [resetSignal, setResetSignal] = useState(0);

  const [screeningStyle, setScreeningStyle] = useState<CppStyleSummary | null>(null);
  const [studioStyle, setStudioStyle] = useState<CppStyleSummary | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<WorkspaceDrawer>(() => {
    if (searchParams.get("connected") || searchParams.get("error")) return "social";
    return isValidDrawer(searchParams.get("view"));
  });
  const [autopilotEnabled, setAutopilotEnabled] = useState(false);
  const [publishDraft, setPublishDraft] = useState<{ title: string; videoUrl: string } | null>(null);

  useEffect(() => {
    const connectedProvider = searchParams.get("connected");
    const oauthError = searchParams.get("error");
    if (connectedProvider) {
      toast.success(`Connected ${connectedProvider} account`);
    }
    if (oauthError) {
      toast.error(oauthError);
    }
  }, [searchParams]);

  // One-shot initial check for Autopilot pill status (no background polling loop)
  useEffect(() => {
    backendFetch("/api/automation/status")
      .then((r: Response) => (r.ok ? r.json() : null))
      .then((json: { config?: { enabled?: boolean } } | null) => {
        if (json?.config) setAutopilotEnabled(Boolean(json.config.enabled));
      })
      .catch(() => {});
  }, []);

  // Global keyboard shortcuts matching cpp-3d-styles viewer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (screeningStyle || activeDrawer !== "none" || shortcutsOpen) return;

      if (e.key === "1") atlas.setSurface("globe");
      else if (e.key === "2") atlas.setSurface("bubbles");
      else if (e.key === "3") atlas.setSurface("drift");
      else if (e.key === "4") atlas.setSurface("grid");
      else if (e.key.toLowerCase() === "j") atlas.triggerShuffle();
      else if (e.key === " ") {
        e.preventDefault();
        atlas.setMotionEnabled((v) => !v);
      } else if (e.key === "=" || e.key === "+") {
        setZoom((z) => Math.min(2.6, z * 1.15));
      } else if (e.key === "-") {
        setZoom((z) => Math.max(0.65, z * 0.87));
      } else if (e.key === "0") {
        setZoom(1);
        setResetSignal((s) => s + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [atlas, screeningStyle, activeDrawer, shortcutsOpen]);

  const handleClearFilterKey = useCallback(
    (key: keyof CppFacetFilterState) => {
      atlas.setFilters((prev) => ({
        ...prev,
        [key]: key === "simple" ? false : "",
      }));
    },
    [atlas]
  );

  const handleStepScreening = useCallback(
    (delta: number) => {
      if (!screeningStyle || atlas.filteredItems.length === 0) return;
      const idx = atlas.filteredItems.findIndex((x) => x.number === screeningStyle.number);
      if (idx === -1) return;
      const nextIdx = (idx + delta + atlas.filteredItems.length) % atlas.filteredItems.length;
      setScreeningStyle(atlas.filteredItems[nextIdx]);
    },
    [screeningStyle, atlas.filteredItems]
  );

  const isSpatialSurface = atlas.surface !== "grid" && atlas.filteredItems.length > 0 && !atlas.loading;

  return (
    <div className="relative min-h-dvh w-full bg-[#09090b] text-[#faf8f2]">
      <AtlasHeader
        totalCount={atlas.items.length}
        filteredCount={atlas.filteredItems.length}
        bookmarkCount={atlas.bookmarkSet.size}
        bookmarksOnly={atlas.bookmarksOnly}
        onSelectBookmarksOnly={atlas.setBookmarksOnly}
        query={atlas.query}
        onQueryChange={atlas.setQuery}
        activeFilterCount={atlas.activeFilterCount}
        filtersOpen={filtersOpen}
        onToggleFilters={() => setFiltersOpen((v) => !v)}
        filters={atlas.filters}
        onClearFilterKey={handleClearFilterKey}
        onClearAllFilters={atlas.clearAllFilters}
        pivotStyle={atlas.pivotStyle}
        onClearPivot={atlas.clearPivot}
        surface={atlas.surface}
        onChangeSurface={atlas.setSurface}
        activeDrawer={activeDrawer}
        onOpenDrawer={(d) => {
          setFiltersOpen(false);
          setActiveDrawer(d);
        }}
        autopilotEnabled={autopilotEnabled}
        onExportBookmarks={atlas.exportBookmarksJson}
        onImportBookmarks={async (file) => {
          const total = await atlas.importBookmarksFile(file);
          toast.success(`Restored bookmarks (${total} styles saved)`);
        }}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onResetHome={() => {
          atlas.clearAllFilters();
          atlas.setGroupOrder("number");
          atlas.setSurface("globe");
          setActiveDrawer("none");
          setFiltersOpen(false);
          setZoom(1);
          setResetSignal((s) => s + 1);
        }}
      />

      <AtlasFacets
        open={filtersOpen}
        facets={atlas.facets}
        filters={atlas.filters}
        resultCount={atlas.filteredItems.length}
        onChangeFilter={(key, val) => atlas.setFilters((prev) => ({ ...prev, [key]: val }))}
        onClear={atlas.clearAllFilters}
        onClose={() => setFiltersOpen(false)}
      />

      {atlas.loading ? (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 text-sm text-[#bcbcc2]">
          <Loader2 className="h-6 w-6 animate-spin text-[#ffdb86]" />
          <span>Loading 630 C++ 3D Styles Atlas…</span>
        </div>
      ) : atlas.error ? (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
          <h2 className="font-serif text-2xl text-[#faf8f2]">Unable to reach backend studio</h2>
          <p className="max-w-md text-sm text-[#bcbcc2]">{atlas.error}</p>
          <button
            type="button"
            onClick={() => setActiveDrawer("settings")}
            className="rounded-full bg-[#ffdb86] px-5 py-2 text-xs font-semibold text-[#1a1712]"
          >
            Check Engine &amp; Backend Settings
          </button>
        </div>
      ) : isSpatialSurface ? (
        <AtlasSpatialCanvas
          items={atlas.filteredItems}
          spriteSheet={atlas.spriteSheet}
          surface={atlas.surface === "grid" ? "globe" : atlas.surface}
          groupOrder={atlas.groupOrder}
          motionEnabled={atlas.motionEnabled}
          zoom={zoom}
          resetSignal={resetSignal}
          bookmarkSet={atlas.bookmarkSet}
          onToggleBookmark={atlas.toggleBookmark}
          onSelectStyle={setScreeningStyle}
          onZoomChange={setZoom}
        />
      ) : (
        <AtlasGrid
          items={atlas.filteredItems}
          spriteSheet={atlas.spriteSheet}
          groupOrder={atlas.groupOrder}
          bookmarksOnly={atlas.bookmarksOnly}
          bookmarkSet={atlas.bookmarkSet}
          onToggleBookmark={atlas.toggleBookmark}
          onSelectStyle={setScreeningStyle}
          onResetEmpty={atlas.clearAllFilters}
        />
      )}

      <AtlasDock
        surface={atlas.surface}
        onChangeSurface={atlas.setSurface}
        groupOrder={atlas.groupOrder}
        onChangeGroupOrder={atlas.setGroupOrder}
        onShuffle={atlas.triggerShuffle}
        motionEnabled={atlas.motionEnabled}
        onToggleMotion={() => atlas.setMotionEnabled((v) => !v)}
        onZoomOut={() => setZoom((z) => Math.max(0.65, z * 0.87))}
        onResetZoom={() => {
          setZoom(1);
          setResetSignal((s) => s + 1);
        }}
        onZoomIn={() => setZoom((z) => Math.min(2.6, z * 1.15))}
      />

      <ScreeningModal
        key={screeningStyle?.number ?? "none"}
        style={screeningStyle}
        isBookmarked={screeningStyle ? atlas.bookmarkSet.has(screeningStyle.number) : false}
        compilerAvailable={Boolean(atlas.statusInfo?.compiler_available)}
        onToggleBookmark={atlas.toggleBookmark}
        onClose={() => setScreeningStyle(null)}
        onPrev={() => handleStepScreening(-1)}
        onNext={() => handleStepScreening(1)}
        onUseInStudio={(style) => {
          setStudioStyle(style);
          setScreeningStyle(null);
          setActiveDrawer("create");
        }}
        onFindSimilar={atlas.findSimilar}
      />

      <CreateFilmDrawer
        open={activeDrawer === "create"}
        selectedStyle={studioStyle}
        onClearSelectedStyle={() => setStudioStyle(null)}
        onBrowseAtlasForStyle={() => setActiveDrawer("none")}
        onClose={() => setActiveDrawer("none")}
      />

      <AutopilotDrawer
        open={activeDrawer === "autopilot"}
        selectedStyle={studioStyle}
        onStatusSync={setAutopilotEnabled}
        onClose={() => setActiveDrawer("none")}
      />

      <LibraryDrawer
        open={activeDrawer === "library"}
        onPublishItem={(title, videoUrl) => {
          setPublishDraft({ title, videoUrl });
          setActiveDrawer("social");
        }}
        onClose={() => setActiveDrawer("none")}
      />

      <SocialSettingsDrawer
        key={`${activeDrawer}-${publishDraft?.videoUrl ?? "none"}`}
        mode={activeDrawer === "settings" ? "settings" : "social"}
        open={activeDrawer === "social" || activeDrawer === "settings"}
        publishDraft={publishDraft}
        onClose={() => {
          setPublishDraft(null);
          setActiveDrawer("none");
        }}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
