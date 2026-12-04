'use client';

import React from 'react';

interface EditorStatusBarProps {
  lightCount: number;
  meshCount: number;
  selectedId: string | null;
  selectedCount: number;
  isTimelineOpen?: boolean;
  onToggleTimeline?: () => void;
}

/**
 * Minimal bottom status bar with hotkey hints, timeline toggle, and live scene object counts.
 */
export const EditorStatusBar: React.FC<EditorStatusBarProps> = ({
  lightCount,
  meshCount,
  selectedId,
  selectedCount,
  isTimelineOpen = false,
  onToggleTimeline,
}) => {
  return (
    <footer className="h-6 px-3 bg-surface border-t border-card-border/60 flex items-center justify-between text-[11px] text-secondary font-mono shrink-0 select-none">
      <div className="hidden md:flex items-center space-x-4">
        <span>
          <kbd className="text-foreground bg-elevated px-1.5 py-0.5 rounded border border-card-border/40 font-semibold text-[10px]">
            W/E/R
          </kbd>{' '}
          Gizmo
        </span>
        <span>
          <kbd className="text-foreground bg-elevated px-1.5 py-0.5 rounded border border-card-border/40 font-semibold text-[10px]">
            Ctrl+G
          </kbd>{' '}
          Group
        </span>
        <span>
          <kbd className="text-foreground bg-elevated px-1.5 py-0.5 rounded border border-card-border/40 font-semibold text-[10px]">
            Shift+Drag
          </kbd>{' '}
          Select
        </span>
        <span>
          <kbd className="text-foreground bg-elevated px-1.5 py-0.5 rounded border border-card-border/40 font-semibold text-[10px]">
            Space
          </kbd>{' '}
          Play/Pause
        </span>
      </div>

      <div className="flex items-center space-x-4">
        {onToggleTimeline && (
          <button
            onClick={onToggleTimeline}
            className={`px-2 py-0.5 rounded flex items-center space-x-1.5 font-sans text-[11px] font-medium transition-colors cursor-pointer ${
              isTimelineOpen
                ? 'bg-primary/15 text-primary border border-primary/30'
                : 'text-secondary hover:text-foreground hover:bg-surface-3'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            <span>Timeline</span>
          </button>
        )}
        <div className="flex items-center space-x-3 text-secondary/70">
          <span>{lightCount} Lights</span>
          <span>•</span>
          <span>{meshCount} Meshes</span>
          <span>•</span>
          <span>{selectedCount > 1 ? `${selectedCount} Selected` : selectedId || 'No selection'}</span>
        </div>
      </div>
    </footer>
  );
};
