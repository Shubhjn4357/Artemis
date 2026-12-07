'use client';

import React from 'react';
import { Vec3 } from '@/lib/studio3d/engine';
import { DraggableNumberInput } from '@/components/studio3d/ui/DraggableNumberInput';

interface ObjectTransformSectionProps {
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  onUpdateTransform: (pos?: Vec3, rot?: Vec3, scale?: Vec3) => void;
}

/**
 * Coordinate transform section (Position, Rotation, Scale) for the selected 3D object.
 */
export const ObjectTransformSection: React.FC<ObjectTransformSectionProps> = ({
  position,
  rotation,
  scale,
  onUpdateTransform,
}) => {
  const handleVecChange = (
    channel: 'pos' | 'rot' | 'scale',
    axisIndex: number,
    value: number
  ) => {
    if (channel === 'pos') {
      const pos = [...position] as Vec3;
      pos[axisIndex] = value;
      onUpdateTransform(pos);
    } else if (channel === 'rot') {
      const rot = [...rotation] as Vec3;
      rot[axisIndex] = value;
      onUpdateTransform(undefined, rot);
    } else if (channel === 'scale') {
      const scl = [...scale] as Vec3;
      scl[axisIndex] = value;
      onUpdateTransform(undefined, undefined, scl);
    }
  };

  return (
    <div className="space-y-2 pb-3 border-b border-card-border/50 text-secondary">
      <span className="font-semibold text-foreground text-[11px]">Transform</span>

      {/* Position */}
      <div className="space-y-1">
        <span className="text-[10px] text-secondary/80">Position</span>
        <div className="grid grid-cols-3 gap-1">
          {['X', 'Y', 'Z'].map((axis, i) => (
            <DraggableNumberInput
              key={`pos-${axis}`}
              label={axis}
              step={0.1}
              value={position[i]}
              onChange={(val) => handleVecChange('pos', i, val)}
            />
          ))}
        </div>
      </div>

      {/* Rotation */}
      <div className="space-y-1">
        <span className="text-[10px] text-secondary/80">Rotation</span>
        <div className="grid grid-cols-3 gap-1">
          {['X', 'Y', 'Z'].map((axis, i) => (
            <DraggableNumberInput
              key={`rot-${axis}`}
              label={axis}
              step={0.05}
              value={rotation[i]}
              onChange={(val) => handleVecChange('rot', i, val)}
            />
          ))}
        </div>
      </div>

      {/* Scale */}
      <div className="space-y-1">
        <span className="text-[10px] text-secondary/80">Scale</span>
        <div className="grid grid-cols-3 gap-1">
          {['X', 'Y', 'Z'].map((axis, i) => (
            <DraggableNumberInput
              key={`scale-${axis}`}
              label={axis}
              step={0.05}
              min={0.01}
              value={scale[i]}
              onChange={(val) => handleVecChange('scale', i, val)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
