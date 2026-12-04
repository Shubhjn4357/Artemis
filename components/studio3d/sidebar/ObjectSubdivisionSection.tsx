'use client';

import React from 'react';
import { MeshModifier, SubdivisionModifierConfig } from '@/lib/studio3d/engine';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface ObjectSubdivisionSectionProps {
  modifiers?: MeshModifier[];
  onUpdateModifiers: (modifiers: MeshModifier[]) => void;
}

/**
 * Blueprint Subdivision Modifier Inspector matching Screenshot 2026-10-12 211832.
 * Provides Level adjustment, enabled toggle, and Increase Base Subdivision button.
 */
export const ObjectSubdivisionSection: React.FC<ObjectSubdivisionSectionProps> = ({
  modifiers = [],
  onUpdateModifiers,
}) => {
  const subMod = modifiers.find(
    (m): m is SubdivisionModifierConfig => m.type === 'subdivision'
  );

  const isEnabled = subMod ? subMod.enabled : false;
  const level = subMod ? subMod.iterations : 1;

  const handleToggle = () => {
    if (!subMod) {
      const newMod: SubdivisionModifierConfig = {
        id: `mod_sub_${Date.now()}`,
        type: 'subdivision',
        enabled: true,
        iterations: 1,
      };
      onUpdateModifiers([...modifiers, newMod]);
      toast.success('Subdivision enabled');
    } else {
      const nextModifiers = modifiers.map((m) =>
        m.id === subMod.id ? { ...m, enabled: !subMod.enabled } : m
      );
      onUpdateModifiers(nextModifiers);
    }
  };

  const handleLevelChange = (newLevel: number) => {
    const clamped = Math.max(1, Math.min(3, newLevel));
    if (!subMod) {
      const newMod: SubdivisionModifierConfig = {
        id: `mod_sub_${Date.now()}`,
        type: 'subdivision',
        enabled: true,
        iterations: clamped,
      };
      onUpdateModifiers([...modifiers, newMod]);
    } else {
      const nextModifiers = modifiers.map((m) =>
        m.id === subMod.id ? { ...m, iterations: clamped } : m
      );
      onUpdateModifiers(nextModifiers);
    }
  };

  const handleIncreaseBase = () => {
    const nextLevel = Math.min(3, level + 1);
    handleLevelChange(nextLevel);
    toast.success(`Subdivision increased to Level ${nextLevel}`);
  };

  return (
    <div className="border-b border-card-border/50 pb-3 space-y-2.5 text-xs select-none">
      <span className="font-semibold text-foreground text-[11px] uppercase tracking-wider">
        Subdivision Modifier
      </span>

      {/* Level and Toggle matching Blueprint */}
      <div className="flex items-center justify-between text-secondary">
        <span className="text-[11px]">Level</span>
        <div className="flex items-center space-x-2.5">
          <select
            value={level}
            onChange={(e) => handleLevelChange(Number(e.target.value))}
            className="w-14 bg-elevated border border-card-border/60 rounded px-2 py-0.5 text-[11px] text-foreground focus:outline-none cursor-pointer text-center"
          >
            <option value={1}>1</option>
            <option value={2}>2</option>
            <option value={3}>3</option>
          </select>

          {/* Toggle Switch */}
          <button
            type="button"
            onClick={handleToggle}
            className={`w-8 h-4.5 rounded-full transition-colors relative cursor-pointer ${
              isEnabled ? 'bg-primary' : 'bg-elevated border border-card-border/80'
            }`}
          >
            <span
              className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                isEnabled ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Increase Base Subdivision button matching Blueprint */}
      <button
        onClick={handleIncreaseBase}
        className="w-full py-1.5 px-3 rounded-lg bg-elevated hover:bg-elevated-hover text-secondary hover:text-foreground border border-card-border/60 transition-colors text-center font-medium cursor-pointer text-[11px]"
      >
        Increase Base Subdivision
      </button>
    </div>
  );
};
