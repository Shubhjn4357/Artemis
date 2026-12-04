import * as THREE from 'three';
import { ColliderDetector } from './colliders';
import {
  CollisionContact,
  CollisionEvent,
  DEFAULT_SIMULATION_OPTIONS,
  PhysicsSimulationOptions,
} from './physicsTypes';
import { RigidBody } from './rigidBody';

/**
 * 3D Physics World handling numerical integration, collision detection, and contact impulses.
 */
export class PhysicsWorld {
  private bodies = new Map<string, RigidBody>();
  private options: PhysicsSimulationOptions;
  public onCollision?: (event: CollisionEvent) => void;

  constructor(options?: Partial<PhysicsSimulationOptions>) {
    this.options = { ...DEFAULT_SIMULATION_OPTIONS, ...options };
  }

  public setOptions(opts: Partial<PhysicsSimulationOptions>): void {
    this.options = { ...this.options, ...opts };
  }

  public getOptions(): PhysicsSimulationOptions {
    return { ...this.options };
  }

  public addBody(body: RigidBody): void {
    this.bodies.set(body.id, body);
  }

  public removeBody(id: string): void {
    this.bodies.delete(id);
  }

  public getBody(id: string): RigidBody | undefined {
    return this.bodies.get(id);
  }

  public getAllBodies(): RigidBody[] {
    return Array.from(this.bodies.values());
  }

  public clear(): void {
    this.bodies.clear();
  }

  /**
   * Applies an instantaneous linear impulse vector to a registered body
   */
  public applyImpulse(id: string, impulse: THREE.Vector3): void {
    const body = this.bodies.get(id);
    if (body) body.applyImpulse(impulse);
  }

  /**
   * Main simulation step incorporating substepping
   */
  public step(dt: number): void {
    const clampedDt = Math.min(0.1, Math.max(0.001, dt));
    const substeps = Math.max(1, this.options.substeps);
    const subDt = clampedDt / substeps;

    const gravityVec = new THREE.Vector3(...this.options.gravity);
    const windVec = new THREE.Vector3(...this.options.wind);

    for (let s = 0; s < substeps; s++) {
      // 1. Integrate forces and velocities
      for (const body of this.bodies.values()) {
        body.integrateVelocity(subDt, gravityVec, windVec);
      }

      // 2. Collision detection and impulse resolution
      this.resolveCollisions();

      // 3. Integrate positions and orientations
      for (const body of this.bodies.values()) {
        body.integratePosition(subDt);
      }

      // 4. Ground plane constraints
      if (this.options.groundPlane) {
        this.resolveGroundConstraints();
      }
    }
  }

  /**
   * Inter-body collision detection and impulse response
   */
  private resolveCollisions(): void {
    const bodyList = Array.from(this.bodies.values());
    const count = bodyList.length;

    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const a = bodyList[i];
        const b = bodyList[j];

        const contact = ColliderDetector.checkPair(a, b);
        if (!contact) continue;

        if (a.sensor || b.sensor) {
          this.emitCollision(contact);
          continue;
        }

        this.resolvePairImpulse(a, b, contact);
        this.emitCollision(contact);
      }
    }
  }

  /**
   * Applies normal and tangential frictional impulses between two contacting bodies
   */
  private resolvePairImpulse(a: RigidBody, b: RigidBody, c: CollisionContact): void {
    const invMassSum = a.invMass + b.invMass;
    if (invMassSum === 0) return;

    // Positional Baumgarte stabilization (penetration correction)
    const percent = 0.4;
    const slop = 0.01;
    const correctionMagnitude = Math.max(0, c.penetration - slop) / invMassSum * percent;
    const correction = c.normal.clone().multiplyScalar(correctionMagnitude);
    a.position.addScaledVector(correction, -a.invMass);
    b.position.addScaledVector(correction, b.invMass);

    // Relative velocity
    const relVel = new THREE.Vector3().subVectors(b.linearVelocity, a.linearVelocity);
    const velAlongNormal = relVel.dot(c.normal);

    // Separate objects moving apart
    if (velAlongNormal > 0) return;

    // Restitution impulse
    const restitution = Math.min(a.restitution, b.restitution);
    let j = -(1 + restitution) * velAlongNormal;
    j /= invMassSum;

    const impulse = c.normal.clone().multiplyScalar(j);
    a.linearVelocity.addScaledVector(impulse, -a.invMass);
    b.linearVelocity.addScaledVector(impulse, b.invMass);

    // Tangential friction impulse
    const tangent = relVel.clone().addScaledVector(c.normal, -velAlongNormal);
    if (tangent.lengthSq() > 0.0001) {
      tangent.normalize();
      const friction = Math.sqrt(a.friction * b.friction);
      const jt = -relVel.dot(tangent) / invMassSum;
      const frictionImpulse = tangent.multiplyScalar(Math.min(Math.abs(jt), j * friction) * Math.sign(jt));
      a.linearVelocity.addScaledVector(frictionImpulse, -a.invMass);
      b.linearVelocity.addScaledVector(frictionImpulse, b.invMass);
    }
  }

  /**
   * Resolves collision against ground plane at groundY
   */
  private resolveGroundConstraints(): void {
    for (const body of this.bodies.values()) {
      const contact = ColliderDetector.checkGround(body, this.options.groundY);
      if (!contact) continue;

      // Position correction
      body.position.y += contact.penetration;

      // Restitution bounce
      if (body.linearVelocity.y < 0) {
        body.linearVelocity.y = -body.linearVelocity.y * (body.restitution * this.options.groundRestitution);

        // Ground friction
        const friction = Math.min(1, body.friction * this.options.groundFriction);
        body.linearVelocity.x *= 1 - friction * 0.1;
        body.linearVelocity.z *= 1 - friction * 0.1;
        body.angularVelocity.multiplyScalar(0.9);

        // Sleep stabilization when velocity is small
        if (Math.abs(body.linearVelocity.y) < 0.15) {
          body.linearVelocity.y = 0;
        }
      }

      this.emitCollision(contact);
    }
  }

  /**
   * Emits collision event to registered subscriber
   */
  private emitCollision(c: CollisionContact): void {
    if (!this.onCollision) return;
    this.onCollision({
      bodyAId: c.bodyAId,
      bodyBId: c.bodyBId,
      point: [c.point.x, c.point.y, c.point.z],
      normal: [c.normal.x, c.normal.y, c.normal.z],
      relativeVelocity: Math.abs(c.relativeVelocity),
      timestamp: Date.now(),
    });
  }
}
