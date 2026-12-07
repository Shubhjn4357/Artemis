/**
 * Geometric and mathematical primitive types for the 3D studio.
 * Pure data structures decoupled from Three.js instances.
 */

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];
export type Vec4 = [number, number, number, number];
export type Quat = [number, number, number, number];
export type Euler = [number, number, number];

export interface Transform3D {
  position: Vec3;
  rotation: Euler;
  scale: Vec3;
  pivot?: Vec3;
}

export interface BoundingBox3D {
  min: Vec3;
  max: Vec3;
}

export interface Dimensions3D {
  width: number;
  height: number;
  depth: number;
}

export type CoordinateSpace = 'world' | 'local';

export type Axis3D = 'x' | 'y' | 'z';

export type TransformGizmoMode = 'translate' | 'rotate' | 'scale';

export type SnapConfig = {
  enabled: boolean;
  gridSize: number;
  rotationStep: number;
  scaleStep: number;
};
