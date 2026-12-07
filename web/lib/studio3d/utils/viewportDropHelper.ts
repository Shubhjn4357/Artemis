import * as THREE from 'three';
import { GeometryType, Vec3, MaterialConfig } from '@/lib/studio3d/engine';

export interface ViewportDropCallbacks {
  onDropObject?: (type: GeometryType, pos: Vec3) => void;
  onApplyMaterial?: (meshId: string, material: MaterialConfig) => void;
}

/**
 * Calculates 3D intersection coordinates for dropped primitives or materials.
 */
export function handleViewportDrop(
  e: React.DragEvent,
  container: HTMLElement | null,
  camera: THREE.Camera | null,
  raycastMeshFn: ((clientX: number, clientY: number) => string | null) | undefined,
  callbacks: ViewportDropCallbacks
): void {
  e.preventDefault();

  // 1. Check for Material Asset payload
  try {
    const rawJson = e.dataTransfer.getData('application/json');
    if (rawJson) {
      const data = JSON.parse(rawJson);
      if (data && data.type === 'material' && data.material && callbacks.onApplyMaterial) {
        // Raycast to find mesh under cursor
        const hitMeshId = raycastMeshFn ? raycastMeshFn(e.clientX, e.clientY) : null;
        if (hitMeshId) {
          callbacks.onApplyMaterial(hitMeshId, data.material);
          return;
        }
      }
    }
  } catch (err) {
    console.warn('Non-JSON drag payload:', err);
  }

  // 2. Check for Primitive Mesh Type payload
  const type = e.dataTransfer.getData('text/plain') as GeometryType;
  if (!type || !callbacks.onDropObject) return;

  if (!camera || !container) {
    callbacks.onDropObject(type, [0, 1, 0]);
    return;
  }

  const rect = container.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(x, y), camera);

  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const target = new THREE.Vector3();
  const hit = raycaster.ray.intersectPlane(plane, target);
  if (hit) {
    callbacks.onDropObject(type, [Number(target.x.toFixed(2)), 1, Number(target.z.toFixed(2))]);
  } else {
    callbacks.onDropObject(type, [0, 1, 0]);
  }
}
