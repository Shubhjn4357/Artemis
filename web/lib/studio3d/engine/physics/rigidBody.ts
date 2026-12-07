import * as THREE from 'three';
import { ColliderType, ObjectPhysicsConfig, RigidBodyType, Vec3 } from '../types';

/**
 * 3D rigid body representing a physical entity in the simulation world.
 */
export class RigidBody {
  public id: string;
  public bodyType: RigidBodyType;
  public collider: ColliderType;
  public position: THREE.Vector3;
  public rotation: THREE.Euler;
  public quaternion: THREE.Quaternion;
  public linearVelocity = new THREE.Vector3();
  public angularVelocity = new THREE.Vector3();
  public force = new THREE.Vector3();
  public torque = new THREE.Vector3();

  public mass: number;
  public invMass: number;
  public restitution: number;
  public friction: number;
  public linearDamping: number;
  public angularDamping: number;
  public gravityScale: number;
  public sensor: boolean;

  public halfExtents = new THREE.Vector3(0.5, 0.5, 0.5);
  public radius = 0.5;
  public height = 1.0;
  public isSleeping = false;

  constructor(id: string, initialPos: Vec3, initialRot: Vec3, config: ObjectPhysicsConfig) {
    this.id = id;
    this.bodyType = config.bodyType;
    this.collider = config.collider;
    this.position = new THREE.Vector3(...initialPos);
    this.rotation = new THREE.Euler(...initialRot);
    this.quaternion = new THREE.Quaternion().setFromEuler(this.rotation);

    this.mass = Math.max(0.01, config.mass);
    this.invMass = this.bodyType === 'dynamic' ? 1 / this.mass : 0;
    this.restitution = Math.min(1, Math.max(0, config.restitution));
    this.friction = Math.min(1, Math.max(0, config.friction));
    this.linearDamping = Math.min(1, Math.max(0, config.linearDamping));
    this.angularDamping = Math.min(1, Math.max(0, config.angularDamping));
    this.gravityScale = config.gravityScale;
    this.sensor = !!config.sensor;
  }

  /**
   * Updates collider dimensions based on object geometry scale/type
   */
  public updateDimensions(scale: Vec3, type?: string, radius?: number): void {
    const sx = Math.max(0.05, Math.abs(scale[0]));
    const sy = Math.max(0.05, Math.abs(scale[1]));
    const sz = Math.max(0.05, Math.abs(scale[2]));

    this.halfExtents.set(sx * 0.5, sy * 0.5, sz * 0.5);
    this.radius = radius ? radius * Math.max(sx, sz) : Math.max(sx, sy, sz) * 0.5;
    this.height = sy;
  }

  /**
   * Sets physical material parameters from configuration
   */
  public updateConfig(config: ObjectPhysicsConfig): void {
    this.bodyType = config.bodyType;
    this.collider = config.collider;
    this.mass = Math.max(0.01, config.mass);
    this.invMass = this.bodyType === 'dynamic' ? 1 / this.mass : 0;
    this.restitution = Math.min(1, Math.max(0, config.restitution));
    this.friction = Math.min(1, Math.max(0, config.friction));
    this.linearDamping = Math.min(1, Math.max(0, config.linearDamping));
    this.angularDamping = Math.min(1, Math.max(0, config.angularDamping));
    this.gravityScale = config.gravityScale;
    this.sensor = !!config.sensor;

    if (this.bodyType !== 'dynamic') {
      this.resetVelocities();
    }
  }

  /**
   * Applies an instantaneous linear impulse vector
   */
  public applyImpulse(impulse: THREE.Vector3): void {
    if (this.bodyType !== 'dynamic') return;
    this.linearVelocity.addScaledVector(impulse, this.invMass);
    this.isSleeping = false;
  }

  /**
   * Applies a continuous physical force
   */
  public applyForce(f: THREE.Vector3): void {
    if (this.bodyType !== 'dynamic') return;
    this.force.add(f);
    this.isSleeping = false;
  }

  /**
   * Applies an angular impulse / torque
   */
  public applyTorque(t: THREE.Vector3): void {
    if (this.bodyType !== 'dynamic') return;
    this.angularVelocity.add(t);
    this.isSleeping = false;
  }

  /**
   * Integrates velocity over timestep dt
   */
  public integrateVelocity(dt: number, gravity: THREE.Vector3, wind: THREE.Vector3): void {
    if (this.bodyType !== 'dynamic' || this.isSleeping) return;

    // Acceleration from gravity and external forces
    const totalForce = this.force.clone();
    totalForce.addScaledVector(gravity, this.mass * this.gravityScale);
    totalForce.add(wind);

    this.linearVelocity.addScaledVector(totalForce, this.invMass * dt);

    // Apply linear and angular damping
    this.linearVelocity.multiplyScalar(Math.max(0, 1 - this.linearDamping * dt));
    this.angularVelocity.multiplyScalar(Math.max(0, 1 - this.angularDamping * dt));

    // Clear accumulated frame forces
    this.force.set(0, 0, 0);
    this.torque.set(0, 0, 0);
  }

  /**
   * Integrates position and rotation over timestep dt
   */
  public integratePosition(dt: number): void {
    if (this.bodyType !== 'dynamic' || this.isSleeping) return;

    this.position.addScaledVector(this.linearVelocity, dt);

    // Integrate orientation using angular velocity
    if (this.angularVelocity.lengthSq() > 0.00001) {
      const angle = this.angularVelocity.length() * dt;
      const axis = this.angularVelocity.clone().normalize();
      const deltaQ = new THREE.Quaternion().setFromAxisAngle(axis, angle);
      this.quaternion.premultiply(deltaQ).normalize();
      this.rotation.setFromQuaternion(this.quaternion);
    }
  }

  /**
   * Synchronizes internal physics body with an external transform (e.g. editor gizmo)
   */
  public syncFromTransform(pos: Vec3, rot?: Vec3): void {
    this.position.set(...pos);
    if (rot) {
      this.rotation.set(...rot);
      this.quaternion.setFromEuler(this.rotation);
    }
    this.resetVelocities();
  }

  /**
   * Synchronizes Three.js Mesh transform with calculated physics state
   */
  public syncToMesh(mesh: THREE.Mesh): void {
    mesh.position.copy(this.position);
    mesh.quaternion.copy(this.quaternion);
  }

  /**
   * Resets all velocities to zero
   */
  public resetVelocities(): void {
    this.linearVelocity.set(0, 0, 0);
    this.angularVelocity.set(0, 0, 0);
    this.force.set(0, 0, 0);
    this.torque.set(0, 0, 0);
  }
}
