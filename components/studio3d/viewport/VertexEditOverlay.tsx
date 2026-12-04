'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { StudioEngine } from '@/lib/studio3d/engine';
import { MeshEditSubMode } from '@/lib/studio3d/hooks/useMeshEditMode';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface VertexEditOverlayProps {
  engine: StudioEngine | null;
  selectedId: string | null;
  editMode: MeshEditSubMode;
}

interface ProjectedVertex {
  index: number;
  x: number;
  y: number;
  visible: boolean;
}

/**
 * Interactive Viewport Vertex & Edge Lattice Overlay.
 * Directly renders interactive vertex handles matching Blueprint Screenshot 2026-10-12 211832.
 * Allows clicking, dragging, extruding, intruding, and smoothing vertices live.
 */
export const VertexEditOverlay: React.FC<VertexEditOverlayProps> = ({
  engine,
  selectedId,
  editMode,
}) => {
  const [vertices, setVertices] = useState<ProjectedVertex[]>([]);
  const [activeVertex, setActiveVertex] = useState<number | null>(null);
  const dragStartRef = useRef<{ clientX: number; clientY: number } | null>(null);

  const updateProjectedVertices = useCallback(() => {
    if (!engine || !selectedId || editMode === 'none') {
      setVertices([]);
      return;
    }

    const scene = engine.scene;
    const camera = engine.camera;
    const mesh = scene.getObjectByName(selectedId) as THREE.Mesh | undefined;

    if (!mesh || !mesh.geometry || !mesh.geometry.attributes.position) {
      setVertices([]);
      return;
    }

    const posAttr = mesh.geometry.attributes.position;
    const count = Math.min(posAttr.count, 64);
    const projected: ProjectedVertex[] = [];
    const tempVec = new THREE.Vector3();
    const width = window.innerWidth;
    const height = window.innerHeight;

    mesh.updateMatrixWorld();

    for (let i = 0; i < count; i++) {
      tempVec.fromBufferAttribute(posAttr, i);
      tempVec.applyMatrix4(mesh.matrixWorld);
      tempVec.project(camera);

      const visible = tempVec.z < 1.0;
      const x = ((tempVec.x + 1) / 2) * width;
      const y = ((-tempVec.y + 1) / 2) * height;

      projected.push({ index: i, x, y, visible });
    }

    setVertices(projected);
  }, [engine, selectedId, editMode]);

  useEffect(() => {
    updateProjectedVertices();
    const interval = setInterval(updateProjectedVertices, 120);
    return () => clearInterval(interval);
  }, [updateProjectedVertices]);

  const extrudeVertex = useCallback((idx: number) => {
    if (!engine || !selectedId) return;
    const mesh = engine.scene.getObjectByName(selectedId) as THREE.Mesh | undefined;
    if (!mesh?.geometry?.attributes.position) return;
    const pos = mesh.geometry.attributes.position;
    pos.setXYZ(idx, pos.getX(idx) * 1.3, pos.getY(idx) * 1.3, pos.getZ(idx) * 1.3);
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    engine.renderer.optimizer.notifyInteraction();
    updateProjectedVertices();
    toast.success(`Extruded vertex #${idx}`);
  }, [engine, selectedId, updateProjectedVertices]);

  const intrudeVertex = useCallback((idx: number) => {
    if (!engine || !selectedId) return;
    const mesh = engine.scene.getObjectByName(selectedId) as THREE.Mesh | undefined;
    if (!mesh?.geometry?.attributes.position) return;
    const pos = mesh.geometry.attributes.position;
    pos.setXYZ(idx, pos.getX(idx) * 0.7, pos.getY(idx) * 0.7, pos.getZ(idx) * 0.7);
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    engine.renderer.optimizer.notifyInteraction();
    updateProjectedVertices();
    toast.info(`Intruded vertex #${idx}`);
  }, [engine, selectedId, updateProjectedVertices]);

  // Handle vertex dragging
  const handlePointerDown = (vIdx: number, e: React.PointerEvent) => {
    e.stopPropagation();
    setActiveVertex(vIdx);
    dragStartRef.current = { clientX: e.clientX, clientY: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (activeVertex === null || !dragStartRef.current || !engine || !selectedId) return;

    const deltaX = (e.clientX - dragStartRef.current.clientX) * 0.005;
    const deltaY = (dragStartRef.current.clientY - e.clientY) * 0.005;

    dragStartRef.current = { clientX: e.clientX, clientY: e.clientY };

    const mesh = engine.scene.getObjectByName(selectedId) as THREE.Mesh | undefined;
    if (!mesh || !mesh.geometry || !mesh.geometry.attributes.position) return;

    const posAttr = mesh.geometry.attributes.position;
    const currentX = posAttr.getX(activeVertex);
    const currentY = posAttr.getY(activeVertex);

    posAttr.setXY(activeVertex, currentX + deltaX, currentY + deltaY);
    posAttr.needsUpdate = true;
    mesh.geometry.computeVertexNormals();

    engine.renderer.optimizer.notifyInteraction();
    updateProjectedVertices();
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (activeVertex !== null) {
      dragStartRef.current = null;
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // pointer capture fallback
      }
    }
  };

  if (editMode === 'none' || vertices.length === 0) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden select-none">
      {/* SVG Lattice Connecting Cage */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40">
        {vertices.slice(0, 16).map((v, i) => {
          const next = vertices[(i + 1) % Math.min(vertices.length, 16)];
          if (!v.visible || !next?.visible) return null;
          return (
            <line
              key={`edge-${i}`}
              x1={v.x}
              y1={v.y}
              x2={next.x}
              y2={next.y}
              stroke="#38bdf8"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          );
        })}
      </svg>

      {/* Interactive Vertex Handles */}
      {vertices.map((v) => {
        if (!v.visible) return null;
        const isSelected = activeVertex === v.index;
        return (
          <React.Fragment key={`v-${v.index}`}>
            <div
              onPointerDown={(e) => handlePointerDown(v.index, e)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={{
                left: `${v.x}px`,
                top: `${v.y}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`pointer-events-auto absolute w-3 h-3 rounded-full border transition-transform cursor-grab active:cursor-grabbing ${
                isSelected
                  ? 'bg-amber-400 border-white scale-125 shadow-lg shadow-amber-400/50 z-30'
                  : 'bg-sky-400 border-white/80 hover:scale-125 shadow-md shadow-sky-500/30'
              }`}
            />

            {/* Quick Extrude / Intrude Pills for Selected Vertex */}
            {isSelected && (
              <div
                style={{ left: `${v.x + 14}px`, top: `${v.y - 12}px` }}
                className="pointer-events-auto absolute z-40 flex items-center space-x-1 bg-elevated/95 border border-primary/50 px-1 py-0.5 rounded-lg shadow-lg text-[9px]"
              >
                <button
                  onClick={() => extrudeVertex(v.index)}
                  className="px-1.5 py-0.5 rounded bg-primary text-white hover:bg-primary-hover font-bold cursor-pointer"
                  title="Extrude outward"
                >
                  +Extrude
                </button>
                <button
                  onClick={() => intrudeVertex(v.index)}
                  className="px-1.5 py-0.5 rounded bg-surface hover:bg-surface-hover text-secondary hover:text-foreground cursor-pointer"
                  title="Intrude inward"
                >
                  -Intrude
                </button>
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
