/**
 * After Effects-style Keyframe Interpolation & Motion Template Engine.
 */

export type EasingMode = "linear" | "easeIn" | "easeOut" | "easeInOut" | "spring";

export type AnimatableProp = "x" | "y" | "scale" | "rotation" | "opacity" | "blur";

export interface KeyframePoint {
  id: string;
  time: number;
  value: number;
  easing: EasingMode;
}

export type KeyframeTracks = Partial<Record<AnimatableProp, KeyframePoint[]>>;

export interface EvaluatedTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  blur: number;
}

export interface MotionTemplatePreset {
  id: string;
  name: string;
  category: string;
  easing: EasingMode;
  tracks: KeyframeTracks;
}

export const MOTION_TEMPLATE_PRESETS: MotionTemplatePreset[] = [
  {
    id: "kinetic-hook",
    name: "Kinetic Hook Title",
    category: "Title",
    easing: "spring",
    tracks: {
      scale: [
        { id: "k1", time: 0, value: 0.82, easing: "spring" },
        { id: "k2", time: 0.45, value: 1.04, easing: "easeOut" },
        { id: "k3", time: 0.7, value: 1.0, easing: "easeInOut" },
      ],
      opacity: [
        { id: "o1", time: 0, value: 0, easing: "easeOut" },
        { id: "o2", time: 0.25, value: 1, easing: "linear" },
      ],
    },
  },
  {
    id: "beat-zoom",
    name: "Beat Punch Zoom",
    category: "Camera",
    easing: "easeInOut",
    tracks: {
      scale: [
        { id: "bz1", time: 0, value: 1.0, easing: "easeInOut" },
        { id: "bz2", time: 0.6, value: 1.08, easing: "easeInOut" },
        { id: "bz3", time: 1.4, value: 1.0, easing: "easeInOut" },
      ],
    },
  },
  {
    id: "lower-third",
    name: "Creator Lower Third",
    category: "Overlay",
    easing: "easeOut",
    tracks: {
      x: [
        { id: "lt1", time: 0, value: -40, easing: "easeOut" },
        { id: "lt2", time: 0.4, value: 0, easing: "easeOut" },
      ],
      opacity: [
        { id: "lo1", time: 0, value: 0, easing: "easeOut" },
        { id: "lo2", time: 0.3, value: 1, easing: "linear" },
      ],
    },
  },
  {
    id: "none",
    name: "Static (No Motion)",
    category: "None",
    easing: "linear",
    tracks: {},
  },
];

export function applyEasing(t: number, mode: EasingMode): number {
  const x = Math.max(0, Math.min(1, t));
  switch (mode) {
    case "easeIn":
      return x * x * x;
    case "easeOut":
      return 1 - Math.pow(1 - x, 3);
    case "easeInOut":
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case "spring": {
      const c4 = (2 * Math.PI) / 3;
      if (x === 0 || x === 1) return x;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    default:
      return x;
  }
}

export function evaluateTrack(
  points: KeyframePoint[] | undefined,
  timeSec: number,
  fallback: number,
): number {
  if (!points || points.length === 0) return fallback;
  const sorted = [...points].sort((a, b) => a.time - b.time);
  if (timeSec <= sorted[0].time) return sorted[0].value;
  if (timeSec >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].value;

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (timeSec >= a.time && timeSec <= b.time) {
      const span = Math.max(0.0001, b.time - a.time);
      const localT = (timeSec - a.time) / span;
      const eased = applyEasing(localT, a.easing);
      return a.value + (b.value - a.value) * eased;
    }
  }
  return fallback;
}

export function evaluateTransformAtTime(
  tracks: KeyframeTracks,
  timeSec: number,
): EvaluatedTransform {
  return {
    x: evaluateTrack(tracks.x, timeSec, 0),
    y: evaluateTrack(tracks.y, timeSec, 0),
    scale: evaluateTrack(tracks.scale, timeSec, 1),
    rotation: evaluateTrack(tracks.rotation, timeSec, 0),
    opacity: evaluateTrack(tracks.opacity, timeSec, 1),
    blur: evaluateTrack(tracks.blur, timeSec, 0),
  };
}
