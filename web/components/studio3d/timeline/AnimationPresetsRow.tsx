'use client';

import React from 'react';
import {
  FaArrowRight,
  FaArrowsRotate,
  FaDownLeftAndUpRightToCenter,
  FaArrowUp,
  FaRotateRight,
  FaBasketball,
} from 'react-icons/fa6';

export type PresetAnimationType =
  | 'Slide in'
  | 'Rotate'
  | 'Scale Out'
  | 'Jump'
  | 'Jump Rotate'
  | 'Bounce';

interface AnimationPresetsRowProps {
  onSelectPreset: (preset: PresetAnimationType) => void;
}

/**
 * Blueprint Animation Quick Presets Strip.
 * Matches Blueprint Screenshot 2026-10-12 212141.
 */
export const AnimationPresetsRow: React.FC<AnimationPresetsRowProps> = ({
  onSelectPreset,
}) => {
  const presets: { id: PresetAnimationType; icon: React.ReactNode }[] = [
    { id: 'Slide in', icon: <FaArrowRight /> },
    { id: 'Rotate', icon: <FaArrowsRotate /> },
    { id: 'Scale Out', icon: <FaDownLeftAndUpRightToCenter /> },
    { id: 'Jump', icon: <FaArrowUp /> },
    { id: 'Jump Rotate', icon: <FaRotateRight /> },
    { id: 'Bounce', icon: <FaBasketball /> },
  ];

  return (
    <div className="flex flex-col items-center justify-center p-6 space-y-3.5 select-none w-full h-full">
      <span className="text-secondary/70 text-xs font-medium">
        Get started with a quick preset.
      </span>

      <div className="flex items-center space-x-3 overflow-x-auto max-w-full pb-1">
        {presets.map((p) => (
          <button
            key={p.id}
            onClick={() => onSelectPreset(p.id)}
            className="group flex flex-col items-center justify-center w-20 h-20 bg-elevated/70 hover:bg-elevated hover:border-primary/50 border border-card-border/60 rounded-xl transition-all cursor-pointer p-2 shadow-xs hover:scale-105"
          >
            <div className="w-8 h-8 rounded-lg bg-surface flex items-center justify-center text-secondary group-hover:text-primary transition-colors text-xs mb-1.5 shadow-inner">
              {p.icon}
            </div>
            <span className="text-[10px] text-secondary group-hover:text-foreground font-medium text-center line-clamp-1">
              {p.id}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
