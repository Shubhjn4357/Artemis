'use client';

import React from 'react';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { FaSliders, FaLayerGroup } from 'react-icons/fa6';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface SubdivisionModifierSectionProps {
  level: number;
  onChangeLevel: (level: number) => void;
  onIncreaseBaseSubdivision: () => void;
}

/**
 * Subdivision Modifier Section displayed when in Blueprint Smooth & Edit mode.
 * Matches Screenshot 2026-10-12 211832.
 */
export const SubdivisionModifierSection: React.FC<SubdivisionModifierSectionProps> = ({
  level,
  onChangeLevel,
  onIncreaseBaseSubdivision,
}) => {
  return (
    <div className="space-y-3 pb-3 border-b border-card-border/50 text-secondary text-xs select-none">
      <div className="flex items-center justify-between text-foreground">
        <div className="flex items-center space-x-1.5 font-semibold text-[11px]">
          <FaLayerGroup className="text-primary text-xs" />
          <span>Subdivision Modifier</span>
        </div>
      </div>

      {/* Level Slider */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[10px] text-secondary/80">Level</span>
          <span className="font-mono text-foreground font-semibold">{level}</span>
        </div>
        <CustomSlider
          min={0}
          max={4}
          step={1}
          value={level}
          onChange={onChangeLevel}
        />
      </div>

      {/* Increase Base Subdivision Button */}
      <button
        onClick={() => {
          onIncreaseBaseSubdivision();
          toast.success('Increased base geometry subdivision');
        }}
        className="w-full mt-2 py-1.5 bg-elevated hover:bg-elevated-hover border border-card-border/70 text-foreground rounded-lg font-medium text-xs transition-colors cursor-pointer flex items-center justify-center space-x-1.5 shadow-xs"
      >
        <FaSliders className="text-[11px] text-primary" />
        <span>Increase Base Subdivision</span>
      </button>
    </div>
  );
};
