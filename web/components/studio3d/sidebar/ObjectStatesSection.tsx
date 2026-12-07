'use client';

import React, { useState } from 'react';
import { FaPlus, FaCheck, FaTrashCan } from 'react-icons/fa6';
import { ObjectStateConfig, Vec3, MaterialConfig } from '@/lib/studio3d/engine';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface ObjectStatesSectionProps {
  states?: ObjectStateConfig[];
  activeStateId?: string;
  currentPosition: Vec3;
  currentRotation: Vec3;
  currentScale: Vec3;
  currentMaterial: MaterialConfig;
  onUpdateStates: (states: ObjectStateConfig[], activeId: string) => void;
  onApplyState: (state: ObjectStateConfig) => void;
}

/**
 * Blueprint Object States Inspector matching Screenshot 2026-10-12 211832.
 * Allows adding, selecting, and transitioning between interactive states.
 */
export const ObjectStatesSection: React.FC<ObjectStatesSectionProps> = ({
  states = [],
  activeStateId = 'base',
  currentPosition,
  currentRotation,
  currentScale,
  currentMaterial,
  onUpdateStates,
  onApplyState,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  // Default base state
  const allStates: ObjectStateConfig[] = [
    { id: 'base', name: 'Base State' },
    ...states,
  ];

  const handleAddState = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newId = `state_${Date.now()}`;
    const newState: ObjectStateConfig = {
      id: newId,
      name: `State ${states.length + 1}`,
      position: [...currentPosition],
      rotation: [...currentRotation],
      scale: [...currentScale],
      material: { ...currentMaterial },
    };
    const nextStates = [...states, newState];
    onUpdateStates(nextStates, newId);
    toast.success(`Created "${newState.name}"`);
  };

  const handleSelectState = (state: ObjectStateConfig) => {
    onUpdateStates(states, state.id);
    onApplyState(state);
    toast.info(`Switched to "${state.name}"`);
  };

  const handleDeleteState = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const nextStates = states.filter((s) => s.id !== id);
    const nextActive = activeStateId === id ? 'base' : activeStateId;
    onUpdateStates(nextStates, nextActive);
  };

  return (
    <div className="border-b border-card-border/50 pb-3 space-y-2 text-xs select-none">
      {/* Header matching Blueprint */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between text-foreground hover:bg-elevated/40 p-1 rounded-lg transition-colors cursor-pointer"
      >
        <span className="font-semibold text-foreground text-[11px] uppercase tracking-wider">
          States
        </span>
        <button
          onClick={handleAddState}
          title="Add State"
          className="p-1 rounded text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaPlus className="text-[10px]" />
        </button>
      </div>

      {isOpen && (
        <div className="space-y-1">
          {allStates.map((st) => {
            const isActive = (activeStateId || 'base') === st.id;
            return (
              <div
                key={st.id}
                onClick={() => handleSelectState(st)}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-elevated-hover text-foreground border-primary/60 shadow-xs'
                    : 'bg-elevated/40 hover:bg-elevated text-secondary hover:text-foreground border-card-border/40'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isActive ? 'bg-primary' : 'bg-secondary/40'
                    }`}
                  />
                  <span className="text-[11px] font-medium">{st.name}</span>
                </div>

                <div className="flex items-center space-x-1.5">
                  {isActive && <FaCheck className="text-[10px] text-primary" />}
                  {st.id !== 'base' && (
                    <button
                      onClick={(e) => handleDeleteState(e, st.id)}
                      title="Delete State"
                      className="p-1 text-secondary/60 hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <FaTrashCan className="text-[9px]" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
