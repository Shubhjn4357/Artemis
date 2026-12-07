'use client';

import React, { useState } from 'react';
import { FaChevronRight, FaChevronDown, FaAtom } from 'react-icons/fa6';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { EnvironmentPhysicsConfig } from '@/lib/studio3d/types/editorTypes';

interface SceneSimulationSectionProps {
  physicsConfig: EnvironmentPhysicsConfig;
  onUpdatePhysics: (physics: Partial<EnvironmentPhysicsConfig>) => void;
}

/**
 * Blueprint Environmental Physics & Simulation Inspector matching Screenshot 2026-10-12 212141.
 * Provides controls for Gravity, Wind, Air Friction, Water Thickness & Damping, Collision, and Cloth/Rig.
 */
export const SceneSimulationSection: React.FC<SceneSimulationSectionProps> = ({
  physicsConfig,
  onUpdatePhysics,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const presets = [
    { label: 'Earth', g: 9.81, type: 'normal' as const },
    { label: 'Zero-G', g: 0, type: 'zero-g' as const },
    { label: 'Moon', g: 1.62, type: 'normal' as const },
    { label: 'Water', g: 2.5, type: 'water' as const },
  ];

  return (
    <div className="border-b border-card-border/50 pb-3 space-y-2 text-xs select-none">
      {/* Header Row Matching Blueprint */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between text-foreground hover:bg-elevated/40 p-1.5 rounded-lg transition-colors cursor-pointer"
      >
        <div className="flex items-center space-x-2">
          {isOpen ? (
            <FaChevronDown className="text-[10px] text-secondary" />
          ) : (
            <FaChevronRight className="text-[10px] text-secondary" />
          )}
          <FaAtom className="text-primary text-xs" />
          <span className="font-semibold text-foreground text-[11px]">Simulation</span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onUpdatePhysics({ enabled: !physicsConfig.enabled });
          }}
          className={`w-8 h-4 rounded-full transition-colors relative cursor-pointer ${
            physicsConfig.enabled ? 'bg-primary' : 'bg-elevated border border-card-border/80'
          }`}
        >
          <div
            className={`w-3 h-3 rounded-full bg-white absolute top-0.5 transition-transform ${
              physicsConfig.enabled ? 'right-0.5' : 'left-0.5'
            }`}
          />
        </button>
      </div>

      {isOpen && (
        <div className="space-y-3 pl-4 pr-1 pt-1 text-secondary">
          {/* Gravity Presets */}
          <div className="space-y-1">
            <span className="text-[10px] font-medium text-secondary">Gravity Preset</span>
            <div className="grid grid-cols-4 gap-1 text-[10px]">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onUpdatePhysics({ gravity: p.g, simulationType: p.type })}
                  className={`py-1 rounded border transition-colors cursor-pointer ${
                    physicsConfig.gravity === p.g
                      ? 'border-primary bg-primary/10 text-primary font-medium'
                      : 'border-card-border bg-elevated hover:text-foreground'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <CustomSlider
            label="Gravity Force"
            min={0}
            max={30}
            step={0.5}
            unit=" m/s²"
            value={physicsConfig.gravity}
            onChange={(val) => onUpdatePhysics({ gravity: val })}
          />

          <CustomSlider
            label="Wind Force"
            min={0}
            max={20}
            step={0.5}
            unit=" m/s"
            value={physicsConfig.windSpeed}
            onChange={(val) => onUpdatePhysics({ windSpeed: val })}
          />

          <CustomSlider
            label="Air Friction / Drag"
            min={0}
            max={1}
            step={0.02}
            value={physicsConfig.airFriction}
            onChange={(val) => onUpdatePhysics({ airFriction: val })}
          />

          {/* Water Simulation Individual Controls */}
          <div className="space-y-1.5 p-2 bg-elevated/30 rounded-lg border border-card-border/40">
            <span className="font-medium text-foreground text-[10px]">Fluid / Water Dynamics</span>
            <CustomSlider
              label="Water Thickness"
              min={0.1}
              max={5.0}
              step={0.1}
              value={physicsConfig.waterThickness ?? 1.0}
              onChange={(val) => onUpdatePhysics({ waterThickness: val })}
            />
            <CustomSlider
              label="Water Damping"
              min={0.01}
              max={1.0}
              step={0.02}
              value={physicsConfig.waterDamping ?? 0.25}
              onChange={(val) => onUpdatePhysics({ waterDamping: val })}
            />
          </div>

          {/* Cloth & Rig Simulation Toggle */}
          <div className="flex items-center justify-between p-2 bg-elevated/30 rounded-lg border border-card-border/40">
            <span className="font-medium text-foreground text-[10px]">Cloth & Rig Physics</span>
            <button
              type="button"
              onClick={() => onUpdatePhysics({ clothRigEnabled: !physicsConfig.clothRigEnabled })}
              className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                physicsConfig.clothRigEnabled ? 'bg-primary text-white' : 'bg-elevated text-secondary'
              }`}
            >
              {physicsConfig.clothRigEnabled ? 'Active' : 'Disabled'}
            </button>
          </div>

          <CustomSlider
            label="Floor Bounciness"
            min={0}
            max={1}
            step={0.05}
            value={physicsConfig.bounciness}
            onChange={(val) => onUpdatePhysics({ bounciness: val })}
          />
        </div>
      )}
    </div>
  );
};
