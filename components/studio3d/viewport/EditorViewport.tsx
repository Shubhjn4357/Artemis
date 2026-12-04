'use client';

import { GeometryType, MaterialConfig, StudioEngine, StudioSceneConfig, Vec3 } from '@/lib/studio3d/engine';
import { useMarqueeSelect } from '@/lib/studio3d/hooks/useMarqueeSelect';
import { useBoundingGizmos } from '@/lib/studio3d/hooks/useBoundingGizmos';
import { toast } from '@/lib/studio3d/hooks/useToast';
import { useViewportEngine } from '@/lib/studio3d/hooks/useViewportEngine';
import { EditorMode, EditorStats, EnvironmentPhysicsConfig, TransformGizmoMode, ViewportShadingMode } from '@/lib/studio3d/types/editorTypes';
import { handleViewportDrop } from '@/lib/studio3d/utils/viewportDropHelper';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ViewportGizmoOverlay } from './ViewportGizmoOverlay';

interface EditorViewportProps {
  sceneConfig: StudioSceneConfig;
  selectedId: string | null;
  selectedIds?: string[];
  transformMode: TransformGizmoMode;
  shadingMode?: ViewportShadingMode;
  onChangeShadingMode?: (mode: ViewportShadingMode) => void;
  editorMode?: EditorMode;
  isPlaying: boolean;
  physicsConfig?: EnvironmentPhysicsConfig;
  focusTrigger?: number;
  timelineScrubTime?: number;
  onEngineReady?: (engine: StudioEngine) => void;
  onSelectObject: (id: string | null) => void;
  onSelectMultiple?: (ids: string[]) => void;
  onUpdateTransform: (id: string, pos?: Vec3, rot?: Vec3, scale?: Vec3) => void;
  onUpdateMaterial?: (id: string, mat: Partial<MaterialConfig>) => void;
  onUpdateStats: (stats: EditorStats) => void;
  onDropObject?: (type: GeometryType, pos: Vec3) => void;
}

/**
 * Interactive 3D Canvas Viewport with OrbitControls, TransformControls gizmo,
 * ViewHelper orientation compass, live material drop, multi-selection marquee,
 * and live viewport shading modes.
 */
export const EditorViewport: React.FC<EditorViewportProps> = ({
  sceneConfig,
  selectedId,
  selectedIds = [],
  transformMode,
  shadingMode = 'material',
  onChangeShadingMode,
  editorMode = 'edit',
  isPlaying,
  physicsConfig,
  focusTrigger,
  timelineScrubTime,
  onEngineReady,
  onSelectObject,
  onSelectMultiple,
  onUpdateTransform,
  onUpdateMaterial,
  onUpdateStats,
  onDropObject,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerDownPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [coordSpace, setCoordSpace] = useState<'world' | 'local'>('world');
  const [snapEnabled, setSnapEnabled] = useState(false);
  const [activeCam, setActiveCam] = useState<'perspective' | 'iso' | 'top' | 'front'>('perspective');

  const { engineRef, orbitControlsRef, transformControlsRef, viewHelperRef, isDraggingGizmoRef } =
    useViewportEngine({
      containerRef,
      sceneConfig,
      selectedId,
      transformMode,
      coordSpace,
      snapEnabled,
      isPlaying,
      physicsConfig,
      onUpdateTransform,
      onUpdateStats,
      onEngineReady,
    });

  useEffect(() => {
    if (timelineScrubTime !== undefined && engineRef.current) {
      engineRef.current.scrubAnimation(timelineScrubTime);
    }
  }, [timelineScrubTime, engineRef]);

  const { marquee, startDrag, updateDrag, endDrag } = useMarqueeSelect(
    sceneConfig.objects,
    () => engineRef.current?.camera ?? null,
    containerRef,
    onSelectMultiple
  );

  useEffect(() => {
    const handleResize = () => engineRef.current?.resize(containerRef.current?.clientWidth, containerRef.current?.clientHeight);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [engineRef]);

  // Selection Box Outline Helpers matching Blueprint Screenshot 2026-10-12 211751
  useBoundingGizmos(engineRef, selectedId, selectedIds, sceneConfig.objects, editorMode);

  // Live Shading Mode Synchronization
  useEffect(() => {
    if (engineRef.current && shadingMode) {
      engineRef.current.setShadingMode(shadingMode);
    }
  }, [shadingMode, engineRef]);

  // Sync scene changes and trigger immediate live render
  useEffect(() => {
    const engine = engineRef.current;
    const transform = transformControlsRef.current;
    if (!engine) return;

    engine.setEnvironment(sceneConfig.environment);
    if (sceneConfig.lights) engine.setLights(sceneConfig.lights);
    engine.setHelpersVisible(editorMode !== 'preview');
    if (shadingMode) engine.setShadingMode(shadingMode);

    if (engine.gridHelper) {
      engine.gridHelper.visible = editorMode === 'preview' ? false : !!sceneConfig.environment.gridVisible;
    }

    const activeIds = new Set(sceneConfig.objects.map((o) => o.id));
    for (const meshId of engine.getAllMeshIds()) {
      if (!activeIds.has(meshId)) {
        if (transform?.object && transform.object.name === meshId) {
          transform.detach();
        }
        engine.removeMesh(meshId);
      }
    }

    for (const obj of sceneConfig.objects) {
      const existing = engine.getMesh(obj.id);
      if (!existing) {
        engine.addMesh(obj);
      } else {
        engine.updateTransform(obj.id, obj.position, obj.rotation, obj.scale);
        engine.updateMaterial(obj.id, obj.material);
        engine.updateGeometry(obj.id, obj.geometry);
        engine.updateModifiers(obj.id, obj.modifiers || []);
        engine.updateAnimations(obj.id, obj.animations);
        engine.updateVisibility(obj.id, obj.visible);
        if (obj.physics) engine.updatePhysics(obj.id, obj.physics);
      }
    }
    engine.requestRender(5);
  }, [sceneConfig, editorMode, shadingMode, engineRef, transformControlsRef]);

  // Sync transform controls attachment with strict scene-graph parent guard
  useEffect(() => {
    if (isDraggingGizmoRef.current) return;
    const engine = engineRef.current;
    const transform = transformControlsRef.current;
    if (!engine || !transform) return;

    const helper = transform.getHelper();
    if (editorMode === 'preview') {
      transform.detach();
      transform.enabled = false;
      helper.visible = false;
      return;
    }

    const isLocked = selectedId ? sceneConfig.objects.find((o) => o.id === selectedId)?.locked : false;
    const obj = selectedId ? engine.getObject(selectedId) : null;
    const canAttach = obj && obj.parent && !(obj instanceof THREE.AmbientLight) && !isLocked;

    if (canAttach) {
      if (transform.object !== obj) transform.attach(obj);
      transform.enabled = true;
      helper.visible = true;
    } else {
      transform.detach();
      transform.enabled = false;
      helper.visible = false;
    }
  }, [selectedId, sceneConfig.objects, editorMode, engineRef, transformControlsRef, isDraggingGizmoRef]);

  // Focus selected mesh
  const focusOnSelected = useCallback(() => {
    const engine = engineRef.current;
    const orbit = orbitControlsRef.current;
    if (!engine || !orbit || !selectedId) return;

    const mesh = engine.getObject(selectedId);
    if (!mesh) return;

    const box = new THREE.Box3().setFromObject(mesh);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 1);

    orbit.target.copy(center);
    engine.camera.position.set(center.x, center.y + maxDim * 0.8, center.z + maxDim * 2.2);
    orbit.update();
    engine.requestRender(5);
  }, [selectedId, engineRef, orbitControlsRef]);

  useEffect(() => {
    if (focusTrigger && focusTrigger > 0) focusOnSelected();
  }, [focusTrigger, focusOnSelected]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
    if (viewHelperRef.current && viewHelperRef.current.handleClick(e.nativeEvent)) return;
    if (e.shiftKey) {
      if (orbitControlsRef.current) orbitControlsRef.current.enabled = false;
      startDrag(e);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (orbitControlsRef.current) orbitControlsRef.current.enabled = true;
    if (marquee.active) {
      endDrag(e);
      return;
    }

    const dist = Math.hypot(e.clientX - pointerDownPos.current.x, e.clientY - pointerDownPos.current.y);
    if (dist < 6 && engineRef.current) {
      const hitId = engineRef.current.raycast(e.clientX, e.clientY);
      if (e.shiftKey) {
        if (hitId) {
          const current = selectedIds.includes(hitId)
            ? selectedIds.filter((id) => id !== hitId)
            : [...selectedIds, hitId];
          onSelectMultiple?.(current);
        }
      } else {
        onSelectObject(hitId);
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    handleViewportDrop(
      e,
      containerRef.current,
      engineRef.current?.camera ?? null,
      (x, y) => engineRef.current?.raycast(x, y) ?? null,
      {
        onDropObject,
        onApplyMaterial: (meshId, mat) => onUpdateMaterial?.(meshId, mat),
      }
    );
  };

  const rect = containerRef.current?.getBoundingClientRect();

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
      onDrop={handleDrop}
      className="relative w-full h-full flex-1 overflow-hidden select-none p-2 bg-surface"
    >
      {/* Inset Rounded Canvas Frame */}
      <div className="relative w-full h-full rounded-2xl overflow-hidden border border-card-border/60 shadow-2xl bg-black">
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={(e) => (marquee.active || e.shiftKey) && updateDrag(e)}
          onPointerUp={handlePointerUp}
          className="w-full h-full cursor-grab active:cursor-grabbing"
        />

        {/* 2D Marquee Multi-Select Drag Box */}
        {editorMode !== 'preview' && marquee.active && rect && (
          <div
            className="absolute border border-primary bg-primary/15 rounded pointer-events-none z-20"
            style={{
              left: Math.min(marquee.startX, marquee.currentX) - rect.left,
              top: Math.min(marquee.startY, marquee.currentY) - rect.top,
              width: Math.abs(marquee.currentX - marquee.startX),
              height: Math.abs(marquee.currentY - marquee.startY),
            }}
          />
        )}

        {editorMode !== 'preview' && (
          <ViewportGizmoOverlay
            coordSpace={coordSpace} onToggleCoordSpace={() => setCoordSpace((p) => (p === 'world' ? 'local' : 'world'))}
            snapEnabled={snapEnabled} onToggleSnap={() => setSnapEnabled((p) => (toast.info(!p ? 'Snap enabled' : 'Snap disabled'), !p))}
            activeCam={activeCam} onChangeCam={setActiveCam} transformMode={transformMode}
            shadingMode={shadingMode} onChangeShadingMode={onChangeShadingMode}
            onFocusSelected={focusOnSelected}
          />
        )}
      </div>
    </div>
  );
};
