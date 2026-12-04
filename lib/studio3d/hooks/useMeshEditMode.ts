'use client';

import { useState, useCallback } from 'react';

export type MeshEditSubMode = 'none' | 'object' | 'vertex' | 'edge' | 'face';

export interface UseMeshEditModeReturn {
  editMode: MeshEditSubMode;
  setEditMode: (mode: MeshEditSubMode) => void;
  activeVertexIndex: number | null;
  setActiveVertexIndex: (index: number | null) => void;
  subdivisionLevel: number;
  setSubdivisionLevel: (level: number) => void;
  isEditingMesh: boolean;
  enterMeshEdit: () => void;
  exitMeshEdit: () => void;
}

/**
 * Hook to manage Blueprint Smooth & Edit (Vertex/Edge/Face) sub-object modeling mode.
 * Matches Blueprint Screenshot 2026-10-12 211832.
 */
export function useMeshEditMode(): UseMeshEditModeReturn {
  const [editMode, setEditMode] = useState<MeshEditSubMode>('none');
  const [activeVertexIndex, setActiveVertexIndex] = useState<number | null>(null);
  const [subdivisionLevel, setSubdivisionLevel] = useState<number>(1);

  const enterMeshEdit = useCallback(() => {
    setEditMode('vertex');
    setActiveVertexIndex(null);
  }, []);

  const exitMeshEdit = useCallback(() => {
    setEditMode('none');
    setActiveVertexIndex(null);
  }, []);

  return {
    editMode,
    setEditMode,
    activeVertexIndex,
    setActiveVertexIndex,
    subdivisionLevel,
    setSubdivisionLevel,
    isEditingMesh: editMode !== 'none',
    enterMeshEdit,
    exitMeshEdit,
  };
}
