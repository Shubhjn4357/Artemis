/**
 * Core type definitions for the Studio 3D Engine.
 * Provides unified schema for geometries, materials, animations, and scene trees.
 */

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export type GeometryType =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'torus'
  | 'cone'
  | 'helix'
  | 'pyramid'
  | 'icosahedron'
  | 'dodecahedron'
  | 'torus-knot'
  | 'plane'
  | 'vector-shape'
  | 'svg-extrusion'
  | 'text-3d'
  | 'group';

export type ShadingType =
  | 'physical'
  | 'standard'
  | 'phong'
  | 'lambert'
  | 'toon'
  | 'shader';

export type TexturePatternType =
  | 'none'
  | 'linear-gradient'
  | 'radial-gradient'
  | 'checker'
  | 'noise'
  | 'grid'
  | 'dots'
  | 'stripes';

export type MaterialPreset =
  | 'glass'
  | 'hologram'
  | 'neon'
  | 'chrome'
  | 'clay'
  | 'standard'
  | 'toon'
  | 'iridescent'
  | 'lava'
  | 'wireframeGrid'
  | 'liquidChrome';

export interface MaterialConfig {
  preset?: MaterialPreset;
  shadingType?: ShadingType;
  color?: string;
  metalness?: number;
  roughness?: number;
  transmission?: number;
  ior?: number;
  reflectivity?: number;
  iridescence?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenColor?: string;
  specular?: string;
  shininess?: number;
  texturePattern?: TexturePatternType;
  gradientColors?: string[];
  gradientAngle?: number;
  textureScale?: number;
  emissive?: string;
  emissiveIntensity?: number;
  wireframe?: boolean;
  flatShading?: boolean;
  side?: 'both' | 'front' | 'back';
  opacity?: number;
  transparent?: boolean;
  shaderPreset?: string;
  vertexShader?: string;
  fragmentShader?: string;
}

export type AnimationAxis = 'x' | 'y' | 'z' | 'all';
export type AnimationProperty = 'position' | 'rotation' | 'scale';

export type PrebuiltAnimationType =
  | 'spin'
  | 'float'
  | 'pulse'
  | 'bounce'
  | 'orbit'
  | 'wave'
  | 'wobble'
  | 'spiral';

export interface AnimationTrackConfig {
  id: string;
  name?: string;
  enabled: boolean;
  property: AnimationProperty;
  axis: AnimationAxis;
  type: PrebuiltAnimationType | 'custom-sine' | 'keyframes';
  speed: number;
  distance: number;
  frequency?: number;
  phase?: number;
  easing?: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';
}

export interface VectorNode {
  id: string;
  x: number;
  y: number;
  handleIn?: Vec2;
  handleOut?: Vec2;
  type?: 'corner' | 'smooth';
}

export interface VectorExtrudeConfig {
  shapeType?: 'star' | 'heart' | 'gear' | 'polygon' | 'triangle' | 'ellipse' | 'lightning' | 'custom-path';
  points?: Vec2[];
  nodes?: VectorNode[];
  closed?: boolean;
  svgPath?: string;
  depth: number;
  bevelEnabled: boolean;
  bevelThickness: number;
  bevelSize: number;
  bevelSegments: number;
  curveSegments: number;
}

export interface GeometryParams {
  width?: number;
  height?: number;
  depth?: number;
  radius?: number;
  tubeRadius?: number;
  radialSegments?: number;
  heightSegments?: number;
  text?: string;
  size?: number;
  fontSize?: number;
  lineHeight?: number;
  letterSpacing?: number;
  fontFamily?: string;
  fontWeight?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  textVerticalAlign?: 'top' | 'middle' | 'bottom';
  textCase?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  curveSegments?: number;
  bevelEnabled?: boolean;
  bevelThickness?: number;
  bevelSize?: number;
  bevelSegments?: number;
  sizeX?: number;
  sizeY?: number;
  tubularSegments?: number;
  detail?: number;
  turns?: number;
  p?: number;
  q?: number;
  vectorConfig?: VectorExtrudeConfig;
}

export type RigidBodyType = 'dynamic' | 'fixed' | 'kinematic';
export type ColliderType = 'box' | 'sphere' | 'capsule' | 'cylinder' | 'mesh';

export interface ObjectPhysicsConfig {
  enabled: boolean;
  bodyType: RigidBodyType;
  collider: ColliderType;
  mass: number;
  restitution: number;
  friction: number;
  linearDamping: number;
  angularDamping: number;
  gravityScale: number;
  sensor?: boolean;
}

export interface PhysicsWorldConfig {
  enabled: boolean;
  gravity: Vec3;
  wind: Vec3;
  groundPlane: boolean;
  groundY?: number;
  substeps?: number;
}

export interface SceneObjectConfig {
  id: string;
  name: string;
  type: GeometryType;
  visible: boolean;
  locked?: boolean;
  parentId?: string;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  geometry: GeometryParams;
  material: MaterialConfig;
  animations: AnimationTrackConfig[];
  physics?: ObjectPhysicsConfig;
  modifiers?: import('./modifiers/modifierTypes').MeshModifier[];
  states?: import('./interactiveTypes').ObjectStateConfig[];
  activeStateId?: string;
  events?: import('./interactiveTypes').ObjectEventConfig[];
  linkedAssetId?: string;
}

export type LightType = 'ambient' | 'directional' | 'point' | 'spot';

export interface LightConfig {
  id: string;
  type: LightType;
  color: string;
  intensity: number;
  position?: Vec3;
  castShadow?: boolean;
}

export interface CameraConfig {
  fov: number;
  near: number;
  far: number;
  position: Vec3;
  target: Vec3;
}

export type EnvironmentPresetType =
  | 'studioDark'
  | 'natureForest'
  | 'tropicalBeach'
  | 'sunsetSky'
  | 'clearSky'
  | 'cyberpunkNeon'
  | 'deepSpace'
  | 'desertDunes'
  | 'moodyMist'
  | 'cleanMinimal';

export interface EnvironmentConfig {
  preset?: EnvironmentPresetType;
  background: string;
  gridVisible: boolean;
  gridColor?: string;
  environmentIntensity?: number;
  shadowSoftness?: number;
  fogColor?: string;
  fogNear?: number;
  fogFar?: number;
  fogDensity?: number;
  fogMode?: 'linear' | 'exponential';
  frameSize?: string;
  autoZoom?: boolean;
  playCamera?: string;
  shadows: boolean;
  toneMappingExposure?: number;
  postProcessing?: PostProcessingConfig;
}

export interface PostProcessingConfig {
  enabled?: boolean;
  bloom?: boolean;
  bloomIntensity?: number;
  bloomThreshold?: number;
  bloomRadius?: number;
  vignette?: boolean;
  vignetteDarkness?: number;
  vignetteOffset?: number;
  ssao?: boolean;
  ssaoRadius?: number;
  ssaoIntensity?: number;
  fogVolume?: boolean;
  fogDensity?: number;
}

export interface StudioSceneConfig {
  version: string;
  name: string;
  camera: CameraConfig;
  environment: EnvironmentConfig;
  lights: LightConfig[];
  objects: SceneObjectConfig[];
}

export type ViewportShadingMode = 'wireframe' | 'solid' | 'material' | 'rendered';
