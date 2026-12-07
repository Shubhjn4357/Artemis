'use client';

import React, { useState } from 'react';
import {
  FiChevronDown,
  FiChevronRight,
  FiCpu,
  FiLayers,
  FiPlus,
  FiTrash2,
  FiEye,
  FiEyeOff,
  FiCheck,
} from 'react-icons/fi';
import {
  MeshModifier,
  ModifierType,
  SceneObjectConfig,
  Vec3,
  createDefaultModifier,
} from '@/lib/studio3d/engine';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';

interface ObjectModifiersSectionProps {
  selectedObject: SceneObjectConfig;
  allObjects?: SceneObjectConfig[];
  onUpdateModifiers: (modifiers: MeshModifier[]) => void;
}

const MODIFIER_OPTIONS: Array<{ type: ModifierType; label: string; desc: string }> = [
  { type: 'subdivision', label: 'Subdivision Surface', desc: 'Smooth and refine polygonal density' },
  { type: 'mirror', label: 'Mirror Symmetry', desc: 'Mirror along X, Y, or Z axis' },
  { type: 'array', label: 'Array / Cloner', desc: 'Linear or radial patterned repetitions' },
  { type: 'twist', label: 'Twist & Deform', desc: 'Continuous axial twisting distortion' },
  { type: 'boolean', label: 'Boolean CSG', desc: 'Union, subtract, or intersect with target' },
];

export const ObjectModifiersSection: React.FC<ObjectModifiersSectionProps> = ({
  selectedObject,
  allObjects = [],
  onUpdateModifiers,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  const modifiers = selectedObject.modifiers || [];

  const handleAddModifier = (type: ModifierType) => {
    const newMod = createDefaultModifier(type);
    onUpdateModifiers([...modifiers, newMod]);
    setMenuOpen(false);
  };

  const handleRemoveModifier = (id: string) => {
    onUpdateModifiers(modifiers.filter((m) => m.id !== id));
  };

  const handleToggleEnabled = (id: string) => {
    onUpdateModifiers(
      modifiers.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m))
    );
  };

  const handleUpdate = (id: string, patch: Partial<MeshModifier>) => {
    onUpdateModifiers(
      modifiers.map((m) => (m.id === id ? ({ ...m, ...patch } as MeshModifier) : m))
    );
  };

  const candidateTargets = allObjects.filter((o) => o.id !== selectedObject.id);

  return (
    <div className="border-b border-card-border pb-4">
      {/* Header */}
      <div
        className="flex items-center justify-between py-2 cursor-pointer hover:text-foreground text-secondary select-none"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
          {isOpen ? <FiChevronDown size={14} /> : <FiChevronRight size={14} />}
          <FiLayers size={14} className={modifiers.length > 0 ? 'text-primary' : 'text-secondary'} />
          Modifiers Stack ({modifiers.length})
        </span>

        <div className="relative">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
            className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded font-medium bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 transition-colors"
          >
            <FiPlus size={11} /> Add
          </button>

          {menuOpen && (
            <div
              className="absolute right-0 top-6 w-52 bg-surface border border-card-border rounded-lg shadow-2xl py-1 z-30 select-none"
              onClick={(e) => e.stopPropagation()}
            >
              {MODIFIER_OPTIONS.map(({ type, label, desc }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleAddModifier(type)}
                  className="w-full px-3 py-1.5 text-left hover:bg-elevated flex flex-col transition-colors"
                >
                  <span className="text-xs font-medium text-foreground">{label}</span>
                  <span className="text-[10px] text-secondary">{desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      {isOpen && (
        <div className="mt-2 space-y-2.5 pl-2">
          {modifiers.length === 0 ? (
            <p className="text-[11px] text-secondary/70 italic py-1">
              No modifiers attached. Click Add to apply subdivision, symmetry, cloner, or CSG.
            </p>
          ) : (
            modifiers.map((mod) => (
              <div
                key={mod.id}
                className="p-2.5 rounded-lg border border-card-border bg-elevated/40 space-y-2 text-xs"
              >
                {/* Modifier Title Bar */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-medium text-foreground text-[11px] capitalize">
                    <FiCpu size={12} className="text-primary" />
                    {mod.type}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(mod.id)}
                      className="p-1 text-secondary hover:text-foreground transition-colors"
                      title={mod.enabled ? 'Disable' : 'Enable'}
                    >
                      {mod.enabled ? <FiEye size={12} /> : <FiEyeOff size={12} className="text-secondary/40" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveModifier(mod.id)}
                      className="p-1 text-secondary hover:text-red-400 transition-colors"
                      title="Remove"
                    >
                      <FiTrash2 size={12} />
                    </button>
                  </div>
                </div>

                {/* Subdivision Controls */}
                {mod.type === 'subdivision' && (
                  <CustomSlider
                    label="Iterations"
                    min={1}
                    max={3}
                    step={1}
                    formatDecimals={0}
                    value={mod.iterations}
                    onChange={(val) => handleUpdate(mod.id, { iterations: val })}
                  />
                )}

                {/* Mirror Controls */}
                {mod.type === 'mirror' && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-secondary">Axis</span>
                      <div className="flex gap-1">
                        {(['x', 'y', 'z'] as const).map((ax) => (
                          <button
                            key={ax}
                            type="button"
                            onClick={() => handleUpdate(mod.id, { axis: ax })}
                            className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                              mod.axis === ax ? 'bg-primary text-white' : 'bg-surface text-secondary'
                            }`}
                          >
                            {ax}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Array Controls */}
                {mod.type === 'array' && (
                  <div className="space-y-1.5 pt-1">
                    <CustomSlider
                      label="Count"
                      min={2}
                      max={10}
                      step={1}
                      formatDecimals={0}
                      value={mod.count}
                      onChange={(val) => handleUpdate(mod.id, { count: val })}
                    />
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-secondary">Layout</span>
                      <div className="flex gap-1 text-[10px]">
                        {(['linear', 'radial'] as const).map((l) => (
                          <button
                            key={l}
                            type="button"
                            onClick={() => handleUpdate(mod.id, { layout: l })}
                            className={`px-2 py-0.5 rounded capitalize ${
                              mod.layout === l ? 'bg-primary text-white' : 'bg-surface text-secondary'
                            }`}
                          >
                            {l}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Twist Controls */}
                {mod.type === 'twist' && (
                  <CustomSlider
                    label="Angle"
                    unit="°"
                    min={-180}
                    max={180}
                    step={5}
                    formatDecimals={0}
                    value={mod.angle}
                    onChange={(val) => handleUpdate(mod.id, { angle: val })}
                  />
                )}

                {/* Boolean Controls */}
                {mod.type === 'boolean' && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-secondary">Operation</span>
                      <select
                        value={mod.operation}
                        onChange={(e) =>
                          handleUpdate(mod.id, {
                            operation: e.target.value as 'union' | 'subtract' | 'intersect',
                          })
                        }
                        className="bg-surface text-foreground border border-card-border rounded px-1.5 py-0.5 text-[10px] focus:outline-none"
                      >
                        <option value="subtract">Subtract</option>
                        <option value="union">Union</option>
                        <option value="intersect">Intersect</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-secondary">Target</span>
                      <select
                        value={mod.targetObjectId || ''}
                        onChange={(e) => handleUpdate(mod.id, { targetObjectId: e.target.value || undefined })}
                        className="bg-surface text-foreground border border-card-border rounded px-1.5 py-0.5 text-[10px] focus:outline-none max-w-[120px] truncate"
                      >
                        <option value="">(None)</option>
                        {candidateTargets.map((cand) => (
                          <option key={cand.id} value={cand.id}>
                            {cand.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
