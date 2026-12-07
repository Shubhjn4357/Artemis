import * as THREE from 'three';
import { MaterialBuilder } from './materials';
import { ViewportShadingManager } from './shadingModes';
import { StudioAnimator } from './animation';
import { StudioPhysicsAdapter } from './physicsAdapter';
import { MaterialConfig, SceneObjectConfig, Vec3 } from './types';

/**
 * Handles transform and material mutations on active scene meshes.
 */
export function updateMeshTransform(
  meshMap: Map<string, THREE.Mesh>,
  objectConfigs: Map<string, SceneObjectConfig>,
  animator: StudioAnimator,
  physics: StudioPhysicsAdapter,
  id: string,
  pos?: Vec3,
  rot?: Vec3,
  scale?: Vec3
): void {
  const mesh = meshMap.get(id);
  const cfg = objectConfigs.get(id);
  if (!mesh || !cfg) return;
  if (pos) { mesh.position.set(...pos); cfg.position = [...pos]; }
  if (rot) { mesh.rotation.set(...rot); cfg.rotation = [...rot]; }
  if (scale) { mesh.scale.set(...scale); cfg.scale = [...scale]; }
  animator.registerBaseTransform(id, mesh);
  physics.syncFromTransform(id, pos, rot);
  if (scale && cfg.physics) {
    physics.updatePhysicsConfig(id, cfg.physics, scale);
  }
}

/**
 * Applies material parameter diffs or shader rebinding to a scene mesh.
 */
export function updateMeshMaterial(
  meshMap: Map<string, THREE.Mesh>,
  objectConfigs: Map<string, SceneObjectConfig>,
  shadingManager: ViewportShadingManager,
  id: string,
  matConfig: MaterialConfig
): void {
  const mesh = meshMap.get(id);
  const cfg = objectConfigs.get(id);
  if (!mesh || !cfg) return;

  const oldPreset = cfg.material.preset || 'standard';
  const oldMerged = {
    ...MaterialBuilder.PRESETS[oldPreset],
    ...cfg.material,
  };

  cfg.material = { ...cfg.material, ...matConfig };

  const newPreset = cfg.material.preset || 'standard';
  const newMerged = {
    ...MaterialBuilder.PRESETS[newPreset],
    ...cfg.material,
  };

  const oldIsShader = oldMerged.shadingType === 'shader' || !!oldMerged.shaderPreset;
  const newIsShader = newMerged.shadingType === 'shader' || !!newMerged.shaderPreset;
  const oldIsPhysical = oldMerged.shadingType === 'physical' || (oldMerged.transmission && oldMerged.transmission > 0);
  const newIsPhysical = newMerged.shadingType === 'physical' || (newMerged.transmission && newMerged.transmission > 0);

  const needsRecreation =
    oldPreset !== newPreset ||
    oldIsShader !== newIsShader ||
    oldIsPhysical !== newIsPhysical ||
    oldMerged.shadingType !== newMerged.shadingType ||
    (newIsShader && oldMerged.shaderPreset !== newMerged.shaderPreset) ||
    (mesh.material instanceof THREE.ShaderMaterial && !newIsShader) ||
    (!(mesh.material instanceof THREE.MeshPhysicalMaterial) && newIsPhysical);

  if (needsRecreation) {
    if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
    else mesh.material.dispose();
    mesh.material = MaterialBuilder.create(cfg.material);
  } else {
    MaterialBuilder.update(mesh.material as THREE.Material, newMerged);
  }
  shadingManager.applyToMesh(mesh, cfg);
}
