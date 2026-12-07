'use client';

import { useState } from 'react';
import {
  EditorMode,
  EditorStats,
  EnvironmentPhysicsConfig,
  GridPlane,
  SnappingMode,
  TransformGizmoMode,
  ViewportShadingMode,
} from '@/lib/studio3d/types/editorTypes';
import { DEFAULT_PHYSICS } from '@/lib/studio3d/lib/editorStorageUtils';

/**
 * Manages viewport UI parameters: transform mode, shading mode, snapping, grid plane, and stats.
 */
export function useEditorUIState() {
  const [transformMode, setTransformMode] = useState<TransformGizmoMode>('translate');
  const [shadingMode, setShadingMode] = useState<ViewportShadingMode>('material');
  const [editorMode, setEditorMode] = useState<EditorMode>('edit');
  const [gridPlane, setGridPlane] = useState<GridPlane>('floor-xz');
  const [snappingMode, setSnappingMode] = useState<SnappingMode>('off');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [projectName, setProjectName] = useState<string>('Component Donuts - Copy');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [stats, setStats] = useState<EditorStats>({ fps: 60, triangles: 0, drawCalls: 0 });
  const [physicsConfig, setPhysicsConfig] = useState<EnvironmentPhysicsConfig>(DEFAULT_PHYSICS);

  return {
    transformMode,
    setTransformMode,
    shadingMode,
    setShadingMode,
    editorMode,
    setEditorMode,
    gridPlane,
    setGridPlane,
    snappingMode,
    setSnappingMode,
    zoomLevel,
    setZoomLevel,
    projectName,
    setProjectName,
    isPlaying,
    setIsPlaying,
    exportModalOpen,
    setExportModalOpen,
    stats,
    setStats,
    physicsConfig,
    setPhysicsConfig,
  };
}
