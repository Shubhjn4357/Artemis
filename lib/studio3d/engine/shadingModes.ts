import * as THREE from 'three';
import { MaterialBuilder } from './materials';
import { MaterialConfig, SceneObjectConfig, ViewportShadingMode } from './types';

/**
 * Manages viewport shading modes (Wireframe, Solid, Material, Rendered)
 * across all scene meshes and renderer lighting matching Blender and Spline.
 */
export class ViewportShadingManager {
  private activeMode: ViewportShadingMode = 'material';
  private solidClayMaterial: THREE.MeshStandardMaterial;

  constructor() {
    this.solidClayMaterial = new THREE.MeshStandardMaterial({
      color: 0xa0aec0,
      roughness: 0.8,
      metalness: 0.1,
      flatShading: false,
    });
  }

  public getMode(): ViewportShadingMode {
    return this.activeMode;
  }

  /**
   * Applies the requested shading mode to a specific mesh
   */
  public applyToMesh(mesh: THREE.Mesh, config: SceneObjectConfig): void {
    if (this.activeMode === 'solid') {
      mesh.material = this.solidClayMaterial;
      return;
    }

    // Restore or create standard material from config
    const baseMat = MaterialBuilder.create(config.material);
    if (this.activeMode === 'wireframe') {
      if (Array.isArray(baseMat)) {
        baseMat.forEach((m) => {
          if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = true;
        });
      } else if ('wireframe' in baseMat) {
        (baseMat as THREE.MeshStandardMaterial).wireframe = true;
      }
    }
    mesh.material = baseMat;
  }

  /**
   * Applies the active shading mode across all registered scene meshes
   */
  public setMode(
    mode: ViewportShadingMode,
    meshMap: Map<string, THREE.Mesh>,
    objectConfigs: Map<string, SceneObjectConfig>
  ): void {
    this.activeMode = mode;

    for (const [id, mesh] of meshMap.entries()) {
      const cfg = objectConfigs.get(id);
      if (cfg) {
        this.applyToMesh(mesh, cfg);
      }
    }
  }

  /**
   * Disposes shared shading mode materials
   */
  public dispose(): void {
    this.solidClayMaterial.dispose();
  }
}
