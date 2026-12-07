import * as THREE from 'three';
import { LightManager } from './lightManager';

/**
 * Performs raycasting against meshes and light gizmos to resolve clicked object ID.
 */
export function raycastScene(
  clientX: number,
  clientY: number,
  container: HTMLElement,
  camera: THREE.PerspectiveCamera,
  raycaster: THREE.Raycaster,
  mouse: THREE.Vector2,
  meshMap: Map<string, THREE.Mesh>,
  lightManager: LightManager
): string | null {
  const rect = container.getBoundingClientRect();
  mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const pickables: THREE.Object3D[] = [...meshMap.values(), ...lightManager.getHelpers()];
  const intersects = raycaster.intersectObjects(pickables, true);
  if (intersects.length > 0) {
    let curr: THREE.Object3D | null = intersects[0].object;
    while (curr && !curr.name && curr.parent) curr = curr.parent;
    return curr?.name || null;
  }
  return null;
}
