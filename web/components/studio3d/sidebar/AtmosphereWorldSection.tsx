'use client';

import React from 'react';
import { EnvironmentConfig, EnvironmentPresetType } from '@/lib/studio3d/engine';
import { FaCloudSun, FaWater } from 'react-icons/fa6';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface AtmosphereWorldSectionProps {
  environment?: EnvironmentConfig;
  onUpdateEnvironment: (env: Partial<EnvironmentConfig>) => void;
}


const PRESET_OPTIONS: Array<{ value: EnvironmentPresetType; label: string }> = [
  { value: 'studioDark', label: 'Studio Dark' },
  { value: 'natureForest', label: 'Nature Forest' },
  { value: 'tropicalBeach', label: 'Tropical Beach' },
  { value: 'sunsetSky', label: 'Sunset Sky' },
  { value: 'clearSky', label: 'Clear Sky' },
  { value: 'cyberpunkNeon', label: 'Cyberpunk Neon' },
  { value: 'deepSpace', label: 'Deep Space' },
  { value: 'desertDunes', label: 'Desert Dunes' },
  { value: 'moodyMist', label: 'Moody Mist' },
  { value: 'cleanMinimal', label: 'Clean Minimal' },
];

/**
 * World environment inspector for HDRI reflections, atmospheric skies, and fog.
 */
export const AtmosphereWorldSection: React.FC<AtmosphereWorldSectionProps> = ({
  environment,
  onUpdateEnvironment,
}) => {
  const handlePresetChange = (preset: EnvironmentPresetType) => {
    onUpdateEnvironment({ preset });
    toast.success(`Environment: ${preset}`);
  };

  return (
    <div className="space-y-3 pb-3 border-b border-card-border/50 text-secondary">
      <div className="flex items-center justify-between text-foreground">
        <div className="flex items-center space-x-1.5 font-semibold text-[11px]">
          <FaCloudSun className="text-primary text-xs" />
          <span>World Atmosphere</span>
        </div>
        <span className="text-[10px] text-secondary font-mono">HDRI Reflection</span>
      </div>

      {/* Preset Selector */}
      <div className="space-y-1">
        <label className="text-[10px] text-secondary">Atmosphere Preset</label>
        <select
          value={environment?.preset || 'studioDark'}
          onChange={(e) => handlePresetChange(e.target.value as EnvironmentPresetType)}
          className="w-full bg-elevated border border-card-border/60 rounded-lg px-2.5 py-1.5 text-xs text-foreground focus:outline-none cursor-pointer"
        >
          {PRESET_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Background Color */}
      <div className="flex items-center justify-between">
        <span>Background Color</span>
        <div className="flex items-center space-x-2">
          <input
            type="color"
            value={environment?.background || '#1e1e24'}
            onChange={(e) => onUpdateEnvironment({ background: e.target.value })}
            className="w-5 h-5 rounded border border-card-border/60 cursor-pointer p-0 bg-transparent"
          />
          <span className="font-mono text-[10px] text-foreground uppercase">
            {(environment?.background || '#1e1e24').replace('#', '')}
          </span>
        </div>
      </div>

      {/* HDRI Reflection Intensity */}
      <CustomSlider
        label="HDRI Reflection"
        min={0}
        max={3}
        step={0.1}
        value={environment?.environmentIntensity ?? 1}
        onChange={(val) => onUpdateEnvironment({ environmentIntensity: val })}
      />


      {/* Atmospheric Fog */}
      <div className="pt-2 border-t border-card-border/40 space-y-2">
        <div className="flex items-center justify-between text-foreground">
          <div className="flex items-center space-x-1.5 font-semibold text-[11px]">
            <FaWater className="text-sky-400 text-xs" />
            <span>Atmospheric Fog</span>
          </div>
          <button
            onClick={() =>
              onUpdateEnvironment({
                fogColor: environment?.fogColor ? undefined : '#1a1a22',
              })
            }
            className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
              environment?.fogColor ? 'bg-primary text-white' : 'bg-elevated text-secondary'
            }`}
          >
            {environment?.fogColor ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        {environment?.fogColor && (
          <div className="space-y-2 p-2 bg-elevated/40 rounded-lg border border-card-border/40">
            <div className="flex items-center justify-between">
              <span>Fog Mode</span>
              <div className="flex items-center bg-elevated rounded p-0.5 space-x-0.5 text-[10px]">
                <button
                  onClick={() => onUpdateEnvironment({ fogMode: 'linear' })}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    environment.fogMode !== 'exponential' ? 'bg-surface text-foreground font-semibold' : 'text-secondary'
                  }`}
                >
                  Linear
                </button>
                <button
                  onClick={() => onUpdateEnvironment({ fogMode: 'exponential' })}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    environment.fogMode === 'exponential' ? 'bg-surface text-foreground font-semibold' : 'text-secondary'
                  }`}
                >
                  Exponential
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span>Fog Tint</span>
              <input
                type="color"
                value={environment.fogColor}
                onChange={(e) => onUpdateEnvironment({ fogColor: e.target.value })}
                className="w-5 h-5 rounded border border-card-border/60 cursor-pointer bg-transparent"
              />
            </div>

            {environment.fogMode === 'exponential' ? (
              <CustomSlider
                label="Fog Density"
                min={0.005}
                max={0.1}
                step={0.005}
                formatDecimals={3}
                value={environment.fogDensity ?? 0.02}
                onChange={(val) => onUpdateEnvironment({ fogDensity: val })}
              />
            ) : (
              <>
                <CustomSlider
                  label="Fog Near"
                  unit="m"
                  min={1}
                  max={30}
                  step={1}
                  formatDecimals={0}
                  value={environment.fogNear ?? 10}
                  onChange={(val) => onUpdateEnvironment({ fogNear: val })}
                />
                <CustomSlider
                  label="Fog Far"
                  unit="m"
                  min={25}
                  max={150}
                  step={5}
                  formatDecimals={0}
                  value={environment.fogFar ?? 50}
                  onChange={(val) => onUpdateEnvironment({ fogFar: val })}
                />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

