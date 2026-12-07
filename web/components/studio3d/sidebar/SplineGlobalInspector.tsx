'use client';

import {
  CameraConfig,
  EnvironmentConfig,
  LightConfig,
  LightType,
} from '@/lib/studio3d/engine';
import { EnvironmentPhysicsConfig, GridPlane, SnappingMode } from '@/lib/studio3d/types/editorTypes';
import React from 'react';
import { SceneFrameSection } from './SceneFrameSection';
import { GlobalLightsSection } from './GlobalLightsSection';
import { SceneSimulationSection } from './SceneSimulationSection';
import { SceneEffectsSection } from './SceneEffectsSection';
import { AtmosphereWorldSection } from './AtmosphereWorldSection';

interface SplineGlobalInspectorProps {
  environment?: EnvironmentConfig;
  lights: LightConfig[];
  camera?: CameraConfig;
  physicsConfig: EnvironmentPhysicsConfig;
  gridPlane: GridPlane;
  snappingMode: SnappingMode;
  onUpdateEnvironment: (env: Partial<EnvironmentConfig>) => void;
  onUpdatePhysics: (physics: Partial<EnvironmentPhysicsConfig>) => void;
  onChangeGridPlane: (plane: GridPlane) => void;
  onChangeSnappingMode: (mode: SnappingMode) => void;
  onUpdateLight: (id: string, partial: Partial<LightConfig>) => void;
  onAddLight: (type: LightType) => void;
  onRemoveLight?: (id: string) => void;
}

/**
 * Global and Scene settings panel matching Spline / Blueprint layout.
 * Assembles Frame, Color/Camera, Lights, Simulation, Post-Processing Effects, Atmosphere, and Grids.
 */
export const SplineGlobalInspector: React.FC<SplineGlobalInspectorProps> = ({
  environment,
  lights,
  physicsConfig,
  gridPlane,
  snappingMode,
  onUpdateEnvironment,
  onUpdatePhysics,
  onChangeGridPlane,
  onChangeSnappingMode,
  onUpdateLight,
  onAddLight,
  onRemoveLight,
}) => {
  return (
    <div className="flex flex-col space-y-3.5 p-3 text-xs select-none">
      {/* 1. Frame & Scene Color / Play Camera */}
      <SceneFrameSection
        environment={environment}
        onUpdateEnvironment={onUpdateEnvironment}
      />

      {/* 2. Lighting Sources Section */}
      <GlobalLightsSection
        lights={lights}
        onAddLight={onAddLight}
        onUpdateLight={onUpdateLight}
        onRemoveLight={onRemoveLight}
      />

      {/* 3. Physics & Environment Simulation */}
      <SceneSimulationSection
        physicsConfig={physicsConfig}
        onUpdatePhysics={onUpdatePhysics}
      />

      {/* 4. Post-Processing Pipeline Effects (Bloom, SSAO, Fog, Vignette) */}
      <SceneEffectsSection
        environment={environment}
        onUpdateEnvironment={onUpdateEnvironment}
      />

      {/* 5. World Atmosphere & HDRI Reflections */}
      <AtmosphereWorldSection
        environment={environment}
        onUpdateEnvironment={onUpdateEnvironment}
      />

      {/* 6. Grid, Plane & Snapping */}
      <div className="space-y-2 pb-3 border-b border-card-border/50 text-secondary">
        <span className="font-semibold text-foreground text-[11px]">Grid & Snapping</span>

        <div className="flex items-center justify-between">
          <span>Ground Grid</span>
          <button
            onClick={() => onUpdateEnvironment({ gridVisible: !environment?.gridVisible })}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
              environment?.gridVisible ? 'bg-primary text-white' : 'bg-elevated text-secondary'
            }`}
          >
            {environment?.gridVisible ? 'Visible' : 'Hidden'}
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span>Soft Shadows</span>
          <button
            onClick={() => onUpdateEnvironment({ shadows: !environment?.shadows })}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
              environment?.shadows ? 'bg-primary text-white' : 'bg-elevated text-secondary'
            }`}
          >
            {environment?.shadows ? 'Active' : 'Disabled'}
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span>Grid Plane</span>
          <select
            value={gridPlane}
            onChange={(e) => onChangeGridPlane(e.target.value as GridPlane)}
            className="bg-elevated border border-card-border/60 rounded px-2 py-1 text-[11px] text-foreground focus:outline-none cursor-pointer"
          >
            <option value="floor-xz">Floor (XZ)</option>
            <option value="wall-xy">Wall (XY)</option>
            <option value="wall-yz">Wall (YZ)</option>
          </select>
        </div>

        <div className="flex items-center justify-between">
          <span>Snapping</span>
          <div className="flex items-center bg-elevated border border-card-border/60 rounded-lg p-0.5 space-x-0.5">
            {(['object', 'grid', 'off'] as SnappingMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => onChangeSnappingMode(mode)}
                className={`px-2 py-0.5 rounded text-[10px] capitalize cursor-pointer transition-colors ${
                  snappingMode === mode
                    ? 'bg-surface text-foreground font-semibold shadow-sm'
                    : 'text-secondary hover:text-foreground'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

