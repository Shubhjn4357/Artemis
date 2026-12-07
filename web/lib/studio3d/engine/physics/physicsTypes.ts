import * as THREE from 'three';
import { ColliderType, ObjectPhysicsConfig, RigidBodyType, Vec3 } from '../types';

export interface CollisionContact {
  bodyAId: string;
  bodyBId: string;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  penetration: number;
  relativeVelocity: number;
}

export interface CollisionEvent {
  bodyAId: string;
  bodyBId: string;
  point: Vec3;
  normal: Vec3;
  relativeVelocity: number;
  timestamp: number;
}

export interface RigidBodySnapshot {
  id: string;
  position: Vec3;
  rotation: Vec3;
  velocity: Vec3;
  angularVelocity: Vec3;
  isSleeping: boolean;
}

export interface PhysicsSimulationOptions {
  gravity: Vec3;
  wind: Vec3;
  airDensity: number;
  groundPlane: boolean;
  groundY: number;
  groundRestitution: number;
  groundFriction: number;
  substeps: number;
  fixedDeltaTime: number;
}

export const DEFAULT_PHYSICS_CONFIG: ObjectPhysicsConfig = {
  enabled: true,
  bodyType: 'dynamic',
  collider: 'box',
  mass: 1.0,
  restitution: 0.6,
  friction: 0.3,
  linearDamping: 0.05,
  angularDamping: 0.08,
  gravityScale: 1.0,
  sensor: false,
};

export const DEFAULT_SIMULATION_OPTIONS: PhysicsSimulationOptions = {
  gravity: [0, -9.81, 0],
  wind: [0, 0, 0],
  airDensity: 0.01,
  groundPlane: true,
  groundY: 0,
  groundRestitution: 0.5,
  groundFriction: 0.4,
  substeps: 2,
  fixedDeltaTime: 1 / 60,
};
