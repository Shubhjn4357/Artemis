import * as THREE from 'three';
import { MaterialConfig } from '../types';
import { SHADER_PRESETS } from './shaderPresets';

/**
 * Compiles and updates custom GLSL ShaderMaterials with automatic dynamic uniforms (u_time, u_color).
 */
export class ShaderMaterialBuilder {
  private static activeMaterials = new Set<THREE.ShaderMaterial>();

  public static create(config: MaterialConfig): THREE.ShaderMaterial {
    const preset = SHADER_PRESETS[config.shaderPreset || 'hologram'] || SHADER_PRESETS.hologram;

    const vertexShader = config.vertexShader || preset.vertexShader;
    const fragmentShader = config.fragmentShader || preset.fragmentShader;

    const color = new THREE.Color(config.color || '#00f0ff');

    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        u_time: { value: 0 },
        u_color: { value: new THREE.Vector3(color.r, color.g, color.b) },
        u_intensity: { value: config.emissiveIntensity ?? 1.0 },
      },
      wireframe: !!config.wireframe,
      transparent: config.transparent ?? true,
      side: THREE.DoubleSide,
    });

    this.activeMaterials.add(material);
    return material;
  }

  public static update(material: THREE.ShaderMaterial, config: MaterialConfig): void {
    if (config.color && material.uniforms.u_color) {
      const color = new THREE.Color(config.color);
      material.uniforms.u_color.value.set(color.r, color.g, color.b);
    }
    if (config.emissiveIntensity !== undefined && material.uniforms.u_intensity) {
      material.uniforms.u_intensity.value = config.emissiveIntensity;
    }
    if (config.wireframe !== undefined) {
      material.wireframe = config.wireframe;
    }
    if (config.vertexShader && config.vertexShader !== material.vertexShader) {
      material.vertexShader = config.vertexShader;
      material.needsUpdate = true;
    }
    if (config.fragmentShader && config.fragmentShader !== material.fragmentShader) {
      material.fragmentShader = config.fragmentShader;
      material.needsUpdate = true;
    }
  }

  /**
   * Advances u_time uniform across all registered ShaderMaterials each frame
   */
  public static updateTime(elapsedSeconds: number): void {
    for (const mat of this.activeMaterials) {
      if (mat.uniforms && mat.uniforms.u_time) {
        mat.uniforms.u_time.value = elapsedSeconds;
      }
    }
  }

  public static dispose(material: THREE.ShaderMaterial): void {
    this.activeMaterials.delete(material);
    material.dispose();
  }
}
