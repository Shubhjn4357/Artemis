"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Play, Pause, Sparkles, Wand2, Download, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadGLTFScene, GeometryType, StudioEngine, Vec3 } from "@/lib/studio3d/engine";
import { useEditorState } from "@/lib/studio3d/hooks/useEditorStore";
import { EditorViewport } from "@/components/studio3d/viewport/EditorViewport";
import { SplineRightSidebar } from "@/components/studio3d/sidebar/SplineRightSidebar";
import { AnimationTimelinePanel } from "@/components/studio3d/timeline/AnimationTimelinePanel";
import { AssetPreviewCard, StudioAssetCardItem, StudioAssetCategory } from "./AssetPreviewCard";
import { AssetDiscoveryDrawer } from "./AssetDiscoveryDrawer";
import { CameraRigControls } from "./CameraRigControls";
import { FormaModelerPanel } from "./FormaModelerPanel";
import { CameraAspectMode, ReelCameraOverlay } from "./ReelCameraOverlay";
import { STUDIO_ASSET_CATALOG } from "./studioAssetCatalog";

interface EngineStatus {
  id: string;
  display_name: string;
  available: boolean;
}

interface QaGate {
  gate: string;
  name: string;
  status: string;
}

/**
 * Unified Universal Agentic Video Studio (UAVS-001) + Full 3D World Studio.
 * Renders the full 3D world with live Reel (9:16) camera framing, drag-and-drop asset/PBR cards,
 * and backend orchestration via `/api/universal-studio/*`.
 */
export function UniversalStudioWorkspace() {
  const {
    sceneConfig,
    selectedId,
    selectedIds,
    selectedObject,
    transformMode,
    shadingMode,
    editorMode,
    gridPlane,
    snappingMode,
    isPlaying,
    physicsConfig,
    setSelectedId,
    selectMultiple,
    setShadingMode,
    setGridPlane,
    setSnappingMode,
    setIsPlaying,
    setPhysicsConfig,
    addObject,
    removeObject,
    duplicateObject,
    toggleVisibility,
    updateTransform,
    updateMaterial,
    updateGeometry,
    updateObjectPhysics,
    updateModifiers,
    updateStates,
    updateEvents,
    updateEnvironment,
    updateCamera,
    addLight,
    removeLight,
    updateLight,
    setStats,
  } = useEditorState();

  const [prompt, setPrompt] = useState(
    "Create a 60-second cinematic 3D + 2D hybrid explainer about how black holes bend time",
  );
  const [selectedEngine, setSelectedEngine] = useState("auto");
  const [aspectMode, setAspectMode] = useState<CameraAspectMode>("9:16");
  const [showFrameGuide, setShowFrameGuide] = useState(true);
  const [assetFilter, setAssetFilter] = useState<"all" | StudioAssetCategory>("all");
  const [timelineScrubTime, setTimelineScrubTime] = useState(0);
  const [activeEngine, setActiveEngine] = useState<StudioEngine | null>(null);
  const [engines, setEngines] = useState<EngineStatus[]>([]);
  const [qaGates, setQaGates] = useState<QaGate[]>([]);
  const [qaScore, setQaScore] = useState<number | null>(null);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [formaOpen, setFormaOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/universal-studio/engines")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.engines) setEngines(d.engines);
      })
      .catch(() => {});
  }, []);

  const filteredAssets = useMemo(
    () => (assetFilter === "all" ? STUDIO_ASSET_CATALOG : STUDIO_ASSET_CATALOG.filter((a) => a.category === assetFilter)),
    [assetFilter],
  );

  const handleAssetSelect = useCallback(
    (item: StudioAssetCardItem) => {
      if (item.category === "world" && item.environmentPreset) {
        updateEnvironment({
          background: item.environmentPreset.skyColor,
          fogColor: item.environmentPreset.fogColor,
        });
        toast.success(`Applied world preset: ${item.name}`);
        return;
      }
      if (item.category === "material") {
        if (!selectedId) {
          toast.info("Select a 3D object or drag the PBR material directly onto any mesh.");
          return;
        }
        updateMaterial(selectedId, {
          color: item.color,
          roughness: item.roughness ?? 0.3,
          metalness: item.metalness ?? 0.2,
        });
        toast.success(`Applied ${item.name} material`);
        return;
      }
      if (item.geometryType) {
        addObject(item.geometryType as GeometryType, item.name, [0, 1, 0]);
        toast.success(`Spawned ${item.name} in 3D world`);
      }
    },
    [addObject, selectedId, updateEnvironment, updateMaterial],
  );

  const handleDropObject = useCallback(
    (type: GeometryType, pos: Vec3) => {
      addObject(type, `${type.toUpperCase()} Asset`, pos);
      toast.success(`Dropped ${type} into 3D world`);
    },
    [addObject],
  );

  const runStudioBackend = async (endpoint: "plan" | "produce") => {
    if (!prompt.trim()) return;
    setBusy(true);
    try {
      const platform = aspectMode === "16:9" ? "youtube" : aspectMode === "1:1" ? "square" : "youtube_shorts";
      const res = await fetch(`/api/universal-studio/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          platform,
          preferred_engine: selectedEngine,
          allow_render: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Studio backend failed");

      const bg = data?.visual_identity?.color_tokens?.background;
      if (bg) updateEnvironment({ background: bg });
      if (data?.quality_report?.gates) setQaGates(data.quality_report.gates);
      if (typeof data?.quality_report?.score === "number") setQaScore(data.quality_report.score);
      toast.success(
        `${endpoint === "plan" ? "Planned" : "Produced"} via ${data?.creative_brief?.selected_engine || "studio"} (${data?.storyboard?.scenes?.length || 0} scenes)`,
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Studio request failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground">
      {/* Top Studio Director Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card/95 px-3 py-2 backdrop-blur">
        <Link
          href="/"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
          title="Back to Studio"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Studio</span>
        </Link>
        <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-primary">
          <Sparkles className="h-4 w-4" />
          <span className="hidden sm:inline">3D STUDIO</span>
        </div>
        <Input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe a 3D scene or video story..."
          className="h-8 min-w-0 flex-1 text-xs sm:min-w-[220px]"
        />
        <select
          aria-label="Preferred 3D engine"
          value={selectedEngine}
          onChange={(e) => setSelectedEngine(e.target.value)}
          className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
        >
          <option value="auto">Engine: Auto</option>
          {engines.map((e) => (
            <option key={e.id} value={e.id}>
              {e.display_name} {e.available ? "✓" : "(setup)"}
            </option>
          ))}
        </select>
        <Button
          type="button"
          size="sm"
          disabled={busy}
          onClick={() => runStudioBackend("plan")}
          className="h-8 gap-1.5 text-xs"
        >
          <Wand2 className="h-3.5 w-3.5" />
          Plan
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={busy}
          onClick={() => runStudioBackend("produce")}
          className="h-8 gap-1.5 text-xs"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Produce
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setIsPlaying(!isPlaying)}
          className="h-8 gap-1 text-xs"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{isPlaying ? "Pause" : "Play"}</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => activeEngine && downloadGLTFScene(activeEngine.scene, "studio-world")}
          className="h-8 gap-1 text-xs"
          title="Export 3D World as GLTF"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">GLTF</span>
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => setLeftOpen((v) => !v)}
          className="h-8 w-8"
          aria-label="Toggle Asset & Material Dock"
          title="Toggle Asset & Material Dock"
        >
          {leftOpen ? <PanelLeftClose className="h-3.5 w-3.5" /> : <PanelLeftOpen className="h-3.5 w-3.5" />}
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => setRightOpen((v) => !v)}
          className="h-8 w-8"
          aria-label="Toggle 3D Inspector"
          title="Toggle 3D Inspector"
        >
          {rightOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={formaOpen ? "default" : "outline"}
          onClick={() => setFormaOpen((v) => !v)}
          className="h-8 px-2.5 text-xs"
          title="Toggle Forma 3D B-rep CAD Modeler"
        >
          Forma CAD
        </Button>
        {qaGates.length > 0 && (
          <div className="flex items-center gap-1">
            {qaScore !== null && (
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                {qaScore.toFixed(1)}/10
              </span>
            )}
            {qaGates.map((g) => (
              <span
                key={g.gate}
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  g.status === "PASS" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {g.gate}:{g.status}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Main 3-Column Collapsible Studio Workspace (overlay sheets on < lg, docked on >= lg) */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {leftOpen && (
          <aside className="fixed inset-x-0 bottom-0 z-30 flex max-h-[70dvh] flex-col rounded-t-2xl border-t border-border bg-card shadow-2xl lg:static lg:max-h-none lg:w-64 lg:shrink-0 lg:rounded-none lg:border-t-0 lg:border-r lg:shadow-none">
            <div className="flex items-center justify-between gap-1 border-b border-border p-2">
              <div className="flex flex-wrap gap-1">
                {(["all", "character", "prop", "material", "world"] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setAssetFilter(cat)}
                    className={`rounded-md px-2 py-1 text-[10px] font-semibold uppercase ${
                      assetFilter === cat ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-label="Close assets panel"
                onClick={() => setLeftOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent lg:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid flex-1 grid-cols-2 content-start gap-2 overflow-y-auto p-2">
              {filteredAssets.map((item) => (
                <AssetPreviewCard key={item.id} item={item} onSelect={handleAssetSelect} />
              ))}
            </div>
            <AssetDiscoveryDrawer />
          </aside>
        )}

        {/* Center Full 3D World Viewport + Camera Rig + Reel Camera Safe Frame + Collapsible Timeline */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            <EditorViewport
              sceneConfig={sceneConfig}
              selectedId={selectedId}
              selectedIds={selectedIds}
              transformMode={transformMode}
              shadingMode={shadingMode}
              onChangeShadingMode={setShadingMode}
              editorMode={editorMode}
              isPlaying={isPlaying}
              physicsConfig={physicsConfig}
              timelineScrubTime={timelineScrubTime}
              onEngineReady={setActiveEngine}
              onSelectObject={setSelectedId}
              onSelectMultiple={selectMultiple}
              onUpdateTransform={updateTransform}
              onUpdateMaterial={updateMaterial}
              onUpdateStats={setStats}
              onDropObject={handleDropObject}
            />
            <CameraRigControls
              camera={sceneConfig.camera}
              objects={sceneConfig.objects}
              selectedId={selectedId}
              onUpdateCamera={updateCamera}
              onMoveObject={(id, pos) => updateTransform(id, pos)}
            />
            <ReelCameraOverlay
              aspect={aspectMode}
              onChangeAspect={setAspectMode}
              fps={30}
              currentTimeSec={timelineScrubTime}
              showFrameGuide={showFrameGuide}
              onToggleFrameGuide={() => setShowFrameGuide((v) => !v)}
            />
          </div>
          <div className={`${timelineOpen ? "h-44" : "h-9"} border-t border-border bg-card transition-all`}>
            <AnimationTimelinePanel
              isOpen={timelineOpen}
              onToggleOpen={() => setTimelineOpen((v) => !v)}
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying(!isPlaying)}
              selectedObject={selectedObject}
              onScrubTime={setTimelineScrubTime}
            />
          </div>
        </div>

        {rightOpen && (
          <div className="fixed inset-x-0 bottom-0 z-30 max-h-[70dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-card shadow-2xl lg:static lg:max-h-none lg:w-72 lg:shrink-0 lg:rounded-none lg:border-t-0 lg:border-l lg:shadow-none">
            <div className="flex items-center justify-between border-b border-border px-3 py-2 lg:hidden">
              <span className="text-xs font-semibold">Inspector</span>
              <button
                type="button"
                aria-label="Close inspector"
                onClick={() => setRightOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          <SplineRightSidebar
            selectedObject={selectedObject}
            selectedId={selectedId}
            selectedIds={selectedIds}
            allObjects={sceneConfig.objects}
            environment={sceneConfig.environment}
            lights={sceneConfig.lights}
            camera={sceneConfig.camera}
            physicsConfig={physicsConfig}
            gridPlane={gridPlane}
            snappingMode={snappingMode}
            onUpdateTransform={updateTransform}
            onUpdateMaterial={updateMaterial}
            onUpdateGeometry={updateGeometry}
            onUpdateObjectPhysics={updateObjectPhysics}
            onUpdateModifiers={updateModifiers}
            onUpdateEnvironment={updateEnvironment}
            onUpdatePhysics={(partial) => setPhysicsConfig((prev) => ({ ...prev, ...partial }))}
            onChangeGridPlane={setGridPlane}
            onChangeSnappingMode={setSnappingMode}
            onUpdateLight={updateLight}
            onAddLight={addLight}
            onRemoveLight={removeLight}
            onDuplicateObject={duplicateObject}
            onDeleteObject={removeObject}
            onToggleVisibility={toggleVisibility}
            onUpdateStates={updateStates}
            onUpdateEvents={updateEvents}
          />
          </div>
        )}

        {formaOpen && (
          <div className="fixed inset-x-0 bottom-0 z-30 max-h-[72dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-card p-2 shadow-2xl lg:static lg:max-h-none lg:w-96 lg:shrink-0 lg:rounded-none lg:border-t-0 lg:border-l lg:shadow-none">
            <div className="mb-1 flex items-center justify-between px-1 lg:hidden">
              <span className="text-xs font-semibold">Forma CAD</span>
              <button
                type="button"
                aria-label="Close Forma CAD"
                onClick={() => setFormaOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <FormaModelerPanel />
          </div>
        )}
      </div>
    </div>
  );
}
