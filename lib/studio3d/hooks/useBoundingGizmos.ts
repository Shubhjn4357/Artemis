'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { BlueprintBoundingGizmo, TextDecalAnchorGizmo, StudioEngine } from '@/lib/studio3d/engine';
import { EditorMode } from '@/lib/studio3d/types/editorTypes';

/**
 * Manages Blueprint Bounding Box selection cage and on-surface decal anchor gizmos.
 */
export function useBoundingGizmos(
  engineRef: React.RefObject<StudioEngine | null>,
  selectedId: string | null,
  selectedIds: string[],
  objects: unknown[],
  editorMode: EditorMode
) {
  const boxHelpersRef = useRef<THREE.Object3D[]>([]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    boxHelpersRef.current.forEach((bh) => {
      engine.scene.remove(bh);
      if ('dispose' in bh && typeof (bh as { dispose: () => void }).dispose === 'function') {
        (bh as { dispose: () => void }).dispose();
      }
    });
    boxHelpersRef.current = [];

    if (editorMode === 'preview') return;

    const typedObjects = objects as Array<{ id: string; type?: string }>;
    const idsToHighlight = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];

    idsToHighlight.forEach((id) => {
      const mesh = engine.getObject(id);
      if (mesh && mesh.parent) {
        const objCfg = typedObjects.find((o) => o.id === id);
        const gizmo = objCfg?.type === 'text-3d'
          ? new TextDecalAnchorGizmo().attachToTarget(mesh)
          : new BlueprintBoundingGizmo().attachToTarget(mesh);

        engine.scene.add(gizmo);
        boxHelpersRef.current.push(gizmo);
      }
    });
  }, [selectedId, selectedIds, objects, editorMode, engineRef]);
}
