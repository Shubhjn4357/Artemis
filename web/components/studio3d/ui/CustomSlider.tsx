'use client';

import React, { useCallback, useRef } from 'react';

interface CustomSliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  className?: string;
  label?: string;
  unit?: string;
  formatDecimals?: number;
}

/**
 * Sleek Wise-style custom range slider with filled accent track and drag scrubber.
 */
export const CustomSlider: React.FC<CustomSliderProps> = ({
  value,
  min = 0,
  max = 1,
  step = 0.01,
  onChange,
  className = '',
  label,
  unit = '',
  formatDecimals = 2,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const clampedValue = Math.min(max, Math.max(min, value));
  const percent = max > min ? ((clampedValue - min) / (max - min)) * 100 : 0;

  const handlePointerMove = useCallback(
    (clientX: number) => {
      if (!trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const rawRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const rawValue = min + rawRatio * (max - min);
      const stepped = Math.round(rawValue / step) * step;
      const finalVal = Math.min(max, Math.max(min, Number(stepped.toFixed(4))));
      onChange(finalVal);
    },
    [min, max, step, onChange]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    handlePointerMove(e.clientX);

    const onMove = (moveEvent: PointerEvent) => {
      handlePointerMove(moveEvent.clientX);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className={`flex flex-col space-y-1 select-none ${className}`}>
      {label && (
        <div className="flex items-center justify-between text-[11px] text-secondary">
          <span>{label}</span>
          <span className="font-mono text-foreground font-medium">
            {clampedValue.toFixed(formatDecimals)}
            {unit}
          </span>
        </div>
      )}
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        className="group relative h-4 flex items-center cursor-pointer touch-none"
      >
        {/* Track Background */}
        <div className="w-full h-4 bg-elevated rounded-full overflow-hidden border border-card-border/40 group-hover:border-card-border/80 transition-colors">
          <div
            style={{ width: `${percent}%` }}
            className="h-full bg-secondary rounded-full transition-all duration-75"
          />
        </div>
        {/* Thumb */}
        <div
          style={{ left: `${percent}%` }}
          className="absolute -translate-x-3/4 w-3.5 h-4 bg-[rgba(255,255,255,0.1)] backdrop-blur-md rounded-xl border border-card-border/60 shadow-md group-hover:scale-110 group-active:scale-125 transition-transform duration-100"
        />
      </div>
    </div>
  );
};
