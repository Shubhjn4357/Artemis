export type LeftSidebarTab = 'agent' | 'objects' | 'assets';

export type EditorMode = 'preview' | 'edit' | 'code';

export type SnappingMode = 'object' | 'grid' | 'off';

export type GridPlane = 'floor-xz' | 'wall-xy' | 'wall-yz';

import type { TransformGizmoMode } from './primitives';
export type { TransformGizmoMode };

export type ViewportShadingMode = 'wireframe' | 'solid' | 'material' | 'rendered';

export type WorkspaceMode =
  | 'Layout'
  | 'Modeling'
  | 'Shading'
  | 'Lighting'
  | 'Physics'
  | 'Animation';

export type InspectorTab =
  | 'transform'
  | 'material'
  | 'physics'
  | 'vector'
  | 'lighting'
  | 'environment'
  | 'animation';

export interface EditorStats {
  fps: number;
  triangles: number;
  drawCalls: number;
}

export type EnvironmentalPhysicsType =
  | 'normal'
  | 'zero-g'
  | 'water'
  | 'wind'
  | 'fire'
  | 'snow'
  | 'lightning';

export interface EnvironmentPhysicsConfig {
  enabled: boolean;
  gravity: number;
  windSpeed: number;
  bounciness: number;
  airFriction: number;
  simulationType: EnvironmentalPhysicsType;
  autoCollision: boolean;
  waterDamping?: number;
  waterThickness?: number;
  clothRigEnabled?: boolean;
}

export interface CollisionPair {
  idA: string;
  idB: string;
  nameA: string;
  nameB: string;
}
