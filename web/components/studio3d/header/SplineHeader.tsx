'use client';

import { Tooltip } from '@/components/studio3d/ui/Tooltip';
import { GeometryType, LightType } from '@/lib/studio3d/engine';
import { toast } from '@/lib/studio3d/hooks/useToast';
import { EditorMode, EditorStats } from '@/lib/studio3d/types/editorTypes';
import React, { useState } from 'react';
import {
  FaBars,
  FaChartLine,
  FaChevronDown,
  FaFileExport,
  FaShareNodes,
  FaTableColumns,
  FaWandMagicSparkles,
} from 'react-icons/fa6';
import { SplineToolbarStrip } from './SplineToolbarStrip';

interface SplineHeaderProps {
  projectName: string;
  onRenameProject: (name: string) => void;
  editorMode: EditorMode;
  onChangeEditorMode: (mode: EditorMode) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onAddObject: (type: GeometryType, name?: string, pos?: any, geom?: any, mat?: any) => void;
  onAddLight: (type: LightType) => void;
  onOpenExport: () => void;
  onOpenVectorWorkspace?: () => void;
  onToggleLeftSidebar: () => void;
  onToggleRightSidebar: () => void;
  stats: EditorStats;
  zoomLevel: number;
  onChangeZoom: (zoom: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearScene: () => void;
  onToggleTimeline?: () => void;
  isTimelineOpen?: boolean;
  onOpenShaderEditor?: () => void;
}

/**
 * Top Navigation and Tool Dock designed matching the Wise 3D layout.
 */
export const SplineHeader: React.FC<SplineHeaderProps> = ({
  projectName,
  onRenameProject,
  editorMode,
  onChangeEditorMode,
  isPlaying,
  onTogglePlay,
  onAddObject,
  onAddLight,
  onOpenExport,
  onOpenVectorWorkspace,
  onToggleLeftSidebar,
  onToggleRightSidebar,
  stats, zoomLevel, onChangeZoom, onUndo, onRedo, onClearScene,
  onToggleTimeline, isTimelineOpen, onOpenShaderEditor,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [showStatsTooltip, setShowStatsTooltip] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard?.writeText(window.location.href);
      setCopiedShare(true);
      toast.success('Share link copied to clipboard!');
      setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  return (
    <header className="h-11 px-3 bg-surface border-b border-card-border/60 flex items-center justify-between select-none z-30 shrink-0 text-foreground font-sans text-xs">
      {/* Left: Menu, Document Name, Left Drawer Toggle */}
      <div className="flex items-center space-x-2.5 min-w-0">
        <div className="relative">
          <Tooltip content="Main Menu" side="bottom">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
            >
              <FaBars className="text-xs" />
            </button>
          </Tooltip>

          {menuOpen && (
            <div className="absolute left-0 top-8 w-44 bg-elevated border border-card-border/70 rounded-xl shadow-2xl py-1 z-50 text-xs backdrop-blur-md">
              <button
                onClick={() => {
                  onUndo();
                  toast.info('Undo performed');
                  setMenuOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-secondary hover:text-foreground hover:bg-surface flex justify-between cursor-pointer"
              >
                <span>Undo</span>
                <span className="text-[10px] text-secondary/60">Ctrl+Z</span>
              </button>
              <button
                onClick={() => {
                  onRedo();
                  toast.info('Redo performed');
                  setMenuOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-secondary hover:text-foreground hover:bg-surface flex justify-between cursor-pointer"
              >
                <span>Redo</span>
                <span className="text-[10px] text-secondary/60">Ctrl+Y</span>
              </button>
              <div className="my-1 border-t border-card-border/40" />
              <button
                onClick={() => {
                  onAddLight('point');
                  toast.success('Added Point Light');
                  setMenuOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-secondary hover:text-foreground hover:bg-surface cursor-pointer"
              >
                Add Light Source
              </button>
              <button
                onClick={() => {
                  onClearScene();
                  toast.warning('Scene cleared');
                  setMenuOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-rose-400 hover:bg-rose-500/15 cursor-pointer"
              >
                Clear Canvas Scene
              </button>
            </div>
          )}
        </div>

        {/* Project Name Input */}
        <Tooltip content="Project Name (click to edit)" side="bottom">
          <input
            type="text"
            value={projectName}
            onChange={(e) => onRenameProject(e.target.value)}
            className="hidden sm:block bg-transparent hover:bg-elevated/50 focus:bg-elevated font-medium text-xs text-foreground px-2 py-1 rounded-lg border-none focus:outline-none focus:ring-1 focus:ring-primary/50 transition-all max-w-[120px] md:max-w-[180px] truncate"
          />
        </Tooltip>

        {/* Left Sidebar Collapse Toggle */}
        <Tooltip content="Toggle Left Sidebar" side="bottom">
          <button
            onClick={onToggleLeftSidebar}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer shrink-0"
          >
            <FaTableColumns className="text-xs" />
          </button>
        </Tooltip>
      </div>

      {/* Center: Toolbar Strip */}
      <SplineToolbarStrip
        editorMode={editorMode}
        onChangeEditorMode={onChangeEditorMode}
        isPlaying={isPlaying}
        onTogglePlay={onTogglePlay}
        onAddObject={onAddObject}
        onAddLight={onAddLight}
        onOpenVectorWorkspace={onOpenVectorWorkspace}
        onToggleTimeline={onToggleTimeline}
        isTimelineOpen={isTimelineOpen}
      />

      {/* Right: Zoom Level, Stats, Share, Export, Right Drawer Toggle */}
      <div className="flex items-center space-x-1.5 shrink-0">
        {/* Zoom Level Dropdown (Desktop) */}
        <div className="relative hidden md:block">
          <Tooltip content="Zoom Viewport" side="bottom">
            <button
              onClick={() => setZoomMenuOpen((v) => !v)}
              className="px-2 py-1 rounded-lg text-secondary hover:text-foreground hover:bg-elevated transition-colors flex items-center space-x-1 cursor-pointer font-mono text-[11px]"
            >
              <span>{zoomLevel}%</span>
              <FaChevronDown className="text-[9px]" />
            </button>
          </Tooltip>

          {zoomMenuOpen && (
            <div className="absolute right-0 top-7 w-24 bg-elevated border border-card-border/70 rounded-xl shadow-xl py-1 z-50 text-[11px] font-mono">
              {[50, 75, 100, 125, 150].map((z) => (
                <button
                  key={z}
                  onClick={() => {
                    onChangeZoom(z);
                    setZoomMenuOpen(false);
                  }}
                  className="w-full px-2.5 py-1 text-left text-secondary hover:text-foreground hover:bg-surface cursor-pointer"
                >
                  {z}%
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Stats Indicator (Desktop) */}
        <div className="relative hidden md:block">
          <Tooltip content="Viewport Stats" side="bottom">
            <button
              onClick={() => setShowStatsTooltip((v) => !v)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
            >
              <FaChartLine className="text-xs" />
            </button>
          </Tooltip>
          {showStatsTooltip && (
            <div className="absolute right-0 top-8 w-36 bg-elevated border border-card-border/70 rounded-xl p-2 z-50 text-[10px] space-y-1 font-mono shadow-2xl">
              <div className="flex justify-between text-secondary">
                <span>FPS:</span>
                <span className="text-foreground font-semibold">{stats.fps}</span>
              </div>
              <div className="flex justify-between text-secondary">
                <span>Triangles:</span>
                <span className="text-foreground font-semibold">{stats.triangles}</span>
              </div>
              <div className="flex justify-between text-secondary">
                <span>Draw Calls:</span>
                <span className="text-foreground font-semibold">{stats.drawCalls}</span>
              </div>
            </div>
          )}
        </div>

        {/* GLSL Shader Lab Button (Desktop) */}
        {onOpenShaderEditor && (
          <Tooltip content="GLSL Shader Lab" side="bottom">
            <button
              onClick={onOpenShaderEditor}
              className="w-7 h-7 rounded-lg hidden md:flex items-center justify-center text-secondary hover:text-primary hover:bg-elevated transition-colors cursor-pointer"
            >
              <FaWandMagicSparkles className="text-xs" />
            </button>
          </Tooltip>
        )}


        {/* Share Button (Desktop) */}
        <Tooltip content="Copy Public Share Link" side="bottom">
          <button
            onClick={handleShare}
            className="hidden sm:flex px-2.5 py-1 rounded-lg bg-elevated hover:bg-elevated-hover text-secondary hover:text-foreground border border-card-border/60 transition-colors items-center space-x-1.5 cursor-pointer font-medium text-[11px]"
          >
            <FaShareNodes className="text-xs" />
            <span>{copiedShare ? 'Copied!' : 'Share'}</span>
          </button>
        </Tooltip>

        {/* Export Button */}
        <Tooltip content="Export Code & Scene" side="bottom">
          <button
            onClick={onOpenExport}
            className="px-2.5 sm:px-3 py-1 rounded-lg bg-foreground text-background font-semibold hover:opacity-90 transition-opacity flex items-center space-x-1 cursor-pointer text-[11px] shadow-sm"
          >
            <FaFileExport className="text-xs" />
            <span>Export</span>
          </button>
        </Tooltip>

        {/* Right Sidebar Toggle */}
        <Tooltip content="Toggle Properties Inspector" side="bottom">
          <button
            onClick={onToggleRightSidebar}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer shrink-0"
          >
            <FaTableColumns className="text-xs" />
          </button>
        </Tooltip>
      </div>
    </header>
  );
};
