'use client';

import React from 'react';
import { LightConfig, LightType, Vec3 } from '@/lib/studio3d/engine';
import { CustomColorPicker } from '@/components/studio3d/ui/CustomColorPicker';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { FaLightbulb, FaSun, FaTrashCan } from 'react-icons/fa6';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface LightInspectorProps {
  light: LightConfig;
  onUpdateLight: (id: string, partial: Partial<LightConfig>) => void;
  onRemoveLight?: (id: string) => void;
}

const LIGHT_TYPE_LABELS: Record<LightType, string> = {
  ambient: 'Ambient Diffuse',
  directional: 'Sun Directional',
  point: 'Omni Point Light',
  spot: 'Conical Spotlight',
};

/**
 * Dedicated inspector panel for configuring scene lights (Color, Intensity, Shadows, Position).
 */
export const LightInspector: React.FC<LightInspectorProps> = ({
  light,
  onUpdateLight,
  onRemoveLight,
}) => {
  const handleUpdate = (partial: Partial<LightConfig>) => {
    onUpdateLight(light.id, partial);
  };

  const handlePositionChange = (axis: 0 | 1 | 2, val: number) => {
    const pos = [...(light.position || [0, 5, 0])] as Vec3;
    pos[axis] = val;
    handleUpdate({ position: pos });
  };

  return (
    <div className="flex flex-col space-y-3.5 p-3 text-xs select-none">
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-card-border/60 text-foreground">
        <div className="flex items-center space-x-2">
          <FaLightbulb className="text-amber-400 text-sm" />
          <span className="font-semibold text-xs capitalize">{light.type} Light</span>
        </div>
        {onRemoveLight && (
          <button
            onClick={() => {
              onRemoveLight(light.id);
              toast.info(`Removed ${light.type} light`);
            }}
            className="p-1.5 rounded-lg text-secondary hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
            title="Delete Light"
          >
            <FaTrashCan className="text-xs" />
          </button>
        )}
      </div>

      {/* Light Type Description */}
      <div className="p-2 rounded-lg bg-elevated/50 border border-card-border/40 text-[11px] text-secondary flex items-center justify-between">
        <span>Light Mode</span>
        <span className="text-foreground font-medium">{LIGHT_TYPE_LABELS[light.type]}</span>
      </div>

      {/* Light Color */}
      <CustomColorPicker
        label="Light Tint"
        value={light.color || '#ffffff'}
        onChange={(hex) => handleUpdate({ color: hex })}
      />

      {/* Light Intensity */}
      <CustomSlider
        label="Luminous Intensity"
        min={0}
        max={5}
        step={0.1}
        value={light.intensity}
        onChange={(val) => handleUpdate({ intensity: val })}
      />

      {/* Cast Shadow Toggle */}
      {light.type !== 'ambient' && (
        <div className="flex items-center justify-between pt-1 border-t border-card-border/40">
          <span className="text-secondary">Cast Shadows</span>
          <button
            onClick={() => handleUpdate({ castShadow: !light.castShadow })}
            className={`px-2.5 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
              light.castShadow ? 'bg-primary text-white shadow-sm' : 'bg-elevated text-secondary'
            }`}
          >
            {light.castShadow ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      )}

      {/* Light Position */}
      {light.type !== 'ambient' && (
        <div className="space-y-2 pt-2 border-t border-card-border/40 text-secondary">
          <span className="font-semibold text-foreground text-[11px]">Source Position</span>
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <span className="text-[10px] text-secondary/70">X</span>
              <input
                type="number"
                step="0.5"
                value={light.position?.[0] ?? 0}
                onChange={(e) => handlePositionChange(0, parseFloat(e.target.value) || 0)}
                className="w-full bg-elevated border border-card-border rounded px-1.5 py-1 text-xs text-foreground font-mono focus:outline-none"
              />
            </div>
            <div>
              <span className="text-[10px] text-secondary/70">Y</span>
              <input
                type="number"
                step="0.5"
                value={light.position?.[1] ?? 5}
                onChange={(e) => handlePositionChange(1, parseFloat(e.target.value) || 0)}
                className="w-full bg-elevated border border-card-border rounded px-1.5 py-1 text-xs text-foreground font-mono focus:outline-none"
              />
            </div>
            <div>
              <span className="text-[10px] text-secondary/70">Z</span>
              <input
                type="number"
                step="0.5"
                value={light.position?.[2] ?? 0}
                onChange={(e) => handlePositionChange(2, parseFloat(e.target.value) || 0)}
                className="w-full bg-elevated border border-card-border rounded px-1.5 py-1 text-xs text-foreground font-mono focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
