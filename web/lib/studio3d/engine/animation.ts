import * as THREE from 'three';
import { AnimationTrackConfig } from './types';

interface TrackState {
  basePosition: THREE.Vector3;
  baseRotation: THREE.Euler;
  baseScale: THREE.Vector3;
}

/**
 * Lightweight procedural animation runtime for Three.js objects.
 * Handles continuous axis rotations, harmonic oscillations, pulses, and orbits.
 */
export class StudioAnimator {
  private baseStates: Map<string, TrackState> = new Map();

  /**
   * Records or updates the reference baseline transform for an object
   */
  public registerBaseTransform(id: string, obj: THREE.Object3D): void {
    this.baseStates.set(id, {
      basePosition: obj.position.clone(),
      baseRotation: obj.rotation.clone(),
      baseScale: obj.scale.clone(),
    });
  }

  /**
   * Unregisters an object from animation cache
   */
  public unregisterObject(id: string): void {
    this.baseStates.delete(id);
  }

  /**
   * Resets an object back to its recorded baseline transform
   */
  public resetTransform(id: string, obj: THREE.Object3D): void {
    const base = this.baseStates.get(id);
    if (!base) return;
    obj.position.copy(base.basePosition);
    obj.rotation.copy(base.baseRotation);
    obj.scale.copy(base.baseScale);
  }

  /**
   * Evaluates all active animation tracks on an object for a given elapsed time
   */
  public updateObject(id: string, obj: THREE.Object3D, tracks: AnimationTrackConfig[], time: number): void {
    if (!tracks || tracks.length === 0) return;

    if (!this.baseStates.has(id)) {
      this.registerBaseTransform(id, obj);
    }
    const base = this.baseStates.get(id)!;

    // Reset temporary accumulations
    const posOffset = new THREE.Vector3(0, 0, 0);
    const rotOffset = new THREE.Euler(0, 0, 0);
    const scaleFactor = new THREE.Vector3(1, 1, 1);

    for (const track of tracks) {
      if (!track.enabled) continue;
      this.evaluateTrack(track, time, posOffset, rotOffset, scaleFactor);
    }

    // Apply accumulated offsets onto object relative to baseline
    obj.position.set(
      base.basePosition.x + posOffset.x,
      base.basePosition.y + posOffset.y,
      base.basePosition.z + posOffset.z
    );

    obj.rotation.set(
      base.baseRotation.x + rotOffset.x,
      base.baseRotation.y + rotOffset.y,
      base.baseRotation.z + rotOffset.z
    );

    obj.scale.set(
      base.baseScale.x * scaleFactor.x,
      base.baseScale.y * scaleFactor.y,
      base.baseScale.z * scaleFactor.z
    );
  }

  /**
   * Calculates displacement for a single track
   */
  private evaluateTrack(
    track: AnimationTrackConfig,
    t: number,
    pos: THREE.Vector3,
    rot: THREE.Euler,
    scale: THREE.Vector3
  ): void {
    const phase = track.phase ?? 0;
    const speed = track.speed ?? 1;
    const dist = track.distance ?? 1;
    const omega = t * speed * Math.PI * 2 + phase;

    switch (track.type) {
      case 'spin': {
        const angle = t * speed * Math.PI * 2;
        this.applyAxis(track.axis, (val) => val + angle, rot);
        break;
      }
      case 'float': {
        const offset = Math.sin(omega) * dist;
        this.applyAxis(track.axis, (val) => val + offset, pos);
        break;
      }
      case 'pulse': {
        const factor = 1 + Math.sin(omega) * dist * 0.5;
        this.applyAxis(track.axis, (val) => val * factor, scale);
        break;
      }
      case 'bounce': {
        const height = Math.abs(Math.sin(omega)) * dist;
        this.applyAxis(track.axis, (val) => val + height, pos);
        break;
      }
      case 'orbit': {
        pos.x += Math.cos(omega) * dist;
        pos.z += Math.sin(omega) * dist;
        break;
      }
      case 'wave': {
        const offset = (Math.sin(omega) + 0.5 * Math.sin(2 * omega)) * (dist * 0.5);
        this.applyAxis(track.axis, (val) => val + offset, pos);
        break;
      }
      case 'wobble': {
        rot.x += Math.sin(omega) * dist * 0.5;
        rot.z += Math.cos(omega * 1.3) * dist * 0.5;
        break;
      }
      case 'spiral': {
        pos.x += Math.cos(omega) * dist;
        pos.z += Math.sin(omega) * dist;
        pos.y += Math.sin(omega * 0.5) * (dist * 0.5);
        break;
      }
      default: {
        const offset = Math.sin(omega) * dist;
        if (track.property === 'position') this.applyAxis(track.axis, (v) => v + offset, pos);
        if (track.property === 'rotation') this.applyAxis(track.axis, (v) => v + offset, rot);
        if (track.property === 'scale') this.applyAxis(track.axis, (v) => v * (1 + offset), scale);
      }
    }
  }

  /**
   * Applies modifier to specific axis (x, y, z, or all)
   */
  private applyAxis(
    axis: 'x' | 'y' | 'z' | 'all',
    modifier: (current: number) => number,
    target: THREE.Vector3 | THREE.Euler
  ): void {
    if (axis === 'x' || axis === 'all') target.x = modifier(target.x);
    if (axis === 'y' || axis === 'all') target.y = modifier(target.y);
    if (axis === 'z' || axis === 'all') target.z = modifier(target.z);
  }

  /**
   * Generates a new animation track from a captured drag distance
   */
  public static createTrackFromDelta(
    property: 'position' | 'rotation' | 'scale',
    axis: 'x' | 'y' | 'z',
    distance: number,
    speed = 1.5
  ): AnimationTrackConfig {
    return {
      id: 'track_' + Math.random().toString(36).substring(2, 9),
      enabled: true,
      property,
      axis,
      type: property === 'rotation' ? 'spin' : 'float',
      speed,
      distance: Math.abs(distance) || 1,
    };
  }
}
