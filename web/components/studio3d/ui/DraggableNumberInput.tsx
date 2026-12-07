'use client';

import React, { useState, useRef, useEffect } from 'react';

interface DraggableNumberInputProps {
  value: number;
  label?: string;
  min?: number;
  max?: number;
  step?: number;
  dragSensitivity?: number;
  unit?: string;
  onChange: (value: number) => void;
  className?: string;
}

/**
 * Scrubbable number input allowing both click-to-edit and horizontal drag scrub.
 */
export const DraggableNumberInput: React.FC<DraggableNumberInputProps> = ({
  value,
  label,
  min,
  max,
  step = 0.1,
  dragSensitivity = 0.05,
  unit = '',
  onChange,
  className = '',
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [textValue, setTextValue] = useState(String(value));
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const startValRef = useRef(value);

  useEffect(() => {
    if (!isEditing) {
      setTextValue(String(Number(value.toFixed(2))));
    }
  }, [value, isEditing]);

  const clamp = (val: number): number => {
    let res = val;
    if (min !== undefined) res = Math.max(min, res);
    if (max !== undefined) res = Math.min(max, res);
    return Number(res.toFixed(3));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isEditing) return;
    isDraggingRef.current = false;
    startXRef.current = e.clientX;
    startValRef.current = value;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startXRef.current;
      if (Math.abs(deltaX) > 3) {
        isDraggingRef.current = true;
        const multiplier = moveEvent.shiftKey ? 0.2 : moveEvent.altKey ? 5 : 1;
        const change = deltaX * step * dragSensitivity * multiplier;
        const newVal = clamp(startValRef.current + change);
        onChange(newVal);
      }
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const handleCommit = () => {
    setIsEditing(false);
    const parsed = parseFloat(textValue);
    if (!isNaN(parsed)) {
      onChange(clamp(parsed));
    } else {
      setTextValue(String(value));
    }
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onClick={() => {
        if (!isDraggingRef.current) setIsEditing(true);
      }}
      title="Click to type, or drag horizontally to scrub value"
      className={`flex items-center bg-elevated rounded-lg px-2 py-1 border border-card-border/60 hover:border-primary/50 text-xs transition-colors cursor-ew-resize select-none ${className}`}
    >
      {label && (
        <span className="text-[10px] text-secondary font-mono mr-1.5 uppercase shrink-0">
          {label}
        </span>
      )}

      {isEditing ? (
        <input
          type="number"
          step={step}
          value={textValue}
          autoFocus
          onBlur={handleCommit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleCommit();
            if (e.key === 'Escape') {
              setIsEditing(false);
              setTextValue(String(value));
            }
          }}
          onChange={(e) => setTextValue(e.target.value)}
          className="w-full bg-transparent text-right font-mono text-[11px] text-foreground focus:outline-none cursor-text"
        />
      ) : (
        <span className="w-full text-right font-mono text-[11px] text-foreground truncate">
          {value.toFixed(2)}
          {unit}
        </span>
      )}
    </div>
  );
};
