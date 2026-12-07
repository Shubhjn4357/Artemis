import { MaterialConfig, SceneObjectConfig, Vec3 } from '@/lib/studio3d/engine';

/**
 * Batch mutations for multiple selected objects.
 */
export function batchTransformObjects(
  objects: SceneObjectConfig[],
  ids: string[],
  deltaPos: Vec3,
  scaleFactor: number
): SceneObjectConfig[] {
  const idSet = new Set(ids);
  return objects.map((obj) => {
    if (!idSet.has(obj.id)) return obj;
    return {
      ...obj,
      position: [
        obj.position[0] + deltaPos[0],
        obj.position[1] + deltaPos[1],
        obj.position[2] + deltaPos[2],
      ],
      scale: [
        obj.scale[0] * scaleFactor,
        obj.scale[1] * scaleFactor,
        obj.scale[2] * scaleFactor,
      ],
    };
  });
}

export function batchMaterialObjects(
  objects: SceneObjectConfig[],
  ids: string[],
  mat: Partial<MaterialConfig>
): SceneObjectConfig[] {
  const idSet = new Set(ids);
  return objects.map((obj) => {
    if (!idSet.has(obj.id)) return obj;
    return {
      ...obj,
      material: { ...obj.material, ...mat },
    };
  });
}

export function alignObjectsAxis(
  objects: SceneObjectConfig[],
  ids: string[],
  axis: 'x' | 'y' | 'z'
): SceneObjectConfig[] {
  const targetObjects = objects.filter((o) => ids.includes(o.id));
  if (targetObjects.length < 2) return objects;

  const axisIdx = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  const avgVal =
    targetObjects.reduce((sum, o) => sum + o.position[axisIdx], 0) /
    targetObjects.length;

  const idSet = new Set(ids);
  return objects.map((obj) => {
    if (!idSet.has(obj.id)) return obj;
    const newPos = [...obj.position] as Vec3;
    newPos[axisIdx] = avgVal;
    return { ...obj, position: newPos };
  });
}
