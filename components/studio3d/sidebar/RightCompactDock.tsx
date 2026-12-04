'use client';

import React from 'react';
import {
  FaChevronLeft,
  FaArrowsUpDownLeftRight,
  FaPalette,
  FaCloudSun,
  FaLightbulb,
  FaFilm,
  FaAtom,
} from 'react-icons/fa6';
import { Tooltip } from '@/components/studio3d/ui/Tooltip';

interface RightCompactDockProps {
  onExpand: () => void;
  hasSelectedObject: boolean;
}

/**
 * Compact icon dock displayed when the Right Properties Inspector is collapsed.
 * Allows instant tab switching and expanding while maximizing 3D viewport canvas.
 */
export const RightCompactDock: React.FC<RightCompactDockProps> = ({
  onExpand,
  hasSelectedObject,
}) => {
  return (
    <aside className="w-12 bg-surface border-l border-card-border/60 flex flex-col items-center py-2 space-y-1.5 select-none z-10 shrink-0">
      {/* Expand / Restore Button */}
      <Tooltip content="Expand Inspector" side="left">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaChevronLeft className="text-xs" />
        </button>
      </Tooltip>

      <div className="w-6 border-t border-card-border/50 my-0.5" />

      {/* Transform / Coordinates */}
      <Tooltip content="Object Transform & Position" side="left">
        <button
          onClick={onExpand}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            hasSelectedObject
              ? 'text-primary hover:bg-elevated'
              : 'text-secondary hover:text-foreground hover:bg-elevated'
          }`}
        >
          <FaArrowsUpDownLeftRight className="text-xs" />
        </button>
      </Tooltip>

      {/* Materials & Shaders */}
      <Tooltip content="Materials & Shaders" side="left">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-rose-400 hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaPalette className="text-xs" />
        </button>
      </Tooltip>

      {/* World Atmosphere & Environment */}
      <Tooltip content="World Atmosphere & Presets" side="left">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-sky-400 hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaCloudSun className="text-xs" />
        </button>
      </Tooltip>

      {/* Lighting Sources */}
      <Tooltip content="Scene Lighting Controls" side="left">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-yellow-400 hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaLightbulb className="text-xs" />
        </button>
      </Tooltip>

      {/* Keyframe & Track Animations */}
      <Tooltip content="Animation Tracks" side="left">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-purple-400 hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaFilm className="text-xs" />
        </button>
      </Tooltip>

      {/* Physics & Rigid Body */}
      <Tooltip content="World Physics Simulation" side="left">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-emerald-400 hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaAtom className="text-xs" />
        </button>
      </Tooltip>
    </aside>
  );
};
