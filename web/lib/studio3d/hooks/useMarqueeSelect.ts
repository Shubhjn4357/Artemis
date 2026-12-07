'use client';

import { useState, useRef } from 'react';
import * as THREE from 'three';
import { SceneObjectConfig } from '@/lib/studio3d/engine';

interface MarqueeState {
  active: boolean;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

/**
 * Hook managing 2D marquee drag box selection projecting onto 3D scene objects.
 */
export function useMarqueeSelect(
  objects: SceneObjectConfig[],
  cameraGetter: () => THREE.Camera | null,
  containerRef: React.RefObject<HTMLDivElement | null>,
  onSelectMultiple?: (ids: string[]) => void
) {
  const [marquee, setMarquee] = useState<MarqueeState>({
    active: false,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
  });

  const isMouseDownRef = useRef(false);
  const startPosRef = useRef({ x: 0, y: 0 });

  const startDrag = (e: React.PointerEvent) => {
    // Left click with shift or in select mode
    if (e.button !== 0) return;
    isMouseDownRef.current = true;
    startPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const updateDrag = (e: React.PointerEvent) => {
    if (!isMouseDownRef.current) return;
    const dist = Math.hypot(e.clientX - startPosRef.current.x, e.clientY - startPosRef.current.y);
    if (dist > 8) {
      setMarquee({
        active: true,
        startX: startPosRef.current.x,
        startY: startPosRef.current.y,
        currentX: e.clientX,
        currentY: e.clientY,
      });
    }
  };

  const endDrag = (e: React.PointerEvent) => {
    isMouseDownRef.current = false;
    if (!marquee.active) return;

    setMarquee((prev) => ({ ...prev, active: false }));
    const camera = cameraGetter();
    const container = containerRef.current;
    if (!camera || !container || !onSelectMultiple) return;

    const rect = container.getBoundingClientRect();
    const minX = Math.min(marquee.startX, e.clientX);
    const maxX = Math.max(marquee.startX, e.clientX);
    const minY = Math.min(marquee.startY, e.clientY);
    const maxY = Math.max(marquee.startY, e.clientY);

    const selected: string[] = [];

    for (const obj of objects) {
      const pos = new THREE.Vector3(...obj.position);
      const screenPos = pos.project(camera);

      // Check if behind camera
      if (screenPos.z < -1 || screenPos.z > 1) continue;

      const px = ((screenPos.x + 1) / 2) * rect.width + rect.left;
      const py = ((-screenPos.y + 1) / 2) * rect.height + rect.top;

      if (px >= minX && px <= maxX && py >= minY && py <= maxY) {
        selected.push(obj.id);
      }
    }

    if (selected.length > 0) {
      onSelectMultiple(selected);
    }
  };

  return {
    marquee,
    startDrag,
    updateDrag,
    endDrag,
  };
}
