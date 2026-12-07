'use client';

import React from 'react';
import { LightConfig, LightType } from '@/lib/studio3d/engine';
import { FaLightbulb, FaPlus, FaTrashCan, FaSun } from 'react-icons/fa6';
import { Tooltip } from '@/components/studio3d/ui/Tooltip';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface GlobalLightsSectionProps {
  lights: LightConfig[];
  onAddLight: (type: LightType) => void;
  onUpdateLight: (id: string, partial: Partial<LightConfig>) => void;
  onRemoveLight?: (id: string) => void;
}

/**
 * Lighting manager section for adding, configuring, and removing scene lights.
 */
export const GlobalLightsSection: React.FC<GlobalLightsSectionProps> = ({
  lights,
  onAddLight,
  onUpdateLight,
  onRemoveLight,
}) => {
  return (
    <div className="space-y-2.5 pb-3 border-b border-card-border/50 text-secondary">
      <div className="flex items-center justify-between text-foreground">
        <div className="flex items-center space-x-1.5 font-semibold text-[11px]">
          <FaLightbulb className="text-yellow-400 text-xs" />
          <span>Lights ({lights.length})</span>
        </div>
        <Tooltip content="Add Point Light" side="left">
          <button
            onClick={() => {
              onAddLight('point');
              toast.success('Added Point Light');
            }}
            className="p-1 hover:text-foreground cursor-pointer"
          >
            <FaPlus className="text-[10px]" />
          </button>
        </Tooltip>
      </div>

      <div className="space-y-2 max-h-40 overflow-y-auto">
        {lights.map((l) => (
          <div
            key={l.id}
            className="p-2 rounded-lg bg-elevated/50 border border-card-border/60 space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5">
                <FaSun className="text-yellow-400 text-[10px]" />
                <span className="font-semibold text-foreground capitalize text-[11px]">
                  {l.type} Light
                </span>
              </div>
              {onRemoveLight && lights.length > 1 && (
                <button
                  onClick={() => {
                    onRemoveLight(l.id);
                    toast.info(`Removed ${l.type} light`);
                  }}
                  className="p-1 hover:text-rose-400 cursor-pointer"
                  title="Delete light"
                >
                  <FaTrashCan className="text-[10px]" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between">
              <span>Color</span>
              <input
                type="color"
                value={l.color || '#ffffff'}
                onChange={(e) => onUpdateLight(l.id, { color: e.target.value })}
                className="w-4 h-4 rounded border border-card-border cursor-pointer bg-transparent"
              />
            </div>

            <CustomSlider
              label="Intensity"
              min={0}
              max={4}
              step={0.1}
              value={l.intensity ?? 1}
              onChange={(val) => onUpdateLight(l.id, { intensity: val })}
            />
          </div>
        ))}
      </div>
    </div>
  );
};
