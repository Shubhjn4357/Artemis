'use client';

import React from 'react';
import { MaterialConfig, ShadingType } from '@/lib/studio3d/engine';
import { FaSliders, FaSun } from 'react-icons/fa6';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { CustomColorPicker } from '@/components/studio3d/ui/CustomColorPicker';

interface MaterialShadingSectionProps {
  objectId: string;
  material: MaterialConfig;
  onUpdateMaterial: (id: string, mat: Partial<MaterialConfig>) => void;
  onOpenShaderEditor?: () => void;
}

const SHADING_OPTIONS: Array<{ value: ShadingType; label: string }> = [
  { value: 'standard', label: 'Standard PBR' },
  { value: 'physical', label: 'Physical PBR' },
  { value: 'phong', label: 'Blinn-Phong' },
  { value: 'lambert', label: 'Lambert Diffuse' },
  { value: 'toon', label: 'Stylized Toon' },
  { value: 'shader', label: 'Custom GLSL Shader' },
];

/**
 * Advanced shading model selector and PBR parameters (Clearcoat, Sheen, IOR, Emissive).
 */
export const MaterialShadingSection: React.FC<MaterialShadingSectionProps> = ({
  objectId,
  material,
  onUpdateMaterial,
  onOpenShaderEditor
}) => {
  const shading = material.shadingType || 'standard';

  return (
    <div className="space-y-2.5 pt-2 border-t border-card-border/50 text-secondary">
      <div className="flex items-center justify-between text-foreground">
        <div className="flex items-center space-x-1.5 font-semibold text-[11px]">
          <FaSliders className="text-primary text-xs" />
          <span>Shading Model</span>
        </div>
        <span className="text-[10px] text-secondary font-mono capitalize">{shading}</span>
      </div>

      {/* Shading Type Dropdown */}
      <div className="space-y-1">
        <select
          value={shading}
          onChange={(e) => onUpdateMaterial(objectId, { shadingType: e.target.value as ShadingType })}
          className="w-full bg-elevated border border-card-border/60 rounded px-2 py-1 text-xs text-foreground focus:outline-none cursor-pointer"
        >
          {SHADING_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {shading === 'shader' && onOpenShaderEditor && (
          <button
            onClick={onOpenShaderEditor}
            className="w-full mt-2 py-1.5 px-3 rounded-lg bg-primary/20 hover:bg-primary/30 text-primary border border-primary/40 font-mono text-xs flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
          >
            <span>Open GLSL Shader Lab</span>
          </button>
        )}
      </div>

      {/* Physical PBR Controls (Clearcoat, Sheen, IOR) */}
      {shading === 'physical' && (
        <div className="space-y-2 p-2 bg-elevated/40 rounded-lg border border-card-border/40">
          <CustomSlider
            label="Clearcoat"
            min={0}
            max={1}
            step={0.05}
            value={material.clearcoat ?? 0}
            onChange={(val) => onUpdateMaterial(objectId, { clearcoat: val })}
          />
          <CustomSlider
            label="Index of Refraction"
            min={1.0}
            max={2.5}
            step={0.05}
            value={material.ior ?? 1.5}
            onChange={(val) => onUpdateMaterial(objectId, { ior: val })}
          />
          <CustomSlider
            label="Cloth Sheen"
            min={0}
            max={1}
            step={0.05}
            value={material.sheen ?? 0}
            onChange={(val) => onUpdateMaterial(objectId, { sheen: val })}
          />
        </div>
      )}

      {/* Blinn-Phong Controls */}
      {shading === 'phong' && (
        <div className="space-y-2 p-2 bg-elevated/40 rounded-lg border border-card-border/40">
          <CustomSlider
            label="Shininess"
            min={1}
            max={150}
            step={2}
            value={material.shininess ?? 30}
            onChange={(val) => onUpdateMaterial(objectId, { shininess: val })}
          />
          <CustomColorPicker
            label="Specular Highlight"
            value={material.specular || '#ffffff'}
            onChange={(hex) => onUpdateMaterial(objectId, { specular: hex })}
          />
        </div>
      )}

      {/* Emissive Glow Controls */}
      <div className="space-y-2 pt-1 border-t border-card-border/30">
        <CustomColorPicker
          label="Emissive Glow"
          value={material.emissive || '#000000'}
          onChange={(hex) => onUpdateMaterial(objectId, { emissive: hex })}
        />
        <CustomSlider
          label="Glow Intensity"
          min={0}
          max={3}
          step={0.1}
          value={material.emissiveIntensity ?? 0}
          onChange={(val) => onUpdateMaterial(objectId, { emissiveIntensity: val })}
        />
      </div>
    </div>
  );
};
