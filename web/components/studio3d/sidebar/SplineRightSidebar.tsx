'use client';

import {
  CameraConfig,
  EnvironmentConfig,
  GeometryParams,
  LightConfig,
  LightType,
  MaterialConfig,
  ObjectPhysicsConfig,
  SceneObjectConfig,
  Vec3,
} from '@/lib/studio3d/engine';
import { EnvironmentPhysicsConfig, GridPlane, SnappingMode } from '@/lib/studio3d/types/editorTypes';
import React, { useEffect, useState } from 'react';
import { FaCamera, FaChevronDown } from 'react-icons/fa6';
import { SplineGlobalInspector } from './SplineGlobalInspector';
import { SplineObjectInspector } from './SplineObjectInspector';
import { LightInspector } from './LightInspector';
import { MultiObjectInspector } from './MultiObjectInspector';
import { SubdivisionModifierSection } from './SubdivisionModifierSection';
import { Tabs } from '@/components/studio3d/ui';

interface SplineRightSidebarProps {
  selectedObject: SceneObjectConfig | null;
  selectedId?: string | null;
  selectedIds?: string[];
  allObjects?: SceneObjectConfig[];
  environment?: EnvironmentConfig;
  lights: LightConfig[];
  camera?: CameraConfig;
  physicsConfig: EnvironmentPhysicsConfig;
  gridPlane: GridPlane;
  snappingMode: SnappingMode;
  onUpdateTransform: (id: string, pos?: Vec3, rot?: Vec3, scale?: Vec3) => void;
  onUpdateMaterial: (id: string, mat: Partial<MaterialConfig>) => void;
  onUpdateGeometry?: (id: string, geom: Partial<GeometryParams>) => void;
  onUpdateObjectPhysics?: (id: string, physics: ObjectPhysicsConfig) => void;
  onUpdateModifiers?: (id: string, modifiers: import('@/lib/studio3d/engine').MeshModifier[]) => void;
  onBatchTransform?: (deltaPos: Vec3, scaleFactor: number) => void;
  onBatchMaterial?: (mat: Partial<MaterialConfig>) => void;
  onAlignAxis?: (axis: 'x' | 'y' | 'z') => void;
  onGroupSelected?: () => void;
  onApplyImpulse?: (id: string, impulse: Vec3) => void;
  onResetSimulation?: () => void;
  onUpdateEnvironment: (env: Partial<EnvironmentConfig>) => void;
  onUpdatePhysics: (physics: Partial<EnvironmentPhysicsConfig>) => void;
  onChangeGridPlane: (plane: GridPlane) => void;
  onChangeSnappingMode: (mode: SnappingMode) => void;
  onUpdateLight: (id: string, partial: Partial<LightConfig>) => void;
  onAddLight: (type: LightType) => void;
  onRemoveLight?: (id: string) => void;
  onDuplicateObject: (id: string) => void;
  onDeleteObject: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onOpenVectorWorkspace?: () => void;
  onOpenShaderEditor?: () => void;
  onUpdateStates?: (id: string, states: import('@/lib/studio3d/engine').ObjectStateConfig[], activeId: string) => void;
  onUpdateEvents?: (id: string, events: import('@/lib/studio3d/engine').ObjectEventConfig[]) => void;
  onUnlinkAsset?: (id: string) => void;
  isEditingMesh?: boolean;
  subdivisionLevel?: number;
  onChangeSubdivisionLevel?: (level: number) => void;
  onIncreaseBaseSubdivision?: () => void;
  onEnterMeshEdit?: () => void;
}

/**
 * Wise Right Sidebar Inspector with Camera view switch, Global Scene settings,
 * multi-object batch inspector, light inspector, and object properties.
 */
export const SplineRightSidebar: React.FC<SplineRightSidebarProps> = ({
  selectedObject,
  selectedId,
  selectedIds = [],
  allObjects = [],
  environment,
  lights,
  camera,
  physicsConfig,
  gridPlane,
  snappingMode,
  onUpdateTransform,
  onUpdateMaterial,
  onUpdateGeometry,
  onUpdateObjectPhysics,
  onUpdateModifiers,
  onBatchTransform,
  onBatchMaterial,
  onAlignAxis,
  onGroupSelected,
  onApplyImpulse,
  onResetSimulation,
  onUpdateEnvironment,
  onUpdatePhysics,
  onChangeGridPlane,
  onChangeSnappingMode,
  onUpdateLight,
  onAddLight,
  onRemoveLight,
  onDuplicateObject,
  onDeleteObject,
  onToggleVisibility,
  onOpenVectorWorkspace,
  onOpenShaderEditor,
  isEditingMesh,
  subdivisionLevel = 1,
  onChangeSubdivisionLevel,
  onIncreaseBaseSubdivision,
  onEnterMeshEdit,
  onUpdateStates,
  onUpdateEvents,
  onUnlinkAsset,
}) => {
  const [activeInspector, setActiveInspector] = useState<'object' | 'global'>('global');

  const multiSelectedObjects =
    selectedIds.length > 1 ? allObjects.filter((o) => selectedIds.includes(o.id)) : [];
  const isMultiSelect = multiSelectedObjects.length > 1;
  const selectedLight = !selectedObject ? lights.find((l) => l.id === selectedId) : null;

  useEffect(() => {
    if (selectedObject || isMultiSelect || selectedLight) {
      setActiveInspector('object');
    }
  }, [selectedObject?.id, isMultiSelect, selectedLight?.id]);

  const showDetailInspector = (selectedObject || isMultiSelect || selectedLight) && activeInspector === 'object';

  return (
    <aside className="w-72 h-full bg-surface border-l border-card-border/60 flex flex-col shrink-0 overflow-hidden select-none z-20">
      {/* Top Header: Camera Switcher & Mode Pill */}
      <div className="h-10 px-3 border-b border-card-border/60 flex items-center justify-between">
        <button className="flex items-center space-x-2 text-secondary hover:text-foreground transition-colors cursor-pointer text-xs">
          <FaCamera className="text-xs" />
          <span className="font-medium">Perspective Camera</span>
          <FaChevronDown className="text-[9px]" />
        </button>

        {(selectedObject || isMultiSelect || selectedLight) && (
          <Tabs<'object' | 'global'>
            tabs={[
              { id: 'object', label: isMultiSelect ? 'Multi' : selectedLight ? 'Light' : 'Object' },
              { id: 'global', label: 'Scene' },
            ]}
            activeTab={activeInspector}
            onChange={setActiveInspector}
            variant="compact"
          />
        )}
      </div>

      {/* Main Inspector Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        {showDetailInspector ? (
          isMultiSelect ? (
            <MultiObjectInspector
              selectedObjects={multiSelectedObjects}
              onBatchTransform={onBatchTransform ?? (() => {})}
              onBatchMaterial={onBatchMaterial ?? (() => {})}
              onGroupSelected={onGroupSelected}
              onAlignAxis={onAlignAxis}
              onBatchDelete={() => selectedIds.forEach((id) => onDeleteObject(id))}
              onBatchDuplicate={() => selectedIds.forEach((id) => onDuplicateObject(id))}
              onBatchToggleVisibility={() => selectedIds.forEach((id) => onToggleVisibility(id))}
            />
          ) : selectedLight ? (
            <LightInspector
              light={selectedLight}
              onUpdateLight={onUpdateLight}
              onRemoveLight={onRemoveLight}
            />
          ) : selectedObject ? (
            <div className="flex flex-col">
              {isEditingMesh && (
                <div className="p-3 border-b border-card-border/60 bg-primary/5">
                  <SubdivisionModifierSection
                    level={subdivisionLevel}
                    onChangeLevel={onChangeSubdivisionLevel ?? (() => {})}
                    onIncreaseBaseSubdivision={onIncreaseBaseSubdivision ?? (() => {})}
                  />
                </div>
              )}
              <SplineObjectInspector
                object={selectedObject}
                allObjects={allObjects}
                onUpdateTransform={onUpdateTransform}
                onUpdateMaterial={onUpdateMaterial}
                onUpdateGeometry={onUpdateGeometry}
                onUpdatePhysics={onUpdateObjectPhysics}
                onUpdateModifiers={onUpdateModifiers}
                onApplyImpulse={onApplyImpulse}
                onResetSimulation={onResetSimulation}
                onOpenVectorWorkspace={onOpenVectorWorkspace}
                onOpenShaderEditor={onOpenShaderEditor}
                onDuplicate={onDuplicateObject}
                onDelete={onDeleteObject}
                onToggleVisibility={onToggleVisibility}
                onEnterMeshEdit={onEnterMeshEdit}
                onUpdateStates={onUpdateStates}
                onUpdateEvents={onUpdateEvents}
                onUnlinkAsset={onUnlinkAsset}
              />
            </div>
          ) : null
        ) : (
          <SplineGlobalInspector
            environment={environment}
            lights={lights}
            camera={camera}
            physicsConfig={physicsConfig}
            gridPlane={gridPlane}
            snappingMode={snappingMode}
            onUpdateEnvironment={onUpdateEnvironment}
            onUpdatePhysics={onUpdatePhysics}
            onChangeGridPlane={onChangeGridPlane}
            onChangeSnappingMode={onChangeSnappingMode}
            onUpdateLight={onUpdateLight}
            onAddLight={onAddLight}
            onRemoveLight={onRemoveLight}
          />
        )}
      </div>
    </aside>
  );
};
