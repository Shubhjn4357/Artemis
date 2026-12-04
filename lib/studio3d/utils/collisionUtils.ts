import { SceneObjectConfig } from '@/lib/studio3d/engine';
import { CollisionPair } from '@/lib/studio3d/types/editorTypes';

/**
 * Calculates axis-aligned bounding box (AABB) collisions between scene objects
 */
export function checkSceneCollisions(objects: SceneObjectConfig[]): CollisionPair[] {
  const collisions: CollisionPair[] = [];

  for (let i = 0; i < objects.length; i++) {
    for (let j = i + 1; j < objects.length; j++) {
      const a = objects[i];
      const b = objects[j];
      if (!a.visible || !b.visible) continue;

      // Approximate half-extents from scale
      const halfA = [a.scale[0] * 0.5, a.scale[1] * 0.5, a.scale[2] * 0.5];
      const halfB = [b.scale[0] * 0.5, b.scale[1] * 0.5, b.scale[2] * 0.5];

      const xOverlap = Math.abs(a.position[0] - b.position[0]) <= halfA[0] + halfB[0];
      const yOverlap = Math.abs(a.position[1] - b.position[1]) <= halfA[1] + halfB[1];
      const zOverlap = Math.abs(a.position[2] - b.position[2]) <= halfA[2] + halfB[2];

      if (xOverlap && yOverlap && zOverlap) {
        collisions.push({
          idA: a.id,
          idB: b.id,
          nameA: a.name,
          nameB: b.name,
        });
      }
    }
  }

  return collisions;
}

/**
 * Merges two scene objects into a merged compound object
 */
export function mergeSceneObjects(a: SceneObjectConfig, b: SceneObjectConfig): SceneObjectConfig {
  const mergedId = `compound_${Math.random().toString(36).substring(2, 7)}`;
  return {
    id: mergedId,
    name: `Merged (${a.name} + ${b.name})`,
    type: 'box',
    visible: true,
    position: [
      (a.position[0] + b.position[0]) / 2,
      (a.position[1] + b.position[1]) / 2,
      (a.position[2] + b.position[2]) / 2,
    ],
    rotation: [0, 0, 0],
    scale: [
      Math.max(a.scale[0], b.scale[0]) * 1.2,
      Math.max(a.scale[1], b.scale[1]) * 1.2,
      Math.max(a.scale[2], b.scale[2]) * 1.2,
    ],
    geometry: { width: 1.5, height: 1.5, depth: 1.5 },
    material: { ...a.material },
    animations: [...a.animations, ...b.animations],
  };
}
