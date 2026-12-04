import {
  AnimationTrackConfig,
  GeometryParams,
  GeometryType,
  MaterialConfig,
  SceneObjectConfig,
  StudioSceneConfig,
  Vec3,
} from '@/lib/studio3d/engine';

/**
 * Creates a new scene object with defaults based on geometry type.
 */
export function createSceneObject(
  type: GeometryType,
  name: string | undefined,
  existingCount: number,
  position?: Vec3,
  geometryParams?: GeometryParams,
  materialConfig?: MaterialConfig
): SceneObjectConfig {
  const id = `${type}_${Math.random().toString(36).substring(2, 8)}`;
  let defaultGeometry: GeometryParams = { width: 1, height: 1, depth: 1, radius: 0.8 };

  if (type === 'text-3d') {
    defaultGeometry = {
      text: 'Studio 3D',
      size: 0.7,
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
    };
  } else if (type === 'vector-shape') {
    defaultGeometry = {
      vectorConfig: {
        shapeType: 'star',
        depth: 0.3,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.03,
        bevelSegments: 3,
        curveSegments: 12,
      },
    };
  }

  return {
    id,
    name: name || `${type.charAt(0).toUpperCase() + type.slice(1)} ${existingCount + 1}`,
    type,
    visible: true,
    position: position ? [...position] : [0, 1, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    geometry: geometryParams ? { ...defaultGeometry, ...geometryParams } : defaultGeometry,
    material: materialConfig || { preset: 'standard', color: '#e87d0d' },
    animations: [],
  };
}

/**
 * Reorders two scene objects by id in the scene configuration.
 */
export function reorderSceneObjects(
  prev: StudioSceneConfig,
  sourceId: string,
  targetId: string
): StudioSceneConfig {
  if (sourceId === targetId) return prev;
  const items = [...prev.objects];
  const s = items.findIndex((o) => o.id === sourceId);
  const t = items.findIndex((o) => o.id === targetId);
  if (s === -1 || t === -1) return prev;
  const [removed] = items.splice(s, 1);
  items.splice(t, 0, removed);
  return { ...prev, objects: items };
}

/**
 * Appends an animation track to a scene object.
 */
export function appendAnimationTrack(
  objects: SceneObjectConfig[],
  objectId: string,
  track: AnimationTrackConfig
): SceneObjectConfig[] {
  return objects.map((obj) =>
    obj.id === objectId
      ? { ...obj, animations: [...(obj.animations || []), track] }
      : obj
  );
}

/**
 * Removes an animation track from a scene object.
 */
export function filterAnimationTrack(
  objects: SceneObjectConfig[],
  objectId: string,
  trackId: string
): SceneObjectConfig[] {
  return objects.map((obj) =>
    obj.id === objectId
      ? { ...obj, animations: (obj.animations || []).filter((t) => t.id !== trackId) }
      : obj
  );
}

/**
 * Updates an animation track on a scene object.
 */
export function patchAnimationTrack(
  objects: SceneObjectConfig[],
  objectId: string,
  trackId: string,
  track: Partial<AnimationTrackConfig>
): SceneObjectConfig[] {
  return objects.map((obj) =>
    obj.id === objectId
      ? {
          ...obj,
          animations: (obj.animations || []).map((t) =>
            t.id === trackId ? ({ ...t, ...track } as AnimationTrackConfig) : t
          ),
        }
      : obj
  );
}

/**
 * Immutably updates an object's transform, material, geometry, visibility or name.
 */
export function patchSceneObject(
  objects: SceneObjectConfig[],
  id: string,
  updater: (obj: SceneObjectConfig) => Partial<SceneObjectConfig>
): SceneObjectConfig[] {
  return objects.map((obj) => (obj.id === id ? { ...obj, ...updater(obj) } : obj));
}

/**
 * Groups selected objects under a new parent group object.
 */
export function groupObjects(
  objects: SceneObjectConfig[],
  selectedIds: string[]
): { objects: SceneObjectConfig[]; groupId: string } {
  if (selectedIds.length === 0) return { objects, groupId: '' };
  const groupId = `group_${Math.random().toString(36).substring(2, 8)}`;
  const groupCount = objects.filter((o) => o.type === 'group').length + 1;
  const groupNode: SceneObjectConfig = {
    id: groupId,
    name: `Group ${groupCount}`,
    type: 'group',
    visible: true,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    geometry: {},
    material: { preset: 'standard' },
    animations: [],
  };

  const updated = objects.map((obj) =>
    selectedIds.includes(obj.id) ? { ...obj, parentId: groupId } : obj
  );

  return { objects: [...updated, groupNode], groupId };
}

/**
 * Dissolves a group object and unparents its children.
 */
export function ungroupObjects(
  objects: SceneObjectConfig[],
  groupId: string
): SceneObjectConfig[] {
  return objects
    .filter((o) => o.id !== groupId)
    .map((o) => (o.parentId === groupId ? { ...o, parentId: undefined } : o));
}

/**
 * Toggles the lock status of a scene object.
 */
export function toggleObjectLock(
  objects: SceneObjectConfig[],
  id: string
): SceneObjectConfig[] {
  return patchSceneObject(objects, id, (obj) => ({ locked: !obj.locked }));
}
