import { Vec2, Vec3 } from './types';

/**
 * Lightweight mathematical vector and geometric curve utilities
 * for motion interpolation, path extrusion, and real-time animation.
 */
export class Vector2D {
  constructor(public x: number = 0, public y: number = 0) {}

  static from(v: Vec2): Vector2D {
    return new Vector2D(v[0], v[1]);
  }

  toArray(): Vec2 {
    return [this.x, this.y];
  }

  add(v: Vector2D): Vector2D {
    return new Vector2D(this.x + v.x, this.y + v.y);
  }

  sub(v: Vector2D): Vector2D {
    return new Vector2D(this.x - v.x, this.y - v.y);
  }

  scale(s: number): Vector2D {
    return new Vector2D(this.x * s, this.y * s);
  }

  length(): number {
    return Math.hypot(this.x, this.y);
  }

  normalize(): Vector2D {
    const l = this.length();
    return l > 0 ? this.scale(1 / l) : new Vector2D(0, 0);
  }

  static lerp(a: Vec2, b: Vec2, t: number): Vec2 {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
}

export class Vector3D {
  constructor(public x: number = 0, public y: number = 0, public z: number = 0) {}

  static from(v: Vec3): Vector3D {
    return new Vector3D(v[0], v[1], v[2]);
  }

  toArray(): Vec3 {
    return [this.x, this.y, this.z];
  }

  add(v: Vector3D): Vector3D {
    return new Vector3D(this.x + v.x, this.y + v.y, this.z + v.z);
  }

  sub(v: Vector3D): Vector3D {
    return new Vector3D(this.x - v.x, this.y - v.y, this.z - v.z);
  }

  scale(s: number): Vector3D {
    return new Vector3D(this.x * s, this.y * s, this.z * s);
  }

  length(): number {
    return Math.hypot(this.x, this.y, this.z);
  }

  normalize(): Vector3D {
    const l = this.length();
    return l > 0 ? this.scale(1 / l) : new Vector3D(0, 0, 0);
  }

  static lerp(a: Vec3, b: Vec3, t: number): Vec3 {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
  }

  static distance(a: Vec3, b: Vec3): number {
    return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
}

/**
 * Cubic Bezier curve evaluation at parameter t [0, 1]
 */
export function cubicBezier2D(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
  ];
}

/**
 * Spring physics state update for interactive damped motion
 */
export function updateSpring(
  current: number,
  target: number,
  velocity: number,
  tension = 120,
  friction = 14,
  dt = 0.016
): { value: number; velocity: number } {
  const force = -tension * (current - target);
  const damping = -friction * velocity;
  const accel = force + damping;
  const newVelocity = velocity + accel * dt;
  const newValue = current + newVelocity * dt;
  return { value: newValue, velocity: newVelocity };
}

/**
 * Procedural 2D vector shapes generator for real-time 3D extrusion
 */
export const VectorShapes = {
  /**
   * Generates a 5-pointed or n-pointed star path
   */
  star(points = 5, outerRadius = 1, innerRadius = 0.5): Vec2[] {
    const result: Vec2[] = [];
    const step = Math.PI / points;
    for (let i = 0; i < 2 * points; i++) {
      const r = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = i * step - Math.PI / 2;
      result.push([Math.cos(angle) * r, Math.sin(angle) * r]);
    }
    return result;
  },

  /**
   * Generates a smooth parametric heart path
   */
  heart(scale = 0.08, samples = 36): Vec2[] {
    const result: Vec2[] = [];
    for (let i = 0; i < samples; i++) {
      const t = (i / samples) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      result.push([x * scale, y * scale]);
    }
    return result;
  },

  /**
   * Generates a mechanical gear path with teeth
   */
  gear(teeth = 8, outerRadius = 1.2, innerRadius = 0.9, rootRadius = 0.7): Vec2[] {
    const result: Vec2[] = [];
    const toothAngle = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const base = i * toothAngle;
      result.push([Math.cos(base) * rootRadius, Math.sin(base) * rootRadius]);
      result.push([Math.cos(base + toothAngle * 0.25) * innerRadius, Math.sin(base + toothAngle * 0.25) * innerRadius]);
      result.push([Math.cos(base + toothAngle * 0.35) * outerRadius, Math.sin(base + toothAngle * 0.35) * outerRadius]);
      result.push([Math.cos(base + toothAngle * 0.65) * outerRadius, Math.sin(base + toothAngle * 0.65) * outerRadius]);
      result.push([Math.cos(base + toothAngle * 0.75) * innerRadius, Math.sin(base + toothAngle * 0.75) * innerRadius]);
    }
    return result;
  },

  /**
   * Regular polygon (triangle, hexagon, octagon, etc.)
   */
  polygon(sides = 6, radius = 1): Vec2[] {
    const result: Vec2[] = [];
    const step = (Math.PI * 2) / sides;
    for (let i = 0; i < sides; i++) {
      const angle = i * step - Math.PI / 2;
      result.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
    }
    return result;
  },

  /**
   * Lightning bolt vector path
   */
  lightning(scale = 1): Vec2[] {
    const pts: Vec2[] = [
      [0, 1.2],
      [-0.4, 0.2],
      [-0.1, 0.2],
      [-0.5, -1.2],
      [0.4, -0.1],
      [0.05, -0.1],
      [0.4, 1.2],
    ];
    return pts.map(([x, y]) => [x * scale, y * scale]);
  },
};
