import * as THREE from 'three';
import {
  CollisionEvent,
  DEFAULT_PHYSICS_CONFIG,
  PhysicsSimulationOptions,
  PhysicsWorld,
  RigidBody,
} from './physics';
import { ObjectPhysicsConfig, SceneObjectConfig, Vec3 } from './types';

/**
 * Adapter integrating PhysicsWorld with StudioEngine and Three.js scene graphs
 */
export class StudioPhysicsAdapter {
  public world: PhysicsWorld;
  public enabled = true;
  private recentCollisions: CollisionEvent[] = [];
  private onCollisionListeners: Array<(event: CollisionEvent) => void> = [];

  constructor(options?: Partial<PhysicsSimulationOptions>) {
    this.world = new PhysicsWorld(options);
    this.world.onCollision = (event) => {
      this.recentCollisions.push(event);
      if (this.recentCollisions.length > 50) {
        this.recentCollisions.shift();
      }
      for (const listener of this.onCollisionListeners) {
        listener(event);
      }
    };
  }

  /**
   * Registers a scene object into the physics simulation
   */
  public registerObject(config: SceneObjectConfig): void {
    const defaultCollider: import('./types').ColliderType = config.type === 'sphere' ? 'sphere' : 'box';
    const physConfig: ObjectPhysicsConfig = {
      ...DEFAULT_PHYSICS_CONFIG,
      collider: defaultCollider,
      ...(config.physics || {}),
    };

    const body = new RigidBody(config.id, config.position, config.rotation, physConfig);
    body.updateDimensions(config.scale, config.type, config.geometry?.radius);
    this.world.addBody(body);
  }

  /**
   * Removes a scene object from physics simulation
   */
  public unregisterObject(id: string): void {
    this.world.removeBody(id);
  }

  /**
   * Synchronizes physics body when user drags object via gizmo
   */
  public syncFromTransform(id: string, pos?: Vec3, rot?: Vec3): void {
    const body = this.world.getBody(id);
    if (body) {
      body.syncFromTransform(pos || [body.position.x, body.position.y, body.position.z], rot);
    }
  }

  /**
   * Updates an object's physics configuration in real time
   */
  public updatePhysicsConfig(id: string, config: ObjectPhysicsConfig, scale?: Vec3): void {
    const body = this.world.getBody(id);
    if (!body) return;
    body.updateConfig(config);
    if (scale) {
      body.updateDimensions(scale);
    }
  }

  /**
   * Updates global environmental physics options (gravity, wind, floor)
   */
  public updateWorldOptions(options: Partial<PhysicsSimulationOptions>): void {
    this.world.setOptions(options);
  }

  /**
   * Applies an impulse vector to a dynamic body
   */
  public applyImpulse(id: string, impulse: Vec3): void {
    this.world.applyImpulse(id, new THREE.Vector3(...impulse));
  }

  /**
   * Resets simulation positions to base configs and zeros velocities
   */
  public resetSimulation(configs: Iterable<SceneObjectConfig>): void {
    for (const cfg of configs) {
      const body = this.world.getBody(cfg.id);
      if (body) {
        body.syncFromTransform(cfg.position, cfg.rotation);
        body.resetVelocities();
      }
    }
    this.recentCollisions = [];
  }

  /**
   * Steps the physics simulation and updates corresponding Three.js meshes
   */
  public step(
    delta: number,
    meshMap: Map<string, THREE.Mesh>,
    objectConfigs: Map<string, SceneObjectConfig>
  ): void {
    if (!this.enabled) return;

    this.world.step(delta);

    for (const body of this.world.getAllBodies()) {
      if (body.bodyType === 'dynamic' && !body.isSleeping) {
        const mesh = meshMap.get(body.id);
        const cfg = objectConfigs.get(body.id);
        const shouldSimulate = cfg && (cfg.physics?.enabled ?? this.enabled);
        if (mesh && cfg && shouldSimulate) {
          body.syncToMesh(mesh);
          // Sync live position into config
          cfg.position = [body.position.x, body.position.y, body.position.z];
          cfg.rotation = [body.rotation.x, body.rotation.y, body.rotation.z];
        }
      }
    }
  }

  /**
   * Adds an event listener for collision impacts
   */
  public addCollisionListener(cb: (event: CollisionEvent) => void): () => void {
    this.onCollisionListeners.push(cb);
    return () => {
      this.onCollisionListeners = this.onCollisionListeners.filter((l) => l !== cb);
    };
  }

  public getRecentCollisions(): CollisionEvent[] {
    return [...this.recentCollisions];
  }
}
