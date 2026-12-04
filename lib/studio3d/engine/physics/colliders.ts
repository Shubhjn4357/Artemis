import * as THREE from 'three';
import { CollisionContact } from './physicsTypes';
import { RigidBody } from './rigidBody';

/**
 * Collider collision detection routines for 3D primitive shapes
 */
export class ColliderDetector {
  /**
   * Dispatches pair-Wise collision detection based on collider shapes
   */
  public static checkPair(a: RigidBody, b: RigidBody): CollisionContact | null {
    if (a.invMass === 0 && b.invMass === 0) return null; // Both fixed/kinematic

    if (a.collider === 'sphere' && b.collider === 'sphere') {
      return this.sphereSphere(a, b);
    }
    if (a.collider === 'sphere' && b.collider === 'box') {
      return this.sphereBox(a, b);
    }
    if (a.collider === 'box' && b.collider === 'sphere') {
      const contact = this.sphereBox(b, a);
      if (contact) {
        contact.normal.negate();
        const tmp = contact.bodyAId;
        contact.bodyAId = contact.bodyBId;
        contact.bodyBId = tmp;
      }
      return contact;
    }
    // Default to box-box collision
    return this.boxBox(a, b);
  }

  /**
   * Sphere vs Sphere contact calculation
   */
  public static sphereSphere(a: RigidBody, b: RigidBody): CollisionContact | null {
    const diff = new THREE.Vector3().subVectors(b.position, a.position);
    const distSq = diff.lengthSq();
    const minDist = a.radius + b.radius;

    if (distSq >= minDist * minDist || distSq === 0) return null;

    const dist = Math.sqrt(distSq);
    const normal = diff.clone().multiplyScalar(1 / dist);
    const penetration = minDist - dist;
    const point = a.position.clone().addScaledVector(normal, a.radius - penetration * 0.5);

    const relVel = new THREE.Vector3().subVectors(a.linearVelocity, b.linearVelocity).dot(normal);

    return {
      bodyAId: a.id,
      bodyBId: b.id,
      point,
      normal,
      penetration,
      relativeVelocity: relVel,
    };
  }

  /**
   * Sphere vs Axis-Aligned Box contact calculation
   */
  public static sphereBox(sphere: RigidBody, box: RigidBody): CollisionContact | null {
    // Relative vector from box center to sphere center
    const rel = new THREE.Vector3().subVectors(sphere.position, box.position);

    // Closest point on box surface
    const closest = new THREE.Vector3(
      Math.max(-box.halfExtents.x, Math.min(box.halfExtents.x, rel.x)),
      Math.max(-box.halfExtents.y, Math.min(box.halfExtents.y, rel.y)),
      Math.max(-box.halfExtents.z, Math.min(box.halfExtents.z, rel.z))
    );

    const diff = new THREE.Vector3().subVectors(rel, closest);
    const distSq = diff.lengthSq();

    // Inside box
    if (distSq === 0) {
      const normal = new THREE.Vector3(0, 1, 0);
      return {
        bodyAId: sphere.id,
        bodyBId: box.id,
        point: sphere.position.clone(),
        normal,
        penetration: sphere.radius,
        relativeVelocity: 0,
      };
    }

    if (distSq > sphere.radius * sphere.radius) return null;

    const dist = Math.sqrt(distSq);
    const normal = diff.clone().normalize();
    const penetration = sphere.radius - dist;
    const worldPoint = closest.clone().add(box.position);

    const relVel = new THREE.Vector3()
      .subVectors(sphere.linearVelocity, box.linearVelocity)
      .dot(normal);

    return {
      bodyAId: sphere.id,
      bodyBId: box.id,
      point: worldPoint,
      normal,
      penetration,
      relativeVelocity: relVel,
    };
  }

  /**
   * Box vs Box contact calculation using Separating Axis Theorem (SAT) / AABB overlap
   */
  public static boxBox(a: RigidBody, b: RigidBody): CollisionContact | null {
    const delta = new THREE.Vector3().subVectors(b.position, a.position);
    const totalHalf = new THREE.Vector3().addVectors(a.halfExtents, b.halfExtents);

    const overlapX = totalHalf.x - Math.abs(delta.x);
    const overlapY = totalHalf.y - Math.abs(delta.y);
    const overlapZ = totalHalf.z - Math.abs(delta.z);

    if (overlapX <= 0 || overlapY <= 0 || overlapZ <= 0) return null;

    // Find axis of minimum penetration
    let normal = new THREE.Vector3(1, 0, 0);
    let penetration = overlapX;

    if (overlapY < penetration) {
      penetration = overlapY;
      normal.set(0, 1, 0);
    }
    if (overlapZ < penetration) {
      penetration = overlapZ;
      normal.set(0, 0, 1);
    }

    // Align normal so it points from a to b
    if (delta.dot(normal) < 0) {
      normal.negate();
    }

    const point = a.position.clone().addScaledVector(normal, penetration * 0.5);
    const relVel = new THREE.Vector3().subVectors(a.linearVelocity, b.linearVelocity).dot(normal);

    return {
      bodyAId: a.id,
      bodyBId: b.id,
      point,
      normal,
      penetration,
      relativeVelocity: relVel,
    };
  }

  /**
   * Collision of a rigid body against an infinite ground plane at y = groundY
   */
  public static checkGround(body: RigidBody, groundY: number): CollisionContact | null {
    if (body.invMass === 0) return null;

    let bottomY = body.position.y - body.halfExtents.y;
    if (body.collider === 'sphere') {
      bottomY = body.position.y - body.radius;
    }

    const penetration = groundY - bottomY;
    if (penetration <= 0) return null;

    const normal = new THREE.Vector3(0, 1, 0);
    const point = new THREE.Vector3(body.position.x, groundY, body.position.z);
    const relVel = body.linearVelocity.y;

    return {
      bodyAId: body.id,
      bodyBId: 'ground',
      point,
      normal,
      penetration,
      relativeVelocity: relVel,
    };
  }
}
