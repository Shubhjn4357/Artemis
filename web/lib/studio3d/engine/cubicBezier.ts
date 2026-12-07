/**
 * Unit cubic bezier solver for animation curves and easing transitions.
 * Equivalent to CSS cubic-bezier(x1, y1, x2, y2).
 */

export type BezierPoints = [number, number, number, number];

export const BEZIER_PRESETS: Record<string, BezierPoints> = {
  'Custom Bezier': [0.5, 0.0, 0.5, 1.0],
  Linear: [0.0, 0.0, 1.0, 1.0],
  'Ease In': [0.42, 0.0, 1.0, 1.0],
  'Ease Out': [0.0, 0.0, 0.58, 1.0],
  'Ease In Out': [0.42, 0.0, 0.58, 1.0],
};

function sampleCurveX(p1x: number, p2x: number, t: number): number {
  return ((1 - 3 * p2x + 3 * p1x) * t + (3 * p2x - 6 * p1x)) * t * t + 3 * p1x * t;
}

function sampleCurveY(p1y: number, p2y: number, t: number): number {
  return ((1 - 3 * p2y + 3 * p1y) * t + (3 * p2y - 6 * p1y)) * t * t + 3 * p1y * t;
}

function sampleCurveDerivativeX(p1x: number, p2x: number, t: number): number {
  return (3 * (1 - 3 * p2x + 3 * p1x) * t + 2 * (3 * p2x - 6 * p1x)) * t + 3 * p1x;
}

/**
 * Solves cubic bezier y-value for a given x (progress between 0 and 1).
 */
export function solveCubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x: number
): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;

  // Newton-Raphson iteration
  let t = x;
  for (let i = 0; i < 8; i++) {
    const currentX = sampleCurveX(x1, x2, t) - x;
    if (Math.abs(currentX) < 1e-6) return sampleCurveY(y1, y2, t);
    const dX = sampleCurveDerivativeX(x1, x2, t);
    if (Math.abs(dX) < 1e-6) break;
    t -= currentX / dX;
  }

  // Fallback to bisection
  let t0 = 0.0;
  let t1 = 1.0;
  t = x;

  while (t0 < t1) {
    const currentX = sampleCurveX(x1, x2, t);
    if (Math.abs(currentX - x) < 1e-5) return sampleCurveY(y1, y2, t);
    if (x > currentX) t0 = t;
    else t1 = t;
    t = (t1 + t0) * 0.5;
  }

  return sampleCurveY(y1, y2, t);
}

/**
 * Formats bezier tuple into comma-delimited string (e.g. "0.5, 0, 0.5, 1")
 */
export function formatBezier(points: BezierPoints): string {
  return points.map((n) => Number(n.toFixed(2))).join(', ');
}

/**
 * Parses comma-separated bezier string into 4 numbers or returns fallback
 */
export function parseBezier(str: string, fallback: BezierPoints = [0.5, 0, 0.5, 1]): BezierPoints {
  const parts = str.split(',').map((s) => parseFloat(s.trim()));
  if (parts.length === 4 && parts.every((n) => !isNaN(n))) {
    return [
      Math.max(0, Math.min(1, parts[0])),
      parts[1],
      Math.max(0, Math.min(1, parts[2])),
      parts[3],
    ];
  }
  return fallback;
}
