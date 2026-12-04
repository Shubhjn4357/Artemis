'use client';

import React from 'react';
import {
  SceneObjectConfig,
  Vec3,
  MaterialConfig,
  GeometryParams,
  MeshModifier,
  ObjectPhysicsConfig,
  ObjectStateConfig,
  ObjectEventConfig,
} from '@/lib/studio3d/engine';
import {
  FaTrashCan,
  FaCopy,
  FaEye,
  FaShapes,
  FaEyeSlash,
} from 'react-icons/fa6';
import { Tooltip } from '@/components/studio3d/ui/Tooltip';
import { ObjectMaterialSection } from './ObjectMaterialSection';
import { ObjectGeometrySection } from './ObjectGeometrySection';
import { ObjectVectorExtrudeSection } from './ObjectVectorExtrudeSection';
import { ObjectTextSection } from './ObjectTextSection';
import { ObjectPhysicsSection } from './ObjectPhysicsSection';
import { ObjectModifiersSection } from './ObjectModifiersSection';
import { ObjectTransformSection } from './ObjectTransformSection';
import { ObjectStatesSection } from './ObjectStatesSection';
import { ObjectEventsSection } from './ObjectEventsSection';
import { ObjectSubdivisionSection } from './ObjectSubdivisionSection';
import { ObjectVisibilitySection } from './ObjectVisibilitySection';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface SplineObjectInspectorProps {
  object: SceneObjectConfig;
  allObjects?: SceneObjectConfig[];
  onUpdateTransform: (id: string, pos?: Vec3, rot?: Vec3, scale?: Vec3) => void;
  onUpdateMaterial: (id: string, mat: Partial<MaterialConfig>) => void;
  onUpdateGeometry?: (id: string, geom: Partial<GeometryParams>) => void;
  onUpdatePhysics?: (id: string, physics: ObjectPhysicsConfig) => void;
  onUpdateModifiers?: (id: string, modifiers: MeshModifier[]) => void;
  onUpdateStates?: (id: string, states: ObjectStateConfig[], activeId: string) => void;
  onUpdateEvents?: (id: string, events: ObjectEventConfig[]) => void;
  onUnlinkAsset?: (id: string) => void;
  onApplyImpulse?: (id: string, impulse: Vec3) => void;
  onResetSimulation?: () => void;
  onOpenVectorWorkspace?: () => void;
  onOpenShaderEditor?: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onEnterMeshEdit?: () => void;
}

/**
 * Inspector panel for the currently selected 3D mesh object.
 * Assembles Transform, States, Events, Geometry, Subdivision, Material, Physics, and Visibility.
 */
export const SplineObjectInspector: React.FC<SplineObjectInspectorProps> = ({
  object,
  allObjects = [],
  onUpdateTransform,
  onUpdateMaterial,
  onUpdateGeometry,
  onUpdatePhysics,
  onUpdateModifiers,
  onUpdateStates,
  onUpdateEvents,
  onUnlinkAsset,
  onApplyImpulse,
  onResetSimulation,
  onOpenVectorWorkspace,
  onOpenShaderEditor,
  onDuplicate,
  onDelete,
  onToggleVisibility,
  onEnterMeshEdit,
}) => {
  return (
    <div className="flex flex-col space-y-3.5 p-3 text-xs select-none">
      {/* 1. Object Header & Actions */}
      <div className="flex items-center justify-between pb-3 border-b border-card-border/50">
        <div className="flex items-center space-x-2">
          <FaShapes className="text-primary text-xs" />
          <span className="font-semibold text-foreground text-xs truncate max-w-[130px]">
            {object.name}
          </span>
        </div>

        <div className="flex items-center space-x-1">
          <Tooltip content={object.visible ? 'Hide Object' : 'Show Object'} side="bottom">
            <button
              onClick={() => onToggleVisibility(object.id)}
              className="p-1 rounded text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
            >
              {object.visible ? <FaEye className="text-xs" /> : <FaEyeSlash className="text-xs text-secondary/40" />}
            </button>
          </Tooltip>
          <Tooltip content="Duplicate Object" shortcut="Shift+D" side="bottom">
            <button
              onClick={() => {
                onDuplicate(object.id);
                toast.success(`Duplicated ${object.name}`);
              }}
              className="p-1 rounded text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
            >
              <FaCopy className="text-xs" />
            </button>
          </Tooltip>
          <Tooltip content="Delete Object" shortcut="Del" side="bottom">
            <button
              onClick={() => {
                onDelete(object.id);
                toast.info(`Deleted ${object.name}`);
              }}
              className="p-1 rounded text-secondary hover:text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer"
            >
              <FaTrashCan className="text-xs" />
            </button>
          </Tooltip>
        </div>
      </div>

      {/* 2. Transform Coordinates */}
      <ObjectTransformSection
        position={object.position}
        rotation={object.rotation}
        scale={object.scale}
        onUpdateTransform={(pos, rot, scl) => onUpdateTransform(object.id, pos, rot, scl)}
      />

      {/* 3. Interactive States */}
      <ObjectStatesSection
        states={object.states}
        activeStateId={object.activeStateId}
        currentPosition={object.position}
        currentRotation={object.rotation}
        currentScale={object.scale}
        currentMaterial={object.material}
        onUpdateStates={(st, activeId) => onUpdateStates?.(object.id, st, activeId)}
        onApplyState={(st) => {
          if (st.position || st.rotation || st.scale) {
            onUpdateTransform(object.id, st.position, st.rotation, st.scale);
          }
          if (st.material) {
            onUpdateMaterial(object.id, st.material);
          }
        }}
      />

      {/* 4. Interactive Events */}
      <ObjectEventsSection
        events={object.events}
        states={object.states}
        onUpdateEvents={(ev) => onUpdateEvents?.(object.id, ev)}
      />

      {/* 5. Parametric Geometry Dimensions */}
      {onUpdateGeometry && object.type === 'text-3d' && (
        <ObjectTextSection
          objectId={object.id}
          geometry={object.geometry}
          onUpdateGeometry={onUpdateGeometry}
          onConvertToShape={() => {
            onUpdateGeometry(object.id, {
              vectorConfig: {
                shapeType: 'custom-path',
                depth: object.geometry.depth ?? 0.2,
                bevelEnabled: object.geometry.bevelEnabled ?? true,
                bevelThickness: object.geometry.bevelThickness ?? 0.03,
                bevelSize: object.geometry.bevelSize ?? 0.02,
                bevelSegments: object.geometry.bevelSegments ?? 2,
                curveSegments: 12,
              },
            });
            toast.success('Text converted to editable vector mesh');
          }}
        />
      )}

      {onUpdateGeometry &&
        object.type !== 'vector-shape' &&
        object.type !== 'svg-extrusion' &&
        object.type !== 'text-3d' && (
          <ObjectGeometrySection
            objectId={object.id}
            type={object.type}
            geometry={object.geometry}
            onUpdateGeometry={onUpdateGeometry}
            onEnterMeshEdit={onEnterMeshEdit}
          />
        )}

      {onUpdateGeometry && (object.type === 'vector-shape' || object.type === 'svg-extrusion') && (
        <ObjectVectorExtrudeSection
          objectId={object.id}
          geometry={object.geometry}
          onUpdateGeometry={onUpdateGeometry}
          onOpenVectorWorkspace={onOpenVectorWorkspace}
        />
      )}

      {/* 6. Subdivision Modifier matching Blueprint */}
      {onUpdateModifiers && (
        <ObjectSubdivisionSection
          modifiers={object.modifiers}
          onUpdateModifiers={(mods) => onUpdateModifiers(object.id, mods)}
        />
      )}

      {/* 7. Material & Shaders Section */}
      <ObjectMaterialSection
        objectId={object.id}
        objectName={object.name}
        material={object.material}
        linkedAssetId={object.linkedAssetId}
        onUpdateMaterial={onUpdateMaterial}
        onOpenShaderEditor={onOpenShaderEditor}
        onUnlinkAsset={() => onUnlinkAsset?.(object.id)}
      />

      {/* 8. Rigid-Body Physics Section */}
      <ObjectPhysicsSection
        selectedObject={object}
        onUpdatePhysics={(phys) => onUpdatePhysics?.(object.id, phys)}
        onApplyImpulse={(impulse) => onApplyImpulse?.(object.id, impulse)}
        onResetSimulation={onResetSimulation}
      />

      {/* 9. Parametric Modifiers Section */}
      <ObjectModifiersSection
        selectedObject={object}
        allObjects={allObjects}
        onUpdateModifiers={(mods) => onUpdateModifiers?.(object.id, mods)}
      />

      {/* 10. Visibility: Wireframe, Shading, Sides */}
      <ObjectVisibilitySection
        material={object.material}
        onUpdateMaterial={(mat) => onUpdateMaterial(object.id, mat)}
      />
    </div>
  );
};
