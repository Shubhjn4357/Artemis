import * as THREE from 'three';
import { SceneObjectConfig, StudioSceneConfig } from './types';

/**
 * Serializes the current active 3D scene and camera state into a portable StudioSceneConfig document.
 */
export function exportSceneConfig(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  gridHelper: THREE.GridHelper | null,
  renderer: THREE.WebGLRenderer,
  objectConfigs: Map<string, SceneObjectConfig>
): StudioSceneConfig {
  const bg = scene.background;
  return {
    version: '1.0.0',
    name: 'Studio 3D Export',
    camera: {
      fov: camera.fov,
      near: camera.near,
      far: camera.far,
      position: [camera.position.x, camera.position.y, camera.position.z],
      target: [0, 0, 0],
    },
    environment: {
      background: '#' + (bg instanceof THREE.Color ? bg.getHexString() : '000000'),
      gridVisible: !!gridHelper,
      shadows: renderer.shadowMap.enabled,
    },
    lights: [],
    objects: Array.from(objectConfigs.values()),
  };
}
