import { SceneObjectConfig, StudioSceneConfig } from '@/lib/studio3d/engine';
import { EnvironmentPhysicsConfig } from '@/lib/studio3d/types/editorTypes';

export const DEFAULT_PHYSICS: EnvironmentPhysicsConfig = {
  enabled: false,
  gravity: 9.8,
  windSpeed: 0,
  bounciness: 0.7,
  airFriction: 0.05,
  simulationType: 'normal',
  autoCollision: true,
};

/**
 * Creates an exact deep clone of a SceneObjectConfig with a new unique ID.
 */
export function cloneSceneObject(original: SceneObjectConfig): SceneObjectConfig {
  const newId = `${original.type}_${Math.random().toString(36).substring(2, 8)}`;
  return {
    ...original,
    id: newId,
    name: `${original.name} Copy`,
    position: [original.position[0] + 0.5, original.position[1], original.position[2] + 0.5],
    geometry: JSON.parse(JSON.stringify(original.geometry)),
    material: JSON.parse(JSON.stringify(original.material)),
    animations: JSON.parse(JSON.stringify(original.animations || [])),
  };
}

/**
 * Exports the active scene configuration as a downloadable JSON file.
 */
export function downloadSceneJSON(sceneConfig: StudioSceneConfig) {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(sceneConfig, null, 2));
  const dl = document.createElement('a');
  dl.setAttribute('href', dataStr);
  dl.setAttribute('download', `${sceneConfig.name || 'scene'}.json`);
  dl.click();
}
