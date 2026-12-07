"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  DEFAULT_COLOR_GRADE,
  LUT_PRESETS,
  type ColorGradeState,
  type ColorWheelRGB,
} from "@/lib/editor/color-grading";

interface ColorWheelsPanelProps {
  grade: ColorGradeState;
  onChange: (next: ColorGradeState) => void;
}

function WheelControl({
  label,
  value,
  onChange,
}: {
  label: string;
  value: ColorWheelRGB;
  onChange: (next: ColorWheelRGB) => void;
}) {
  return (
    <div className="rounded-xl bg-white/5 p-2.5 space-y-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-200">{label}</span>
        <span className="font-mono text-slate-400">
          {value.r.toFixed(2)} / {value.g.toFixed(2)} / {value.b.toFixed(2)}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 text-[10px]">
        {(["r", "g", "b"] as const).map((ch) => (
          <div key={ch} className="space-y-1">
            <span className="uppercase text-slate-400">{ch}</span>
            <Slider
              min={-0.3}
              max={0.3}
              step={0.01}
              value={[value[ch]]}
              onValueChange={([v]) => onChange({ ...value, [ch]: v })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * DaVinci Resolve-style Color Grading Inspector with LUTs, Lift/Gamma/Gain wheels, and primary sliders.
 */
export function ColorWheelsPanel({ grade, onChange }: ColorWheelsPanelProps) {
  const applyLut = (lutId: string) => {
    const preset = LUT_PRESETS.find((l) => l.id === lutId);
    if (!preset) return;
    onChange({
      ...DEFAULT_COLOR_GRADE,
      ...preset.grade,
      lutId,
      lift: { ...DEFAULT_COLOR_GRADE.lift, ...preset.grade.lift },
      gamma: { ...DEFAULT_COLOR_GRADE.gamma, ...preset.grade.gamma },
      gain: { ...DEFAULT_COLOR_GRADE.gain, ...preset.grade.gain },
    });
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-white">LUT &amp; Film Presets</span>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-[11px] text-slate-300 hover:text-white"
          onClick={() => onChange(DEFAULT_COLOR_GRADE)}
        >
          <RotateCcw className="size-3 mr-1" /> Reset
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {LUT_PRESETS.map((lut) => (
          <button
            key={lut.id}
            type="button"
            onClick={() => applyLut(lut.id)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
              grade.lutId === lut.id
                ? "bg-blue-500 text-white"
                : "bg-white/8 text-slate-300 hover:bg-white/15"
            }`}
          >
            {lut.name}
          </button>
        ))}
      </div>

      <div className="space-y-2.5 pt-1">
        {[
          { key: "exposure" as const, label: "Exposure", min: -0.4, max: 0.4, step: 0.01 },
          { key: "contrast" as const, label: "Contrast", min: 0.6, max: 1.8, step: 0.02 },
          { key: "saturation" as const, label: "Saturation", min: 0.0, max: 2.0, step: 0.02 },
          { key: "temperature" as const, label: "Temperature", min: -40, max: 40, step: 1 },
          { key: "tint" as const, label: "Tint", min: -40, max: 40, step: 1 },
          { key: "vignette" as const, label: "Vignette", min: 0, max: 1, step: 0.02 },
          { key: "blur" as const, label: "Gaussian Blur", min: 0, max: 8, step: 0.2 },
          { key: "sharpen" as const, label: "Sharpen", min: 0, max: 2, step: 0.1 },
        ].map((ctrl) => (
          <div key={ctrl.key} className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">{ctrl.label}</span>
              <span className="font-mono text-slate-400">{grade[ctrl.key].toFixed(2)}</span>
            </div>
            <Slider
              min={ctrl.min}
              max={ctrl.max}
              step={ctrl.step}
              value={[grade[ctrl.key]]}
              onValueChange={([v]) => onChange({ ...grade, [ctrl.key]: v })}
            />
          </div>
        ))}
      </div>

      <div className="space-y-2 pt-1">
        <span className="font-semibold text-white block">Color Wheels (Lift / Gamma / Gain)</span>
        <WheelControl label="Lift (Shadows)" value={grade.lift} onChange={(lift) => onChange({ ...grade, lift })} />
        <WheelControl label="Gamma (Midtones)" value={grade.gamma} onChange={(gamma) => onChange({ ...grade, gamma })} />
        <WheelControl label="Gain (Highlights)" value={grade.gain} onChange={(gain) => onChange({ ...grade, gain })} />
      </div>
    </div>
  );
}
