'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { FaXmark, FaBezierCurve, FaPlay, FaRotateRight } from 'react-icons/fa6';
import { DraggableNumberInput } from '@/components/studio3d/ui/DraggableNumberInput';
import {
  solveCubicBezier,
  BEZIER_PRESETS,
  BezierPoints,
  formatBezier,
  parseBezier,
} from '@/lib/studio3d/engine';

interface EditTransitionPanelProps {
  onClose: () => void;
  startTime: number;
  duration: number;
  onUpdateTimes: (start: number, duration: number) => void;
  propertyName?: string;
  propertyValues?: [number, number, number];
  onUpdateBezier?: (points: BezierPoints) => void;
}

/**
 * Blueprint Interactive Cubic Bezier Curve and Keyframe Transition Panel.
 * Matches Blueprint Screenshot 2026-10-12 212300.
 */
export const EditTransitionPanel: React.FC<EditTransitionPanelProps> = ({
  onClose,
  startTime,
  duration,
  onUpdateTimes,
  propertyName = 'Rotation',
  propertyValues = [410.91, -19.18, 68.21],
  onUpdateBezier,
}) => {
  const [bezierType, setBezierType] = useState('Custom Bezier');
  const [cp1, setCp1] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.0 });
  const [cp2, setCp2] = useState<{ x: number; y: number }>({ x: 0.5, y: 1.0 });
  const [bezierInput, setBezierInput] = useState('0.5, 0, 0.5, 1');
  const [previewProgress, setPreviewProgress] = useState(0);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(true);

  const svgRef = useRef<SVGSVGElement>(null);
  const draggingHandle = useRef<'cp1' | 'cp2' | null>(null);

  // SVG coordinate constants
  const P0 = { x: 10, y: 90 };
  const P3 = { x: 90, y: 10 };
  const svgCp1 = { x: 10 + cp1.x * 80, y: 90 - cp1.y * 80 };
  const svgCp2 = { x: 10 + cp2.x * 80, y: 90 - cp2.y * 80 };
  const pathD = `M ${P0.x} ${P0.y} C ${svgCp1.x} ${svgCp1.y}, ${svgCp2.x} ${svgCp2.y}, ${P3.x} ${P3.y}`;

  // Mini animation loop visualizing acceleration along the bezier curve
  useEffect(() => {
    if (!isPreviewPlaying) return;
    let animId: number;
    let start = performance.now();
    const loop = (now: number) => {
      const elapsed = ((now - start) / 1000) % 1.5;
      const t = elapsed / 1.5;
      setPreviewProgress(solveCubicBezier(cp1.x, cp1.y, cp2.x, cp2.y, t));
      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [cp1, cp2, isPreviewPlaying]);

  const updatePoints = useCallback(
    (newCp1: { x: number; y: number }, newCp2: { x: number; y: number }) => {
      setCp1(newCp1);
      setCp2(newCp2);
      const points: BezierPoints = [newCp1.x, newCp1.y, newCp2.x, newCp2.y];
      setBezierInput(formatBezier(points));
      onUpdateBezier?.(points);
    },
    [onUpdateBezier]
  );

  const handlePresetSelect = (preset: string) => {
    setBezierType(preset);
    const pts = BEZIER_PRESETS[preset];
    if (pts) {
      updatePoints({ x: pts[0], y: pts[1] }, { x: pts[2], y: pts[3] });
    }
  };

  const handlePointerDown = (handle: 'cp1' | 'cp2', e: React.PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingHandle.current = handle;
    setBezierType('Custom Bezier');
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingHandle.current || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left - rect.width * 0.1) / (rect.width * 0.8)));
    const ny = (rect.top + rect.height * 0.9 - e.clientY) / (rect.height * 0.8);
    const clampedY = Math.max(-0.5, Math.min(1.5, Number(ny.toFixed(2))));
    const clampedX = Number(nx.toFixed(2));

    if (draggingHandle.current === 'cp1') {
      updatePoints({ x: clampedX, y: clampedY }, cp2);
    } else {
      updatePoints(cp1, { x: clampedX, y: clampedY });
    }
  };

  const handlePointerUp = () => {
    draggingHandle.current = null;
  };

  const handleDirectInputChange = (val: string) => {
    setBezierInput(val);
    const parsed = parseBezier(val);
    setCp1({ x: parsed[0], y: parsed[1] });
    setCp2({ x: parsed[2], y: parsed[3] });
    setBezierType('Custom Bezier');
    onUpdateBezier?.(parsed);
  };

  return (
    <aside className="w-72 h-full bg-surface border-l border-card-border/60 flex flex-col shrink-0 overflow-y-auto select-none z-30 p-3.5 space-y-3.5 text-xs">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-card-border/50">
        <span className="font-semibold text-foreground text-xs">Edit Transition</span>
        <button
          onClick={onClose}
          className="p-1 rounded text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaXmark className="text-xs" />
        </button>
      </div>

      {/* Preset Curve Dropdown */}
      <div className="space-y-1">
        <div className="relative">
          <select
            value={bezierType}
            onChange={(e) => handlePresetSelect(e.target.value)}
            className="w-full pl-7 pr-2.5 py-1.5 bg-elevated border border-card-border/70 rounded-lg text-foreground text-xs focus:outline-none cursor-pointer font-medium appearance-none"
          >
            {Object.keys(BEZIER_PRESETS).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <FaBezierCurve className="absolute left-2.5 top-2.5 text-[10px] text-primary pointer-events-none" />
        </div>
      </div>

      {/* SVG Interactive Bezier Curve Editor */}
      <div className="relative w-full aspect-square bg-elevated/70 rounded-xl border border-card-border/70 p-2 flex items-center justify-center">
        <svg
          ref={svgRef}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="w-full h-full touch-none select-none"
          viewBox="0 0 100 100"
        >
          {/* Dashed Grid Boundaries */}
          <rect
            x="10"
            y="10"
            width="80"
            height="80"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.8"
            strokeDasharray="3 3"
            className="text-card-border/60"
          />

          {/* Reference Diagonal Guide */}
          <line x1="10" y1="90" x2="90" y2="10" stroke="#475569" strokeWidth="0.8" strokeDasharray="2 2" />

          {/* Control Handles Lines */}
          <line x1={P0.x} y1={P0.y} x2={svgCp1.x} y2={svgCp1.y} stroke="#2dd4bf" strokeWidth="1.2" />
          <line x1={P3.x} y1={P3.y} x2={svgCp2.x} y2={svgCp2.y} stroke="#2dd4bf" strokeWidth="1.2" />

          {/* Cubic Bezier Curve */}
          <path d={pathD} fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />

          {/* Endpoints */}
          <circle cx={P0.x} cy={P0.y} r="2.5" fill="#94a3b8" />
          <circle cx={P3.x} cy={P3.y} r="2.5" fill="#94a3b8" />

          {/* Draggable Control Points */}
          <circle
            cx={svgCp1.x}
            cy={svgCp1.y}
            r="4.5"
            fill="#2dd4bf"
            onPointerDown={(e) => handlePointerDown('cp1', e)}
            className="cursor-grab active:cursor-grabbing hover:scale-125 transition-transform"
          />
          <circle
            cx={svgCp2.x}
            cy={svgCp2.y}
            r="4.5"
            fill="#2dd4bf"
            onPointerDown={(e) => handlePointerDown('cp2', e)}
            className="cursor-grab active:cursor-grabbing hover:scale-125 transition-transform"
          />
        </svg>

        {/* Live Curve Motion Preview Bar */}
        <div className="absolute bottom-2 left-2 right-2 h-1 bg-surface rounded-full overflow-hidden">
          <div
            style={{ width: `${previewProgress * 100}%` }}
            className="h-full bg-primary transition-all duration-75"
          />
        </div>
      </div>

      {/* Numerical Timing Controls */}
      <div className="space-y-2 pt-1 border-t border-card-border/50 text-secondary">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">Bezier</span>
          <input
            type="text"
            value={bezierInput}
            onChange={(e) => handleDirectInputChange(e.target.value)}
            className="w-32 px-1.5 py-0.5 bg-elevated border border-card-border/70 rounded text-foreground font-mono text-[10px] text-right focus:outline-none focus:border-primary"
          />
        </div>

        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">Start</span>
          <div className="w-24">
            <DraggableNumberInput
              label="S"
              step={0.05}
              min={0}
              value={startTime}
              onChange={(v) => onUpdateTimes(v, duration)}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">Duration</span>
          <div className="w-24">
            <DraggableNumberInput
              label="S"
              step={0.05}
              min={0.1}
              value={duration}
              onChange={(v) => onUpdateTimes(startTime, v)}
            />
          </div>
        </div>
      </div>

      {/* Animated Properties Preview Matching Blueprint */}
      <div className="space-y-2 pt-2 border-t border-card-border/50 text-secondary">
        <span className="font-semibold text-foreground text-[11px]">Properties</span>
        <div className="space-y-1">
          <span className="text-[10px] text-secondary/80">{propertyName}</span>
          <div className="grid grid-cols-3 gap-1">
            {['X', 'Y', 'Z'].map((axis, i) => (
              <DraggableNumberInput
                key={`trans-${axis}`}
                label={axis}
                step={0.1}
                value={propertyValues[i] || 0}
                onChange={() => {}}
              />
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
