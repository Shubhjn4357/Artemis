'use client';

import React, { useState } from 'react';
import { MaterialConfig, MaterialPreset } from '@/lib/studio3d/engine';
import { FaPalette, FaBookmark, FaLightbulb, FaLinkSlash } from 'react-icons/fa6';
import { saveCustomMaterial } from '@/lib/studio3d/lib/customMaterialsStore';
import { MaterialShadingSection } from './MaterialShadingSection';
import { MaterialTextureSection } from './MaterialTextureSection';
import { CustomColorPicker } from '@/components/studio3d/ui/CustomColorPicker';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { FloatingLightingCard } from './FloatingLightingCard';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface ObjectMaterialSectionProps {
  objectId: string;
  objectName: string;
  material: MaterialConfig;
  linkedAssetId?: string;
  onUpdateMaterial: (id: string, mat: Partial<MaterialConfig>) => void;
  onOpenShaderEditor?: () => void;
  onUnlinkAsset?: () => void;
}

const PRESET_OPTIONS: Array<{ value: MaterialPreset; label: string }> = [
  { value: 'standard', label: 'Standard PBR' },
  { value: 'glass', label: 'Physical Glass' },
  { value: 'chrome', label: 'Metallic Chrome' },
  { value: 'clay', label: 'Matte Clay' },
  { value: 'neon', label: 'Neon Glow' },
  { value: 'hologram', label: 'Hologram Glitch' },
  { value: 'toon', label: 'Anime Cel Shading' },
  { value: 'iridescent', label: 'Iridescent Film' },
  { value: 'lava', label: 'Lava Magma' },
  { value: 'wireframeGrid', label: 'Cyber Matrix Grid' },
  { value: 'liquidChrome', label: 'Liquid Mercury' },
];

/**
 * Material editor section for standard and advanced PBR shader parameters.
 */
export const ObjectMaterialSection: React.FC<ObjectMaterialSectionProps> = ({
  objectId,
  objectName,
  material,
  linkedAssetId,
  onUpdateMaterial,
  onOpenShaderEditor,
  onUnlinkAsset,
}) => {
  const [lightingCardOpen, setLightingCardOpen] = useState(false);

  const handleSaveMaterial = () => {
    const matName = `${objectName} Material`;
    saveCustomMaterial(matName, material);
    toast.success(`Saved "${matName}" to Library`);
  };

  return (
    <div className="relative space-y-2.5 text-secondary">
      <div className="flex items-center justify-between text-foreground">
        <div className="flex items-center space-x-1.5 font-semibold text-[11px]">
          <FaPalette className="text-primary text-xs" />
          <span>Material Shaders</span>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setLightingCardOpen((v) => !v)}
            className="flex items-center space-x-1 text-[10px] text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
            title="Open Blueprint Lighting Card"
          >
            <FaLightbulb className="text-[10px]" />
            <span>Lighting</span>
          </button>
          <button
            onClick={handleSaveMaterial}
            className="flex items-center space-x-1 text-[10px] text-primary hover:underline cursor-pointer"
          >
            <FaBookmark className="text-[9px]" />
            <span>Save</span>
          </button>
        </div>
      </div>

      {/* Blueprint Linked Material Asset Indicator */}
      {linkedAssetId && (
        <div className="flex items-center justify-between px-2 py-1.5 bg-elevated/70 rounded-lg border border-card-border/60 text-[11px]">
          <div className="flex items-center space-x-2">
            <span
              className="w-3 h-3 rounded-full border border-card-border/80 shadow-xs"
              style={{ backgroundColor: material.color || '#f472b6' }}
            />
            <span className="font-medium text-foreground">{linkedAssetId}</span>
          </div>
          {onUnlinkAsset && (
            <button
              onClick={onUnlinkAsset}
              title="Unlink Material Asset"
              className="p-1 text-secondary hover:text-foreground hover:bg-elevated rounded transition-colors cursor-pointer"
            >
              <FaLinkSlash className="text-[10px]" />
            </button>
          )}
        </div>
      )}

      {/* Blueprint Floating Lighting Card Popover */}
      {lightingCardOpen && (
        <div className="absolute right-full top-0 mr-3 z-50">
          <FloatingLightingCard
            material={material}
            onUpdateMaterial={(part) => onUpdateMaterial(objectId, part)}
            onClose={() => setLightingCardOpen(false)}
          />
        </div>
      )}

      {/* Preset Selector */}
      <div className="space-y-1">
        <label className="text-[10px] text-secondary">Shader Preset</label>
        <select
          value={material.preset || 'standard'}
          onChange={(e) => {
            const p = e.target.value as MaterialPreset;
            onUpdateMaterial(objectId, {
              preset: p,
              shadingType: p === 'glass' || p === 'chrome' ? 'physical' : p === 'clay' ? 'lambert' : ['hologram', 'toon', 'iridescent', 'lava', 'wireframeGrid', 'liquidChrome'].includes(p) ? 'shader' : 'standard',
              shaderPreset: p === 'iridescent' ? 'fresnelGlow' : p,
              transparent: p === 'glass' || p === 'hologram',
              transmission: p === 'glass' ? 0.95 : 0,
              metalness: p === 'chrome' ? 0.98 : material.metalness,
              roughness: p === 'chrome' ? 0.02 : p === 'clay' ? 0.85 : material.roughness,
            });
            toast.success(`Preset set to ${p}`);
          }}
          className="w-full bg-elevated border border-card-border/60 rounded px-2 py-1 text-xs text-foreground focus:outline-none cursor-pointer"
        >
          {PRESET_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Base Color with CustomColorPicker */}
      <CustomColorPicker
        label="Base Color"
        value={material.color || '#e87d0d'}
        onChange={(hex) => onUpdateMaterial(objectId, { color: hex })}
      />

      {/* Roughness with CustomSlider */}
      <CustomSlider
        label="Roughness"
        min={0}
        max={1}
        step={0.02}
        value={material.roughness ?? 0.3}
        onChange={(val) => onUpdateMaterial(objectId, { roughness: val })}
      />

      {/* Metalness with CustomSlider */}
      <CustomSlider
        label="Metalness"
        min={0}
        max={1}
        step={0.02}
        value={material.metalness ?? 0.1}
        onChange={(val) => onUpdateMaterial(objectId, { metalness: val })}
      />

      {/* Glass Transmission with CustomSlider */}
      <CustomSlider
        label="Glass Transmission"
        min={0}
        max={1}
        step={0.05}
        value={material.transmission ?? 0}
        onChange={(val) =>
          onUpdateMaterial(objectId, {
            transmission: val,
            transparent: val > 0,
            shadingType: val > 0 ? 'physical' : material.shadingType,
          })
        }
      />

      {/* Wireframe toggle */}
      <div className="flex items-center justify-between">
        <span>Wireframe View</span>
        <button
          onClick={() => onUpdateMaterial(objectId, { wireframe: !material.wireframe })}
          className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
            material.wireframe ? 'bg-primary text-white' : 'bg-elevated text-secondary'
          }`}
        >
          {material.wireframe ? 'Active' : 'Solid'}
        </button>
      </div>

      {/* Procedural Textures & Gradient Layers */}
      <MaterialTextureSection
        objectId={objectId}
        material={material}
        onUpdateMaterial={onUpdateMaterial}
      />

      {/* Shading Model & PBR Details */}
      <MaterialShadingSection
        objectId={objectId}
        material={material}
        onUpdateMaterial={onUpdateMaterial}
        onOpenShaderEditor={onOpenShaderEditor}
      />
    </div>
  );
};
