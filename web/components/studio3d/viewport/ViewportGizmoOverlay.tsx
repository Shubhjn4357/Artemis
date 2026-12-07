import React, { useState } from 'react';
import { TransformGizmoMode, ViewportShadingMode } from '@/lib/studio3d/types/editorTypes';
import {
  FaGlobe,
  FaCube,
  FaMagnet,
  FaArrowsUpDownLeftRight,
  FaRotate,
  FaMaximize,
  FaChevronRight,
} from 'react-icons/fa6';
import { Tooltip } from '@/components/studio3d/ui/Tooltip';

interface ViewportGizmoOverlayProps {
  coordSpace: 'world' | 'local';
  onToggleCoordSpace: () => void;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  activeCam: 'perspective' | 'iso' | 'top' | 'front';
  onChangeCam: (cam: 'perspective' | 'iso' | 'top' | 'front') => void;
  transformMode: TransformGizmoMode;
  shadingMode?: ViewportShadingMode;
  onChangeShadingMode?: (mode: ViewportShadingMode) => void;
  onFocusSelected?: () => void;
}

const SHADING_MODES: Array<{ id: ViewportShadingMode; label: string; tooltip: string }> = [
  { id: 'wireframe', label: 'Wire', tooltip: 'Wireframe Shading' },
  { id: 'solid', label: 'Solid', tooltip: 'Solid Clay Shading' },
  { id: 'material', label: 'Mat', tooltip: 'Material Preview Shading' },
  { id: 'rendered', label: 'Render', tooltip: 'Full Rendered Shading' },
];

/**
 * Floating helper gizmo and camera toolbar overlay docked inside the 3D viewport,
 * dynamically responsive on mobile and desktop with Viewport Shading Modes.
 */
export const ViewportGizmoOverlay: React.FC<ViewportGizmoOverlayProps> = ({
  coordSpace,
  onToggleCoordSpace,
  snapEnabled,
  onToggleSnap,
  activeCam,
  onChangeCam,
  transformMode,
  shadingMode = 'material',
  onChangeShadingMode,
  onFocusSelected,
}) => {
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  return (
    <>
      {/* Top-Right Helper Gizmo Settings: Space, Grid Snap, Shading Modes, & Camera */}
      <div className="absolute top-2 right-2 md:top-4 md:right-4 z-20 flex items-center space-x-1 md:space-x-1.5 bg-elevated/90 backdrop-blur-md border border-card-border/60 p-1 rounded-xl shadow-2xl text-[10px] md:text-[11px] select-none scale-90 sm:scale-100 origin-top-right">
        {/* Shading Modes Selector: Wireframe | Solid | Material | Rendered */}
        {onChangeShadingMode && (
          <div className="flex items-center space-x-0.5 bg-surface/80 p-0.5 rounded-lg border border-card-border/40">
            {SHADING_MODES.map((mode) => (
              <Tooltip key={mode.id} content={mode.tooltip} side="bottom">
                <button
                  onClick={() => onChangeShadingMode(mode.id)}
                  className={`px-1.5 md:px-2 py-0.5 rounded text-[9px] md:text-[10px] font-mono capitalize transition-colors cursor-pointer ${
                    shadingMode === mode.id
                      ? 'bg-primary text-white font-bold shadow-sm'
                      : 'text-secondary hover:text-foreground hover:bg-elevated'
                  }`}
                >
                  {mode.label}
                </button>
              </Tooltip>
            ))}
          </div>
        )}

        <div className="w-px h-3.5 bg-card-border/60 mx-0.5" />

        {/* Space mode: Global vs Local */}
        <Tooltip content="Toggle World / Local Coordinate Space" side="bottom">
          <button
            onClick={onToggleCoordSpace}
            className={`flex items-center space-x-1 px-2 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
              coordSpace === 'local'
                ? 'bg-primary text-white shadow-sm'
                : 'text-secondary hover:text-foreground hover:bg-surface/50'
            }`}
          >
            {coordSpace === 'local' ? <FaCube className="text-[10px]" /> : <FaGlobe className="text-[10px]" />}
            <span className="capitalize hidden sm:inline">{coordSpace}</span>
          </button>
        </Tooltip>

        {/* Snap to grid */}
        <Tooltip content="Toggle Grid Snapping" side="bottom">
          <button
            onClick={onToggleSnap}
            className={`flex items-center space-x-1 px-2 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
              snapEnabled
                ? 'bg-primary text-white shadow-sm'
                : 'text-secondary hover:text-foreground hover:bg-surface/50'
            }`}
          >
            <FaMagnet className="text-[10px]" />
            <span className="hidden sm:inline">Snap</span>
          </button>
        </Tooltip>

        <div className="w-px h-3.5 bg-card-border/60 mx-0.5" />

        {/* Camera Views dropdown */}
        <div className="flex items-center space-x-0.5 bg-surface/80 p-0.5 rounded-lg border border-card-border/40">
          {(['perspective', 'iso', 'top', 'front'] as const).map((cam) => (
            <Tooltip key={cam} content={`Switch to ${cam} camera`} side="bottom">
              <button
                onClick={() => onChangeCam(cam)}
                className={`px-1.5 md:px-2 py-0.5 rounded text-[9px] md:text-[10px] font-mono capitalize transition-colors cursor-pointer ${
                  activeCam === cam
                    ? 'bg-primary text-white font-bold shadow-sm'
                    : 'text-secondary hover:text-foreground hover:bg-elevated'
                }`}
              >
                {cam === 'perspective' ? 'Persp' : cam}
              </button>
            </Tooltip>
          ))}
        </div>
      </div>

      {/* Bottom-Left Transform Mode Indicator Tag */}
      <div className="absolute bottom-12 md:bottom-4 left-2 md:left-4 z-20 flex items-center space-x-1.5 md:space-x-2 bg-elevated/80 backdrop-blur-md px-2.5 py-1 md:px-3 md:py-1.5 rounded-xl border border-card-border/60 text-secondary text-[10px] md:text-[11px] shadow-lg font-mono scale-90 sm:scale-100 origin-bottom-left">
        {transformMode === 'translate' && <FaArrowsUpDownLeftRight className="text-primary text-xs" />}
        {transformMode === 'rotate' && <FaRotate className="text-primary text-xs" />}
        {transformMode === 'scale' && <FaMaximize className="text-primary text-xs" />}
        <span className="capitalize text-foreground font-semibold">{transformMode}</span>
        <span className="text-[9px] text-secondary/60 hidden sm:inline">(W/E/R)</span>
      </div>

      {/* Bottom-Right View Helper Dock matching Blueprint Screenshot [ ⬡ ] [ > ] */}
      <div className="absolute bottom-28 right-3 sm:right-4 z-20 flex items-center space-x-0.5 bg-elevated/90 backdrop-blur-md border border-card-border/60 p-0.5 rounded-xl shadow-xl text-xs select-none">
        <Tooltip content="Focus Camera on Selection" shortcut="F" side="left">
          <button
            onClick={onFocusSelected}
            className="w-6 h-6 rounded-lg flex items-center justify-center text-secondary hover:text-foreground hover:bg-surface transition-colors cursor-pointer"
          >
            <FaCube className="text-[11px]" />
          </button>
        </Tooltip>
        <div className="relative">
          <Tooltip content="Camera Projection Options" side="left">
            <button
              onClick={() => setViewMenuOpen((v) => !v)}
              className="w-6 h-6 rounded-lg flex items-center justify-center text-secondary hover:text-foreground hover:bg-surface transition-colors cursor-pointer"
            >
              <FaChevronRight className="text-[10px]" />
            </button>
          </Tooltip>
          {viewMenuOpen && (
            <div className="absolute bottom-8 right-0 w-32 bg-elevated/95 border border-card-border/70 rounded-xl shadow-2xl p-1 z-30 text-[11px] backdrop-blur-md">
              {(['perspective', 'iso', 'top', 'front'] as const).map((cam) => (
                <button
                  key={cam}
                  onClick={() => {
                    onChangeCam(cam);
                    setViewMenuOpen(false);
                  }}
                  className={`w-full px-2 py-1 rounded-lg text-left capitalize transition-colors cursor-pointer ${
                    activeCam === cam
                      ? 'bg-primary text-white font-semibold'
                      : 'text-secondary hover:text-foreground hover:bg-surface'
                  }`}
                >
                  {cam} View
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
