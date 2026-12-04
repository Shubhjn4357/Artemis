'use client';

import React from 'react';
import { MeshEditSubMode } from '@/lib/studio3d/hooks/useMeshEditMode';
import { Tooltip } from '@/components/studio3d/ui/Tooltip';
import {
  FaXmark,
  FaCube,
  FaCircleDot,
  FaVectorSquare,
  FaSquare,
  FaArrowUpRightFromSquare,
  FaDownLeftAndUpRightToCenter,
  FaWaveSquare,
} from 'react-icons/fa6';

interface MeshEditToolbarStripProps {
  editMode: MeshEditSubMode;
  onChangeEditMode: (mode: MeshEditSubMode) => void;
  onExit: () => void;
  onExtrude?: () => void;
  onIntrude?: () => void;
  onSmooth?: () => void;
}

/**
 * Top toolbar strip when in Blueprint Smooth & Edit (Vertex) mode.
 * Matches Screenshot 2026-10-12 211832 with Extrude, Intrude, and Smooth operations.
 */
export const MeshEditToolbarStrip: React.FC<MeshEditToolbarStripProps> = ({
  editMode,
  onChangeEditMode,
  onExit,
  onExtrude,
  onIntrude,
  onSmooth,
}) => {
  const modes: { id: MeshEditSubMode; label: string; icon: React.ReactNode }[] = [
    { id: 'object', label: 'Object Mode', icon: <FaCube className="text-xs" /> },
    { id: 'vertex', label: 'Vertex Mode', icon: <FaCircleDot className="text-xs" /> },
    { id: 'edge', label: 'Edge Mode', icon: <FaVectorSquare className="text-xs" /> },
    { id: 'face', label: 'Face Mode', icon: <FaSquare className="text-xs" /> },
  ];

  return (
    <div className="flex items-center space-x-2 bg-elevated border border-primary/40 rounded-xl px-1.5 py-1 shadow-lg backdrop-blur-md text-xs select-none">
      {/* Exit Smooth & Edit Button */}
      <Tooltip content="Exit Mesh Edit (Esc)" side="bottom">
        <button
          onClick={onExit}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-secondary hover:text-rose-400 hover:bg-surface transition-colors cursor-pointer"
        >
          <FaXmark className="text-sm" />
        </button>
      </Tooltip>

      <div className="w-px h-4 bg-card-border/60" />

      {/* Mode Selectors */}
      <div className="flex items-center space-x-1">
        {modes.map((m) => {
          const isActive = editMode === m.id;
          return (
            <Tooltip key={m.id} content={m.label} side="bottom">
              <button
                onClick={() => onChangeEditMode(m.id)}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                  isActive
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-secondary hover:text-foreground hover:bg-surface'
                }`}
              >
                {m.icon}
              </button>
            </Tooltip>
          );
        })}
      </div>

      {(onExtrude || onIntrude || onSmooth) && (
        <>
          <div className="w-px h-4 bg-card-border/60" />

          {/* Vertex Operations: Extrude / Intrude / Smooth */}
          <div className="flex items-center space-x-1">
            {onExtrude && (
              <Tooltip content="Extrude Vertices outward (E)" side="bottom">
                <button
                  onClick={onExtrude}
                  className="px-2 py-1 rounded-lg flex items-center space-x-1 text-secondary hover:text-primary hover:bg-surface transition-colors cursor-pointer"
                >
                  <FaArrowUpRightFromSquare className="text-[10px]" />
                  <span className="font-mono text-[10px]">Extrude</span>
                </button>
              </Tooltip>
            )}

            {onIntrude && (
              <Tooltip content="Intrude Vertices inward (I)" side="bottom">
                <button
                  onClick={onIntrude}
                  className="px-2 py-1 rounded-lg flex items-center space-x-1 text-secondary hover:text-amber-400 hover:bg-surface transition-colors cursor-pointer"
                >
                  <FaDownLeftAndUpRightToCenter className="text-[10px]" />
                  <span className="font-mono text-[10px]">Intrude</span>
                </button>
              </Tooltip>
            )}

            {onSmooth && (
              <Tooltip content="Smooth Mesh Geometry (~)" side="bottom">
                <button
                  onClick={onSmooth}
                  className="px-2 py-1 rounded-lg flex items-center space-x-1 text-secondary hover:text-emerald-400 hover:bg-surface transition-colors cursor-pointer"
                >
                  <FaWaveSquare className="text-[10px]" />
                  <span className="font-mono text-[10px]">Smooth</span>
                </button>
              </Tooltip>
            )}
          </div>
        </>
      )}
    </div>
  );
};
