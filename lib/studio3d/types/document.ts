/**
 * Canonical Document Model for the Creative Studio.
 * Single source of truth decoupled from Three.js Object3D runtime instances.
 */

import { Vec3, Transform3D } from './primitives';
import { MaterialDefinition } from './materials';

export type MeshPrimitiveType =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'torus'
  | 'cone'
  | 'plane';

export interface ParametricGeometryConfig {
  primitive: MeshPrimitiveType;
  width?: number;
  height?: number;
  depth?: number;
  radius?: number;
  tubeRadius?: number;
  radialSegments?: number;
  heightSegments?: number;
}

export interface BaseSceneObject {
  id: string;
  name: string;
  parentId?: string | null;
  transform: Transform3D;
  visible: boolean;
  locked: boolean;
}

export interface MeshObject extends BaseSceneObject {
  kind: 'mesh';
  geometry: ParametricGeometryConfig;
  material: MaterialDefinition;
}

export type LightKind = 'directional' | 'point' | 'spot' | 'ambient';

export interface LightObject extends BaseSceneObject {
  kind: 'light';
  lightType: LightKind;
  color: string;
  intensity: number;
  castShadow: boolean;
  distance?: number;
  decay?: number;
  angle?: number;
  penumbra?: number;
}

export interface CameraObject extends BaseSceneObject {
  kind: 'camera';
  cameraType: 'perspective' | 'orthographic';
  fov: number;
  near: number;
  far: number;
  zoom: number;
  target: Vec3;
}

export interface VectorObject extends BaseSceneObject {
  kind: 'vector';
  svgPath?: string;
  shapeType?: 'star' | 'heart' | 'gear' | 'polygon' | 'custom';
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  depth: number;
  bevelEnabled: boolean;
  bevelThickness: number;
  bevelSize: number;
  material: MaterialDefinition;
}

export type SceneObject = MeshObject | LightObject | CameraObject | VectorObject;

export interface EnvironmentSettings {
  background: string;
  gridVisible: boolean;
  gridColor: string;
  fogEnabled: boolean;
  fogColor?: string;
  fogNear?: number;
  fogFar?: number;
  shadows: boolean;
  exposure: number;
  ambientLightIntensity: number;
}

export interface SceneDocument {
  id: string;
  name: string;
  objects: SceneObject[];
  environment: EnvironmentSettings;
  activeCameraId?: string;
}

export interface ProjectDocument {
  version: string;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  activeSceneId: string;
  scenes: SceneDocument[];
}
