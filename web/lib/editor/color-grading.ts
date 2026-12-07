/**
 * DaVinci Resolve-style Color Grading State, LUT Presets, and Canvas Filter Mapper.
 */

export interface ColorWheelRGB {
  r: number;
  g: number;
  b: number;
}

export interface ColorGradeState {
  lutId: string;
  exposure: number; // -0.5 to 0.5
  contrast: number; // 0.5 to 2.0
  saturation: number; // 0.0 to 2.0
  temperature: number; // -50 to 50
  tint: number; // -50 to 50
  vignette: number; // 0 to 1
  blur: number; // 0 to 10
  sharpen: number; // 0 to 2
  lift: ColorWheelRGB;
  gamma: ColorWheelRGB;
  gain: ColorWheelRGB;
}

export const DEFAULT_COLOR_GRADE: ColorGradeState = {
  lutId: "rec709",
  exposure: 0,
  contrast: 1,
  saturation: 1,
  temperature: 0,
  tint: 0,
  vignette: 0.1,
  blur: 0,
  sharpen: 0,
  lift: { r: 0, g: 0, b: 0 },
  gamma: { r: 0, g: 0, b: 0 },
  gain: { r: 0, g: 0, b: 0 },
};

export interface LutPreset {
  id: string;
  name: string;
  grade: Partial<ColorGradeState>;
}

export const LUT_PRESETS: LutPreset[] = [
  {
    id: "rec709",
    name: "Rec.709 Clean",
    grade: { exposure: 0, contrast: 1.05, saturation: 1.05, temperature: 0, vignette: 0.08 },
  },
  {
    id: "teal-orange",
    name: "Teal & Orange",
    grade: {
      exposure: 0.02,
      contrast: 1.18,
      saturation: 1.15,
      temperature: 12,
      vignette: 0.35,
      lift: { r: -0.06, g: 0.01, b: 0.08 },
      gain: { r: 0.08, g: 0.02, b: -0.05 },
    },
  },
  {
    id: "hyper-pop",
    name: "Hyper Pop Shorts",
    grade: { exposure: 0.05, contrast: 1.22, saturation: 1.32, temperature: 6, vignette: 0.15 },
  },
  {
    id: "moody-noir",
    name: "Moody Noir",
    grade: { exposure: -0.06, contrast: 1.32, saturation: 0.65, temperature: -14, vignette: 0.55 },
  },
  {
    id: "warm-kodak",
    name: "Warm Kodak",
    grade: { exposure: 0.03, contrast: 1.14, saturation: 1.12, temperature: 18, vignette: 0.25 },
  },
];

export function buildCanvasFilterString(grade: ColorGradeState, extraBlur = 0): string {
  const brightness = Math.max(0.2, 1 + grade.exposure);
  const contrast = Math.max(0.4, grade.contrast);
  const saturate = Math.max(0, grade.saturation);
  const hueRotate = grade.tint * 0.4;
  const sepia = grade.temperature > 0 ? Math.min(0.45, grade.temperature / 110) : 0;
  const totalBlur = Math.max(0, grade.blur + extraBlur);

  const parts = [
    `brightness(${brightness.toFixed(2)})`,
    `contrast(${contrast.toFixed(2)})`,
    `saturate(${saturate.toFixed(2)})`,
  ];
  if (Math.abs(hueRotate) > 0.5) parts.push(`hue-rotate(${hueRotate.toFixed(1)}deg)`);
  if (sepia > 0.01) parts.push(`sepia(${sepia.toFixed(2)})`);
  if (totalBlur > 0.05) parts.push(`blur(${totalBlur.toFixed(1)}px)`);
  return parts.join(" ");
}

export function drawVignetteAndTint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  grade: ColorGradeState,
) {
  // Subtle Lift/Gain tint wash
  const rShift = Math.round((grade.gain.r + grade.gamma.r * 0.5) * 120);
  const bShift = Math.round((grade.lift.b + grade.temperature * -0.003) * 120);
  if (Math.abs(rShift) > 2 || Math.abs(bShift) > 2) {
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = `rgba(${Math.max(0, 128 + rShift)}, 128, ${Math.max(0, 128 + bShift)}, 0.22)`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (grade.vignette > 0.02) {
    ctx.save();
    const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, grade.vignette * 0.78).toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
