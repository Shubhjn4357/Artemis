/**
 * Material, shader, and texture layer definitions for the creative studio.
 * Supports PBR physical materials, Lambert, Phong, and stylized toon shading.
 */

import { Vec2 } from './primitives';

export type ShadingModel = 'physical' | 'phong' | 'lambert' | 'toon';

export type GradientType = 'linear' | 'radial' | 'polar';

export interface GradientColorStop {
  id: string;
  color: string;
  position: number;
}

export interface GradientLayerConfig {
  type: GradientType;
  stops: GradientColorStop[];
  angle: number;
  offset: Vec2;
  blending: 'linear' | 'smooth';
}

export interface TextureMapConfig {
  url: string;
  repeat: Vec2;
  offset: Vec2;
  rotation: number;
  flipY: boolean;
}

export type MaterialLayerType =
  | 'color'
  | 'gradient'
  | 'image'
  | 'noise'
  | 'fresnel'
  | 'glass'
  | 'matcap';

export interface BaseMaterialLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  blendMode?: 'normal' | 'multiply' | 'screen' | 'overlay' | 'add';
}

export interface ColorMaterialLayer extends BaseMaterialLayer {
  kind: 'color';
  color: string;
}

export interface GradientMaterialLayer extends BaseMaterialLayer {
  kind: 'gradient';
  gradient: GradientLayerConfig;
}

export interface ImageMaterialLayer extends BaseMaterialLayer {
  kind: 'image';
  texture: TextureMapConfig;
}

export interface NoiseMaterialLayer extends BaseMaterialLayer {
  kind: 'noise';
  noiseType: 'simplex' | 'perlin' | 'voronoi';
  scale: number;
  contrast: number;
  colorA: string;
  colorB: string;
}

export interface GlassMaterialLayer extends BaseMaterialLayer {
  kind: 'glass';
  ior: number;
  transmission: number;
  thickness: number;
  chromaticAberration?: number;
}

export type MaterialLayer =
  | ColorMaterialLayer
  | GradientMaterialLayer
  | ImageMaterialLayer
  | NoiseMaterialLayer
  | GlassMaterialLayer;

export interface PhysicalMaterialProperties {
  color: string;
  roughness: number;
  metalness: number;
  reflectivity?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  transmission?: number;
  ior?: number;
  emissive?: string;
  emissiveIntensity?: number;
  wireframe?: boolean;
  transparent?: boolean;
  opacity?: number;
}

export interface MaterialDefinition {
  id: string;
  name: string;
  shadingModel: ShadingModel;
  properties: PhysicalMaterialProperties;
  layers: MaterialLayer[];
}
