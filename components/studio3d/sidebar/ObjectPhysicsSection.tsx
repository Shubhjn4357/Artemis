'use client';

import React, { useState } from 'react';
import {
  FiActivity,
  FiBox,
  FiCheck,
  FiChevronDown,
  FiChevronRight,
  FiPlay,
  FiRotateCcw,
  FiSliders,
} from 'react-icons/fi';
import {
  ColliderType,
  DEFAULT_PHYSICS_CONFIG,
  ObjectPhysicsConfig,
  RigidBodyType,
  SceneObjectConfig,
  Vec3,
} from '@/lib/studio3d/engine';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';

interface ObjectPhysicsSectionProps {
  selectedObject: SceneObjectConfig;
  onUpdatePhysics: (physics: ObjectPhysicsConfig) => void;
  onApplyImpulse?: (impulse: Vec3) => void;
  onResetSimulation?: () => void;
}

const BODY_TYPES: Array<{ type: RigidBodyType; label: string; desc: string }> = [
  { type: 'dynamic', label: 'Dynamic', desc: 'Responds to gravity & forces' },
  { type: 'fixed', label: 'Fixed', desc: 'Static immovable collider' },
  { type: 'kinematic', label: 'Kinematic', desc: 'Animated by script/gizmo' },
];

const COLLIDER_TYPES: Array<{ type: ColliderType; label: string }> = [
  { type: 'box', label: 'Box' },
  { type: 'sphere', label: 'Sphere' },
  { type: 'capsule', label: 'Capsule' },
  { type: 'cylinder', label: 'Cylinder' },
  { type: 'mesh', label: 'Mesh' },
];

export const ObjectPhysicsSection: React.FC<ObjectPhysicsSectionProps> = ({
  selectedObject,
  onUpdatePhysics,
  onApplyImpulse,
  onResetSimulation,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const physics = selectedObject.physics || {
    ...DEFAULT_PHYSICS_CONFIG,
    enabled: false,
  };

  const handleToggleEnabled = () => {
    onUpdatePhysics({ ...physics, enabled: !physics.enabled });
  };

  const handleUpdate = (patch: Partial<ObjectPhysicsConfig>) => {
    onUpdatePhysics({ ...physics, ...patch });
  };

  const handleTestImpulse = () => {
    if (onApplyImpulse) {
      onApplyImpulse([0, 5, -2]);
    }
  };

  return (
    <div className="border-b border-card-border pb-4">
      <div
        className="flex items-center justify-between py-2 cursor-pointer hover:text-foreground text-secondary select-none"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
          {isOpen ? <FiChevronDown size={14} /> : <FiChevronRight size={14} />}
          <FiActivity size={14} className={physics.enabled ? 'text-primary' : 'text-secondary'} />
          Rigid-Body Physics
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleEnabled();
          }}
          className={`text-[10px] px-2 py-0.5 rounded font-medium transition-colors ${
            physics.enabled
              ? 'bg-primary text-white shadow-sm'
              : 'bg-elevated text-secondary hover:text-foreground'
          }`}
        >
          {physics.enabled ? 'Active' : 'Disabled'}
        </button>
      </div>

      {isOpen && (
        <div className="mt-3 space-y-3.5 pl-2">
          {/* Body Type Selection */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-secondary">Body Type</label>
            <div className="grid grid-cols-3 gap-1.5">
              {BODY_TYPES.map(({ type, label }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleUpdate({ bodyType: type })}
                  className={`py-1.5 px-2 text-[11px] font-medium rounded border transition-colors ${
                    physics.bodyType === type
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-card-border bg-surface text-secondary hover:text-foreground hover:bg-elevated'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Collider Shape */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-secondary flex items-center gap-1.5">
              <FiBox size={12} /> Collider Type
            </label>
            <div className="flex flex-wrap gap-1">
              {COLLIDER_TYPES.map(({ type, label }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleUpdate({ collider: type })}
                  className={`text-[10px] px-2.5 py-1 rounded border transition-colors ${
                    physics.collider === type
                      ? 'bg-primary text-white border-primary'
                      : 'bg-elevated text-secondary border-card-border hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Numeric Parameters */}
          <div className="space-y-2.5 pt-1">
            <CustomSlider
              label="Mass"
              unit="kg"
              min={0.1}
              max={50}
              step={0.5}
              formatDecimals={1}
              value={physics.mass}
              onChange={(val) => handleUpdate({ mass: val })}
            />
            <CustomSlider
              label="Bounciness (Restitution)"
              min={0}
              max={1}
              step={0.05}
              formatDecimals={2}
              value={physics.restitution}
              onChange={(val) => handleUpdate({ restitution: val })}
            />
            <CustomSlider
              label="Surface Friction"
              min={0}
              max={1}
              step={0.05}
              formatDecimals={2}
              value={physics.friction}
              onChange={(val) => handleUpdate({ friction: val })}
            />
            <CustomSlider
              label="Linear Air Drag"
              min={0}
              max={0.5}
              step={0.01}
              formatDecimals={2}
              value={physics.linearDamping}
              onChange={(val) => handleUpdate({ linearDamping: val })}
            />
          </div>

          {/* Interactive Simulation Action Buttons */}
          <div className="pt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={handleTestImpulse}
              className="flex-1 py-1.5 px-2 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 rounded text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <FiPlay size={12} /> Apply Impulse
            </button>
            {onResetSimulation && (
              <button
                type="button"
                onClick={onResetSimulation}
                className="py-1.5 px-2.5 bg-elevated hover:bg-surface text-secondary hover:text-foreground border border-card-border rounded text-xs font-medium flex items-center justify-center gap-1 transition-colors"
                title="Reset Velocities & Positions"
              >
                <FiRotateCcw size={12} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
