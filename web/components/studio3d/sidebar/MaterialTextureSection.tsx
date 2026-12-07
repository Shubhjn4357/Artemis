'use client';

import React from 'react';
import { MaterialConfig, TexturePatternType } from '@/lib/studio3d/engine';
import { FaLayerGroup } from 'react-icons/fa6';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';

interface MaterialTextureSectionProps {
  objectId: string;
  material: MaterialConfig;
  onUpdateMaterial: (id: string, mat: Partial<MaterialConfig>) => void;
}

const PATTERN_OPTIONS: Array<{ value: TexturePatternType; label: string }> = [
  { value: 'none', label: 'Solid Color' },
  { value: 'linear-gradient', label: 'Linear Gradient' },
  { value: 'radial-gradient', label: 'Radial Gradient' },
  { value: 'checker', label: 'Checkerboard' },
  { value: 'noise', label: 'Marble / Noise' },
  { value: 'grid', label: 'Matrix Grid' },
  { value: 'dots', label: 'Polka Dots' },
  { value: 'stripes', label: 'Diagonal Stripes' },
];

/**
 * Procedural texture and multi-stop gradient editor section.
 */
export const MaterialTextureSection: React.FC<MaterialTextureSectionProps> = ({
  objectId,
  material,
  onUpdateMaterial,
}) => {
  const pattern = material.texturePattern || 'none';
  const colors = material.gradientColors || ['#6366f1', '#ec4899'];
  const isGradient = pattern === 'linear-gradient' || pattern === 'radial-gradient';
  const isPattern = pattern !== 'none' && !isGradient;

  const handleColorChange = (index: number, newColor: string) => {
    const next = [...colors];
    next[index] = newColor;
    onUpdateMaterial(objectId, { gradientColors: next });
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-card-border/50 text-secondary">
      <div className="flex items-center justify-between text-foreground">
        <div className="flex items-center space-x-1.5 font-semibold text-[11px]">
          <FaLayerGroup className="text-primary text-xs" />
          <span>Texture Pattern</span>
        </div>
        <span className="text-[10px] text-secondary font-mono capitalize">{pattern}</span>
      </div>

      {/* Pattern Selector */}
      <select
        value={pattern}
        onChange={(e) =>
          onUpdateMaterial(objectId, {
            texturePattern: e.target.value as TexturePatternType,
            gradientColors: colors.length > 0 ? colors : ['#6366f1', '#ec4899'],
          })
        }
        className="w-full bg-elevated border border-card-border/60 rounded px-2 py-1 text-xs text-foreground focus:outline-none cursor-pointer"
      >
        {PATTERN_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      {/* Multi-stop Color Stops */}
      {pattern !== 'none' && (
        <div className="space-y-2 p-2 bg-elevated/40 rounded-lg border border-card-border/40">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-foreground">
              {isGradient ? 'Gradient Stops' : 'Pattern Colors'}
            </span>
            <div className="flex items-center space-x-1.5">
              <input
                type="color"
                value={colors[0] || '#6366f1'}
                onChange={(e) => handleColorChange(0, e.target.value)}
                className="w-5 h-5 rounded border border-card-border/60 cursor-pointer p-0 bg-transparent"
              />
              <input
                type="color"
                value={colors[1] || '#ec4899'}
                onChange={(e) => handleColorChange(1, e.target.value)}
                className="w-5 h-5 rounded border border-card-border/60 cursor-pointer p-0 bg-transparent"
              />
              {isGradient && (
                <input
                  type="color"
                  value={colors[2] || '#f59e0b'}
                  onChange={(e) => handleColorChange(2, e.target.value)}
                  className="w-5 h-5 rounded border border-card-border/60 cursor-pointer p-0 bg-transparent"
                />
              )}
            </div>
          </div>

          {/* Gradient Angle Slider */}
          {(pattern === 'linear-gradient' || pattern === 'stripes') && (
            <CustomSlider
              label="Angle"
              unit="°"
              min={0}
              max={360}
              step={5}
              formatDecimals={0}
              value={material.gradientAngle ?? 45}
              onChange={(val) => onUpdateMaterial(objectId, { gradientAngle: val })}
            />
          )}

          {/* Pattern Tile Scale */}
          {isPattern && (
            <CustomSlider
              label="Tile Scale"
              unit="x"
              min={1}
              max={8}
              step={0.5}
              formatDecimals={1}
              value={material.textureScale ?? 2}
              onChange={(val) => onUpdateMaterial(objectId, { textureScale: val })}
            />
          )}
        </div>
      )}
    </div>
  );
};
