import * as THREE from 'three';
import { MaterialConfig, MaterialPreset } from './types';
import { ProceduralTextureGenerator } from './proceduralTextures';
import { ShaderMaterialBuilder } from './shaders/shaderMaterialBuilder';

/**
 * Material presets and builder for stylized and photorealistic rendering.
 */
export class MaterialBuilder {
  public static readonly PRESETS: Record<MaterialPreset, Partial<MaterialConfig>> = {
    glass: {
      shadingType: 'physical',
      color: '#ffffff',
      metalness: 0.1,
      roughness: 0.05,
      transmission: 0.95,
      ior: 1.5,
      transparent: true,
      opacity: 0.85,
    },
    hologram: {
      shadingType: 'shader',
      shaderPreset: 'hologram',
      color: '#00f0ff',
      emissive: '#00f0ff',
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.75,
    },
    toon: {
      shadingType: 'shader',
      shaderPreset: 'toon',
      color: '#f59e0b',
      emissiveIntensity: 1.0,
    },
    iridescent: {
      shadingType: 'shader',
      shaderPreset: 'fresnelGlow',
      color: '#ec4899',
    },
    lava: {
      shadingType: 'shader',
      shaderPreset: 'lava',
      color: '#ef4444',
    },
    wireframeGrid: {
      shadingType: 'shader',
      shaderPreset: 'wireframeGrid',
      color: '#06b6d4',
    },
    liquidChrome: {
      shadingType: 'shader',
      shaderPreset: 'liquidChrome',
      color: '#e2e8f0',
    },
    neon: {
      shadingType: 'standard',
      color: '#ff0077',
      emissive: '#ff0077',
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.1,
    },
    chrome: {
      shadingType: 'physical',
      color: '#f0f0f5',
      metalness: 0.98,
      roughness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    },
    clay: {
      shadingType: 'lambert',
      color: '#e28743',
      roughness: 0.85,
      metalness: 0.0,
    },
    standard: {
      shadingType: 'standard',
      color: '#6366f1',
      roughness: 0.35,
      metalness: 0.25,
    },
  };

  /**
   * Instantiates a Three.js material from configuration matching shading type.
   */
  public static create(config: MaterialConfig = {}): THREE.Material {
    const merged: MaterialConfig = {
      ...MaterialBuilder.PRESETS[config.preset || 'standard'],
      ...config,
    };

    if (merged.shadingType === 'shader' || merged.shaderPreset || merged.vertexShader) {
      return ShaderMaterialBuilder.create(merged);
    }

    const map = merged.texturePattern && merged.texturePattern !== 'none'
      ? ProceduralTextureGenerator.getTexture({
          pattern: merged.texturePattern,
          colors: merged.gradientColors,
          angle: merged.gradientAngle,
          scale: merged.textureScale,
        })
      : null;

    const baseColor = new THREE.Color(merged.color || '#6366f1');
    const emissiveColor = new THREE.Color(merged.emissive || '#000000');
    const isPhysical = merged.shadingType === 'physical' || (merged.transmission && merged.transmission > 0);

    if (isPhysical) {
      return new THREE.MeshPhysicalMaterial({
        color: baseColor,
        map: map ?? undefined,
        metalness: merged.metalness ?? 0.1,
        roughness: merged.roughness ?? 0.1,
        transmission: merged.transmission ?? 0,
        ior: merged.ior ?? 1.5,
        reflectivity: merged.reflectivity ?? 0.5,
        iridescence: merged.iridescence ?? 0,
        clearcoat: merged.clearcoat ?? 0,
        clearcoatRoughness: merged.clearcoatRoughness ?? 0,
        sheen: merged.sheen ?? 0,
        sheenColor: merged.sheenColor ? new THREE.Color(merged.sheenColor) : undefined,
        emissive: emissiveColor,
        emissiveIntensity: merged.emissiveIntensity ?? 0,
        transparent: merged.transparent ?? false,
        opacity: merged.opacity ?? 1.0,
        wireframe: merged.wireframe ?? false,
        flatShading: merged.flatShading ?? false,
        side: merged.side === 'both' ? THREE.DoubleSide : merged.side === 'back' ? THREE.BackSide : THREE.FrontSide,
      });
    }

    if (merged.shadingType === 'phong') {
      return new THREE.MeshPhongMaterial({
        color: baseColor,
        map: map ?? undefined,
        specular: new THREE.Color(merged.specular || '#ffffff'),
        shininess: merged.shininess ?? 30,
        emissive: emissiveColor,
        emissiveIntensity: merged.emissiveIntensity ?? 0,
        wireframe: merged.wireframe ?? false,
        transparent: merged.transparent ?? false,
        opacity: merged.opacity ?? 1.0,
      });
    }

    if (merged.shadingType === 'lambert') {
      return new THREE.MeshLambertMaterial({
        color: baseColor,
        map: map ?? undefined,
        emissive: emissiveColor,
        emissiveIntensity: merged.emissiveIntensity ?? 0,
        wireframe: merged.wireframe ?? false,
        transparent: merged.transparent ?? false,
        opacity: merged.opacity ?? 1.0,
      });
    }

    if (merged.shadingType === 'toon') {
      return new THREE.MeshToonMaterial({
        color: baseColor,
        map: map ?? undefined,
        emissive: emissiveColor,
        emissiveIntensity: merged.emissiveIntensity ?? 0,
        wireframe: merged.wireframe ?? false,
        transparent: merged.transparent ?? false,
        opacity: merged.opacity ?? 1.0,
      });
    }

    return new THREE.MeshStandardMaterial({
      color: baseColor,
      map: map ?? undefined,
      metalness: merged.metalness ?? 0.2,
      roughness: merged.roughness ?? 0.4,
      emissive: emissiveColor,
      emissiveIntensity: merged.emissiveIntensity ?? 0,
      wireframe: merged.wireframe ?? false,
      flatShading: merged.flatShading ?? false,
      side: merged.side === 'both' ? THREE.DoubleSide : merged.side === 'back' ? THREE.BackSide : THREE.FrontSide,
      transparent: merged.transparent ?? false,
      opacity: merged.opacity ?? 1.0,
    });
  }

  /**
   * Dynamically applies updated configuration onto existing material.
   */
  public static update(material: THREE.Material, config: MaterialConfig): void {
    if (material instanceof THREE.ShaderMaterial) {
      ShaderMaterialBuilder.update(material, config);
      return;
    }

    const std = material as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;

    if (config.color && 'color' in std) std.color.set(config.color);
    if (config.roughness !== undefined && 'roughness' in std) std.roughness = config.roughness;
    if (config.metalness !== undefined && 'metalness' in std) std.metalness = config.metalness;
    if (config.wireframe !== undefined) std.wireframe = config.wireframe;
    if (config.flatShading !== undefined && 'flatShading' in std) std.flatShading = config.flatShading;
    if (config.side !== undefined) {
      std.side = config.side === 'both' ? THREE.DoubleSide : config.side === 'back' ? THREE.BackSide : THREE.FrontSide;
    }
    if (config.opacity !== undefined) std.opacity = config.opacity;
    if (config.transparent !== undefined) std.transparent = config.transparent;

    if (config.emissive && 'emissive' in std) std.emissive.set(config.emissive);
    if (config.emissiveIntensity !== undefined && 'emissiveIntensity' in std) {
      std.emissiveIntensity = config.emissiveIntensity;
    }

    if (material instanceof THREE.MeshPhysicalMaterial) {
      if (config.transmission !== undefined) material.transmission = config.transmission;
      if (config.ior !== undefined) material.ior = config.ior;
      if (config.clearcoat !== undefined) material.clearcoat = config.clearcoat;
      if (config.clearcoatRoughness !== undefined) material.clearcoatRoughness = config.clearcoatRoughness;
      if (config.sheen !== undefined) material.sheen = config.sheen;
      if (config.sheenColor) material.sheenColor = new THREE.Color(config.sheenColor);
    }

    if (material instanceof THREE.MeshPhongMaterial) {
      if (config.shininess !== undefined) material.shininess = config.shininess;
      if (config.specular) material.specular.set(config.specular);
    }

    if (config.texturePattern !== undefined) {
      if (config.texturePattern === 'none') {
        std.map = null;
      } else {
        std.map = ProceduralTextureGenerator.getTexture({
          pattern: config.texturePattern,
          colors: config.gradientColors,
          angle: config.gradientAngle,
          scale: config.textureScale,
        });
      }
    }

    std.needsUpdate = true;
  }
}
