'use client';

import React from 'react';
import { MaterialConfig, ShadingType } from '@/lib/studio3d/engine';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { CustomColorPicker } from '@/components/studio3d/ui/CustomColorPicker';
import { FaXmark, FaLightbulb } from 'react-icons/fa6';

interface FloatingLightingCardProps {
  material: MaterialConfig;
  onUpdateMaterial: (partial: Partial<MaterialConfig>) => void;
  onClose: () => void;
}

/**
 * Blueprint Floating Lighting Card matching Screenshot 2026-10-12 212037.
 * Provides physical PBR lighting properties: Roughness, Metalness, Reflectivity,
 * Emissive, Clearcoat, Sheen, Iridescence, IOR, and Occlusion.
 */
export const FloatingLightingCard: React.FC<FloatingLightingCardProps> = ({
  material,
  onUpdateMaterial,
  onClose,
}) => {
  const shading = material.shadingType || 'physical';
  const roughness = material.roughness ?? 0.6;
  const metalness = material.metalness ?? 0.2;
  const reflectivity = material.reflectivity ?? 0.2;
  const clearcoat = material.clearcoat ?? 0.0;
  const sheen = material.sheen ?? 0.0;
  const iridescence = material.iridescence ?? 0.0;
  const ior = material.ior ?? 1.5;
  const emissive = material.emissive || '#000000';
  const emissiveIntensity = material.emissiveIntensity ?? 1.0;

  return (
    <div className="w-64 bg-elevated/95 border border-card-border/80 rounded-2xl shadow-2xl p-3.5 backdrop-blur-xl text-xs select-none z-50 flex flex-col space-y-3 animate-in fade-in zoom-in-95 duration-150">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-card-border/60">
        <div className="flex items-center space-x-1.5 font-semibold text-foreground text-xs">
          <FaLightbulb className="text-amber-400 text-xs" />
          <span>Lighting</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded text-secondary hover:text-foreground hover:bg-surface transition-colors cursor-pointer"
        >
          <FaXmark className="text-xs" />
        </button>
      </div>

      {/* Shading Type */}
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-secondary font-medium">Type</span>
        <select
          value={shading}
          onChange={(e) => onUpdateMaterial({ shadingType: e.target.value as ShadingType })}
          className="w-32 px-2 py-1 bg-surface border border-card-border/70 rounded-lg text-foreground text-[11px] focus:outline-none cursor-pointer font-medium"
        >
          <option value="physical">Physical</option>
          <option value="standard">Standard</option>
          <option value="phong">Phong</option>
          <option value="toon">Toon</option>
        </select>
      </div>

      {/* Roughness */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">Roughness</span>
          <span className="font-mono text-foreground">{roughness.toFixed(2)}</span>
        </div>
        <CustomSlider
          min={0}
          max={1}
          step={0.02}
          value={roughness}
          onChange={(val) => onUpdateMaterial({ roughness: val })}
        />
      </div>

      {/* Metalness */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">Metalness</span>
          <span className="font-mono text-foreground">{metalness.toFixed(2)}</span>
        </div>
        <CustomSlider
          min={0}
          max={1}
          step={0.02}
          value={metalness}
          onChange={(val) => onUpdateMaterial({ metalness: val })}
        />
      </div>

      {/* Reflectivity */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">Reflectivity</span>
          <span className="font-mono text-foreground">{reflectivity.toFixed(2)}</span>
        </div>
        <CustomSlider
          min={0}
          max={1}
          step={0.02}
          value={reflectivity}
          onChange={(val) => onUpdateMaterial({ reflectivity: val })}
        />
      </div>

      {/* Emissive */}
      <div className="flex items-center justify-between pt-1 border-t border-card-border/40">
        <span className="text-secondary/80">Emissive</span>
        <CustomColorPicker
          value={emissive}
          onChange={(hex) => onUpdateMaterial({ emissive: hex })}
        />
      </div>

      {/* Emissive Intensity */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">Emissive Intensity</span>
          <span className="font-mono text-foreground">{emissiveIntensity.toFixed(1)}</span>
        </div>
        <CustomSlider
          min={0}
          max={5}
          step={0.1}
          value={emissiveIntensity}
          onChange={(val) => onUpdateMaterial({ emissiveIntensity: val })}
        />
      </div>

      {/* Clearcoat */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">Clearcoat</span>
          <span className="font-mono text-foreground">{clearcoat.toFixed(2)}</span>
        </div>
        <CustomSlider
          min={0}
          max={1}
          step={0.05}
          value={clearcoat}
          onChange={(val) => onUpdateMaterial({ clearcoat: val })}
        />
      </div>

      {/* Sheen */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">Sheen</span>
          <span className="font-mono text-foreground">{sheen.toFixed(2)}</span>
        </div>
        <CustomSlider
          min={0}
          max={1}
          step={0.05}
          value={sheen}
          onChange={(val) => onUpdateMaterial({ sheen: val })}
        />
      </div>

      {/* Iridescence */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">Iridescence</span>
          <span className="font-mono text-foreground">{iridescence.toFixed(2)}</span>
        </div>
        <CustomSlider
          min={0}
          max={1}
          step={0.05}
          value={iridescence}
          onChange={(val) => onUpdateMaterial({ iridescence: val })}
        />
      </div>

      {/* IOR */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-secondary/80">IOR</span>
          <span className="font-mono text-foreground">{ior.toFixed(2)}</span>
        </div>
        <CustomSlider
          min={1.0}
          max={2.5}
          step={0.02}
          value={ior}
          onChange={(val) => onUpdateMaterial({ ior: val })}
        />
      </div>

      {/* Occlusion */}
      <div className="flex items-center justify-between pt-1 border-t border-card-border/40">
        <span className="text-secondary/80">Occlusion</span>
        <div className="flex bg-surface rounded-lg p-0.5 border border-card-border/50 text-[10px]">
          <button
            onClick={() => onUpdateMaterial({ wireframe: false })}
            className="px-2 py-0.5 rounded bg-elevated text-foreground font-semibold cursor-pointer"
          >
            On
          </button>
          <button
            onClick={() => onUpdateMaterial({ wireframe: true })}
            className="px-2 py-0.5 rounded text-secondary hover:text-foreground cursor-pointer"
          >
            Off
          </button>
        </div>
      </div>
    </div>
  );
};
