'use client';

import React from 'react';
import { MaterialConfig } from '@/lib/studio3d/engine';

interface ObjectVisibilitySectionProps {
  material: MaterialConfig;
  onUpdateMaterial: (mat: Partial<MaterialConfig>) => void;
}

/**
 * Blueprint Object Visibility Inspector matching Screenshot 2026-10-12 211751.
 * Controls Wireframe (Show/Hide), Shading (Normal/Flat), and Sides (Both/Front/Back).
 */
export const ObjectVisibilitySection: React.FC<ObjectVisibilitySectionProps> = ({
  material,
  onUpdateMaterial,
}) => {
  return (
    <div className="space-y-2 pt-1 border-t border-card-border/50 text-secondary text-xs select-none">
      <span className="font-semibold text-foreground text-[11px] uppercase tracking-wider">
        Visibility
      </span>

      <div className="flex items-center justify-between text-[11px]">
        <span>Wireframe</span>
        <div className="flex items-center space-x-1 bg-elevated/70 p-0.5 rounded-lg border border-card-border/50">
          <button
            onClick={() => onUpdateMaterial({ wireframe: true })}
            className={`px-2 py-0.5 rounded text-[10px] cursor-pointer transition-colors ${
              material.wireframe
                ? 'bg-surface text-primary shadow-xs font-semibold'
                : 'hover:text-foreground'
            }`}
          >
            Show
          </button>
          <button
            onClick={() => onUpdateMaterial({ wireframe: false })}
            className={`px-2 py-0.5 rounded text-[10px] cursor-pointer transition-colors ${
              !material.wireframe
                ? 'bg-surface text-primary shadow-xs font-semibold'
                : 'hover:text-foreground'
            }`}
          >
            Hide
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px]">
        <span>Shading</span>
        <div className="flex items-center space-x-1 bg-elevated/70 p-0.5 rounded-lg border border-card-border/50">
          <button
            onClick={() => onUpdateMaterial({ flatShading: false })}
            className={`px-2 py-0.5 rounded text-[10px] cursor-pointer transition-colors ${
              !material.flatShading
                ? 'bg-surface text-primary shadow-xs font-semibold'
                : 'hover:text-foreground'
            }`}
          >
            Normal
          </button>
          <button
            onClick={() => onUpdateMaterial({ flatShading: true })}
            className={`px-2 py-0.5 rounded text-[10px] cursor-pointer transition-colors ${
              material.flatShading
                ? 'bg-surface text-primary shadow-xs font-semibold'
                : 'hover:text-foreground'
            }`}
          >
            Flat
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px]">
        <span>Sides</span>
        <div className="flex items-center space-x-1 bg-elevated/70 p-0.5 rounded-lg border border-card-border/50">
          {(['both', 'front', 'back'] as const).map((side) => (
            <button
              key={side}
              onClick={() => onUpdateMaterial({ side })}
              className={`px-2 py-0.5 rounded text-[10px] capitalize cursor-pointer transition-colors ${
                (material.side || 'front') === side
                  ? 'bg-surface text-primary shadow-xs font-semibold'
                  : 'hover:text-foreground'
              }`}
            >
              {side}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
