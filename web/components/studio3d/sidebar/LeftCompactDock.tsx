'use client';

import React, { useState } from 'react';
import {
  FaChevronRight,
  FaFolder,
  FaCube,
  FaLightbulb,
  FaCamera,
  FaPlus,
  FaShapes,
  FaCircle,
} from 'react-icons/fa6';
import { GeometryType } from '@/lib/studio3d/engine';
import { Tooltip } from '@/components/studio3d/ui/Tooltip';

interface LeftCompactDockProps {
  onExpand: () => void;
  onAddObject: (type: GeometryType) => void;
  meshCount: number;
  lightCount: number;
}

const QUICK_PRIMITIVES: Array<{ type: GeometryType; label: string; icon: React.ReactNode }> = [
  { type: 'box', label: 'Cube', icon: <FaCube className="text-primary text-xs" /> },
  { type: 'sphere', label: 'Sphere', icon: <FaCircle className="text-emerald-400 text-xs" /> },
  { type: 'cylinder', label: 'Cylinder', icon: <FaShapes className="text-sky-400 text-xs" /> },
  { type: 'torus', label: 'Torus', icon: <FaShapes className="text-pink-400 text-xs" /> },
];

/**
 * Compact icon dock displayed when the Left Outliner is collapsed.
 * Keeps tools and hierarchy accessible while maximizing 3D viewport canvas.
 */
export const LeftCompactDock: React.FC<LeftCompactDockProps> = ({
  onExpand,
  onAddObject,
  meshCount,
  lightCount,
}) => {
  const [showAddMenu, setShowAddMenu] = useState(false);

  return (
    <aside className="w-12 bg-surface border-r border-card-border/60 flex flex-col items-center py-2 space-y-1.5 select-none z-10 shrink-0">
      {/* Expand / Restore Button */}
      <Tooltip content="Expand Outliner & Assets" side="right">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaChevronRight className="text-xs" />
        </button>
      </Tooltip>

      <div className="w-6 border-t border-card-border/50 my-0.5" />

      {/* Outliner Hierarchy Icon */}
      <Tooltip content={`Scene Hierarchy (${meshCount + lightCount + 1})`} side="right">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-primary hover:bg-elevated transition-colors relative cursor-pointer"
        >
          <FaFolder className="text-xs" />
        </button>
      </Tooltip>

      {/* Meshes Icon */}
      <Tooltip content={`Scene Meshes (${meshCount})`} side="right">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-foreground hover:bg-elevated transition-colors relative cursor-pointer"
        >
          <FaCube className="text-xs" />
          <span className="absolute -top-0.5 -right-0.5 text-[8px] bg-elevated font-mono px-1 rounded-full text-secondary">
            {meshCount}
          </span>
        </button>
      </Tooltip>

      {/* Lights Icon */}
      <Tooltip content={`Light Sources (${lightCount})`} side="right">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-yellow-400 hover:bg-elevated transition-colors relative cursor-pointer"
        >
          <FaLightbulb className="text-xs" />
          <span className="absolute -top-0.5 -right-0.5 text-[8px] bg-elevated font-mono px-1 rounded-full text-secondary">
            {lightCount}
          </span>
        </button>
      </Tooltip>

      {/* Camera Icon */}
      <Tooltip content="Active Perspective Camera" side="right">
        <button
          onClick={onExpand}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:text-sky-400 hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaCamera className="text-xs" />
        </button>
      </Tooltip>

      <div className="w-6 border-t border-card-border/50 my-0.5" />

      {/* Quick Add Object Popover */}
      <div className="relative">
        <Tooltip content="Quick Add Object" side="right">
          <button
            onClick={() => setShowAddMenu((v) => !v)}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              showAddMenu
                ? 'bg-primary text-white shadow-md'
                : 'text-secondary hover:text-foreground hover:bg-elevated'
            }`}
          >
            <FaPlus className="text-xs" />
          </button>
        </Tooltip>

        {showAddMenu && (
          <div className="absolute left-10 top-0 w-40 bg-elevated border border-card-border/60 rounded-xl shadow-2xl py-1 z-30 flex flex-col backdrop-blur-md">
            <div className="px-2.5 py-1 text-[9px] uppercase font-bold text-secondary tracking-wider">
              Add Primitive
            </div>
            {QUICK_PRIMITIVES.map((p) => (
              <button
                key={p.type}
                onClick={() => {
                  onAddObject(p.type);
                  setShowAddMenu(false);
                }}
                className="px-2.5 py-1.5 text-xs text-foreground hover:bg-surface flex items-center space-x-2 text-left transition-colors cursor-pointer"
              >
                {p.icon}
                <span>{p.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
