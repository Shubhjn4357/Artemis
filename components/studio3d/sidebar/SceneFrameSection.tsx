'use client';

import React from 'react';
import { EnvironmentConfig } from '@/lib/studio3d/engine';

interface SceneFrameSectionProps {
  environment?: EnvironmentConfig;
  onUpdateEnvironment: (env: Partial<EnvironmentConfig>) => void;
}

/**
 * Blueprint Frame & Scene Settings matching Screenshot 2026-10-12 212141.
 * Provides Frame Size, Auto Zoom toggle, BG Color with opacity, and Play Camera selection.
 */
export const SceneFrameSection: React.FC<SceneFrameSectionProps> = ({
  environment,
  onUpdateEnvironment,
}) => {
  const frameSize = environment?.frameSize || 'Responsive';
  const autoZoom = environment?.autoZoom ?? true;
  const bgColor = environment?.background || '#0c0d14';
  const playCamera = environment?.playCamera || 'Personal Camera';

  return (
    <div className="space-y-3.5 pb-3 border-b border-card-border/50 text-secondary text-xs select-none">
      {/* Frame Section */}
      <div className="space-y-2">
        <span className="font-semibold text-foreground text-[11px] uppercase tracking-wider">
          Frame
        </span>

        <div className="flex items-center justify-between">
          <span className="text-[10px] text-secondary/80">Size</span>
          <select
            value={frameSize}
            onChange={(e) => onUpdateEnvironment({ frameSize: e.target.value })}
            className="w-32 px-2 py-1 bg-elevated border border-card-border/70 rounded-lg text-foreground text-[11px] focus:outline-none cursor-pointer"
          >
            <option value="Responsive">Responsive</option>
            <option value="1920x1080">1920 × 1080</option>
            <option value="1080x1920">1080 × 1920</option>
            <option value="1200x630">1200 × 630</option>
            <option value="Custom">Custom</option>
          </select>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[10px] text-secondary/80">Auto Zoom</span>
          <div className="flex items-center bg-elevated rounded-lg p-0.5 border border-card-border/60">
            <button
              type="button"
              onClick={() => onUpdateEnvironment({ autoZoom: true })}
              className={`px-3 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                autoZoom ? 'bg-surface text-foreground shadow-xs' : 'text-secondary hover:text-foreground'
              }`}
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => onUpdateEnvironment({ autoZoom: false })}
              className={`px-3 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                !autoZoom ? 'bg-surface text-foreground shadow-xs' : 'text-secondary hover:text-foreground'
              }`}
            >
              No
            </button>
          </div>
        </div>
      </div>

      {/* Scene Section */}
      <div className="space-y-2 pt-2 border-t border-card-border/40">
        <span className="font-semibold text-foreground text-[11px] uppercase tracking-wider">
          Scene
        </span>

        {/* BG Color with Opacity matching Blueprint */}
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-secondary/80">BG Color</span>
          <div className="flex items-center space-x-1.5">
            <input
              type="color"
              value={bgColor.startsWith('#') ? bgColor : `#${bgColor}`}
              onChange={(e) => onUpdateEnvironment({ background: e.target.value })}
              className="w-5 h-5 rounded border border-card-border/70 cursor-pointer p-0 bg-transparent"
            />
            <span className="font-mono text-[10px] text-foreground uppercase px-1.5 py-0.5 bg-elevated rounded border border-card-border/50">
              {bgColor.replace('#', '')}
            </span>
            <span className="text-[10px] text-secondary font-mono">100%</span>
          </div>
        </div>

        {/* Play Camera Dropdown */}
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-secondary/80">Play Camera</span>
          <select
            value={playCamera}
            onChange={(e) => onUpdateEnvironment({ playCamera: e.target.value })}
            className="w-32 px-2 py-1 bg-elevated border border-card-border/70 rounded-lg text-foreground text-[11px] focus:outline-none cursor-pointer"
          >
            <option value="Personal Camera">Personal Camera</option>
            <option value="Main Camera">Main Camera</option>
            <option value="Default View">Default View</option>
          </select>
        </div>
      </div>
    </div>
  );
};
