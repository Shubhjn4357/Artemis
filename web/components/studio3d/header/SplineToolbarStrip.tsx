'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Tooltip } from '@/components/studio3d/ui/Tooltip';
import { GeometryType, LightType } from '@/lib/studio3d/engine';
import { EditorMode } from '@/lib/studio3d/types/editorTypes';
import { toast } from '@/lib/studio3d/hooks/useToast';
import {
  FaPlus,
  FaPenNib,
  FaStopwatch,
  FaRegCommentDots,
} from 'react-icons/fa6';
import { QuickAddPopover } from './QuickAddPopover';
import {
  GeometryMenu,
  Shape2DMenu,
  PenMenu,
  TextMenu,
} from './ToolbarCreationPopovers';
import { IconCube, IconRectangle, IconText, IconPointer } from './ToolbarPrimitiveIcons';

interface SplineToolbarStripProps {
  editorMode: EditorMode;
  onChangeEditorMode: (mode: EditorMode) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onAddObject: (type: GeometryType, name?: string, pos?: any, geom?: any, mat?: any) => void;
  onAddLight: (type: LightType) => void;
  onOpenVectorWorkspace?: () => void;
  onToggleTimeline?: () => void;
  isTimelineOpen?: boolean;
}

type ActiveMenu = 'quickadd' | 'shape2d' | 'geometry' | 'text' | 'pen' | null;

/**
 * Centered floating toolbar dock with mode switcher and creation option popovers,
 * precisely matching Spline 3D blueprint layout.
 */
export const SplineToolbarStrip: React.FC<SplineToolbarStripProps> = ({
  editorMode,
  onChangeEditorMode,
  isPlaying,
  onTogglePlay,
  onAddObject,
  onAddLight,
  onOpenVectorWorkspace,
  onToggleTimeline,
  isTimelineOpen = false,
}) => {
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>(null);
  const [isCommentMode, setIsCommentMode] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close popover when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setActiveMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleMenu = (menu: ActiveMenu) => {
    setActiveMenu((curr) => (curr === menu ? null : menu));
  };

  const closeMenu = () => setActiveMenu(null);

  const toggleComments = () => {
    const next = !isCommentMode;
    setIsCommentMode(next);
    if (next) {
      toast.info('Comment Mode Active: Click any 3D surface to place pin');
    } else {
      toast.info('Comment Mode exited');
    }
  };

  return (
    <div ref={containerRef} className="relative flex items-center space-x-1 sm:space-x-2.5 overflow-visible">
      {/* Mode Segmented Switch: Preview | Edit | Code */}
      <div className="flex items-center bg-elevated border border-card-border/60 rounded-xl p-0.5 space-x-0.5 shrink-0">
        {(['preview', 'edit', 'code'] as EditorMode[]).map((mode) => (
          <Tooltip key={mode} content={`Switch to ${mode} mode`} side="bottom">
            <button
              onClick={() => onChangeEditorMode(mode)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize transition-all cursor-pointer ${
                mode === 'code' ? 'hidden sm:inline-block ' : ''
              }${
                editorMode === mode
                  ? 'bg-surface text-foreground shadow-sm font-semibold'
                  : 'text-secondary hover:text-foreground'
              }`}
            >
              {mode}
            </button>
          </Tooltip>
        ))}
      </div>

      {/* Floating Tools Strip matching Spline Blueprint */}
      <div className="flex items-center bg-elevated border border-card-border/60 rounded-xl px-1 py-0.5 space-x-0.5">
        {/* 1. Quick Add (+) Menu */}
        <div className="relative">
          <Tooltip content="Quick Add Object / Light" shortcut="A" side="bottom">
            <button
              onClick={() => toggleMenu('quickadd')}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                activeMenu === 'quickadd'
                  ? 'bg-surface text-foreground shadow-sm'
                  : 'text-secondary hover:text-foreground hover:bg-surface/60'
              }`}
            >
              <FaPlus className="text-xs" />
            </button>
          </Tooltip>
          {activeMenu === 'quickadd' && (
            <div onMouseDown={(e) => e.stopPropagation()} className="absolute left-0 top-9 z-50">
              <QuickAddPopover
                onAddObject={onAddObject}
                onAddLight={onAddLight}
                onOpenVectorWorkspace={onOpenVectorWorkspace}
                onClose={closeMenu}
              />
            </div>
          )}
        </div>

        {/* 2. 2D Shapes (Rectangle / Ellipse / Triangle / Polygon / Star) */}
        <div className="relative">
          <Tooltip content="2D Geometric Shapes" shortcut="R" side="bottom">
            <button
              onClick={() => toggleMenu('shape2d')}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                activeMenu === 'shape2d'
                  ? 'bg-surface text-foreground shadow-sm'
                  : 'text-secondary hover:text-foreground hover:bg-surface/60'
              }`}
            >
              <IconRectangle className="w-3.5 h-3.5" />
            </button>
          </Tooltip>
          {activeMenu === 'shape2d' && (
            <div onMouseDown={(e) => e.stopPropagation()} className="absolute left-0 top-9 z-50">
              <Shape2DMenu onAddObject={onAddObject} onAddLight={onAddLight} onClose={closeMenu} />
            </div>
          )}
        </div>

        {/* 3. 3D Primitives (Cube, Sphere, Cylinder, Torus, Helix, Cone, Pyramid, Icosahedron...) */}
        <div className="relative">
          <Tooltip content="3D Geometric Primitives" shortcut="C" side="bottom">
            <button
              onClick={() => toggleMenu('geometry')}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                activeMenu === 'geometry'
                  ? 'bg-surface text-foreground shadow-sm'
                  : 'text-secondary hover:text-foreground hover:bg-surface/60'
              }`}
            >
              <IconCube className="w-3.5 h-3.5" />
            </button>
          </Tooltip>
          {activeMenu === 'geometry' && (
            <div onMouseDown={(e) => e.stopPropagation()} className="absolute left-0 top-9 z-50">
              <GeometryMenu onAddObject={onAddObject} onAddLight={onAddLight} onClose={closeMenu} />
            </div>
          )}
        </div>

        {/* 4. 3D Typography Creator (T) */}
        <div className="relative">
          <Tooltip content="3D Typography Tool" shortcut="T" side="bottom">
            <button
              onClick={() => toggleMenu('text')}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                activeMenu === 'text'
                  ? 'bg-surface text-foreground shadow-sm'
                  : 'text-secondary hover:text-foreground hover:bg-surface/60'
              }`}
            >
              <IconText className="w-3.5 h-3.5" />
            </button>
          </Tooltip>
          {activeMenu === 'text' && (
            <div onMouseDown={(e) => e.stopPropagation()} className="absolute left-1/2 -translate-x-1/2 top-9 z-50">
              <TextMenu onAddObject={onAddObject} onAddLight={onAddLight} onClose={closeMenu} />
            </div>
          )}
        </div>

        {/* 5. Vector Pen Extruder */}
        <div className="relative">
          <Tooltip content="Vector Pen Tool" shortcut="P" side="bottom">
            <button
              onClick={() => toggleMenu('pen')}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                activeMenu === 'pen'
                  ? 'bg-surface text-foreground shadow-sm'
                  : 'text-secondary hover:text-foreground hover:bg-surface/60'
              }`}
            >
              <FaPenNib className="text-xs" />
            </button>
          </Tooltip>
          {activeMenu === 'pen' && (
            <div onMouseDown={(e) => e.stopPropagation()} className="absolute left-1/2 -translate-x-1/2 top-9 z-50">
              <PenMenu
                onAddObject={onAddObject}
                onAddLight={onAddLight}
                onOpenVectorWorkspace={onOpenVectorWorkspace}
                onClose={closeMenu}
              />
            </div>
          )}
        </div>

        {/* 6. Comments & 3D Annotations */}
        <Tooltip content={isCommentMode ? 'Exit Comment Mode' : 'Add 3D Comment Pins'} shortcut="M" side="bottom">
          <button
            onClick={toggleComments}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              isCommentMode
                ? 'bg-primary text-white shadow-sm'
                : 'text-secondary hover:text-foreground hover:bg-surface/60'
            }`}
          >
            <FaRegCommentDots className="text-xs" />
          </button>
        </Tooltip>

        {/* 7. Cursor Select / Transform Tool */}
        <Tooltip content="Select Tool" shortcut="V" side="bottom">
          <button
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              editorMode === 'edit'
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-secondary hover:text-foreground hover:bg-surface/60'
            }`}
          >
            <IconPointer className="w-3.5 h-3.5" />
          </button>
        </Tooltip>

        {/* 8. Animation Timeline Toggle */}
        {onToggleTimeline ? (
          <Tooltip content={isTimelineOpen ? 'Hide Animation Timeline' : 'Open Animation Timeline'} shortcut="Shift+T" side="bottom">
            <button
              onClick={onToggleTimeline}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                isTimelineOpen
                  ? 'bg-primary/20 text-primary shadow-sm'
                  : 'text-secondary hover:text-foreground hover:bg-surface/60'
              }`}
            >
              <FaStopwatch className="text-xs" />
            </button>
          </Tooltip>
        ) : (
          <Tooltip content={isPlaying ? 'Pause Simulation' : 'Play World Simulation'} shortcut="Space" side="bottom">
            <button
              onClick={onTogglePlay}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                isPlaying ? 'text-primary' : 'text-secondary hover:text-foreground hover:bg-surface/60'
              }`}
            >
              <FaStopwatch className="text-xs" />
            </button>
          </Tooltip>
        )}
      </div>
    </div>
  );
};
