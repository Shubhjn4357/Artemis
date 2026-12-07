'use client';

import React from 'react';
import { MaterialConfig, SceneObjectConfig, Vec3 } from '@/lib/studio3d/engine';
import { CustomColorPicker } from '@/components/studio3d/ui/CustomColorPicker';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { toast } from '@/lib/studio3d/hooks/useToast';
import {
  FaArrowsUpDownLeftRight,
  FaCopy,
  FaEye,
  FaLayerGroup,
  FaObjectGroup,
  FaPalette,
  FaTrashCan,
} from 'react-icons/fa6';

interface MultiObjectInspectorProps {
  selectedObjects: SceneObjectConfig[];
  onBatchTransform: (deltaPos: Vec3, scaleFactor: number) => void;
  onBatchMaterial: (mat: Partial<MaterialConfig>) => void;
  onGroupSelected?: () => void;
  onBatchDelete?: () => void;
  onBatchDuplicate?: () => void;
  onBatchToggleVisibility?: () => void;
  onAlignAxis?: (axis: 'x' | 'y' | 'z') => void;
}

/**
 * Inspector shown when multiple objects are selected in the viewport.
 * Enables batch transformation, shared material adjustments, grouping, and axis alignment.
 */
export const MultiObjectInspector: React.FC<MultiObjectInspectorProps> = ({
  selectedObjects,
  onBatchTransform,
  onBatchMaterial,
  onGroupSelected,
  onBatchDelete,
  onBatchDuplicate,
  onBatchToggleVisibility,
  onAlignAxis,
}) => {
  const count = selectedObjects.length;
  const firstMat = selectedObjects[0]?.material;

  const handleAlign = (axis: 'x' | 'y' | 'z') => {
    onAlignAxis?.(axis);
    toast.info(`Aligned ${count} objects on ${axis.toUpperCase()} axis`);
  };

  return (
    <div className="flex flex-col space-y-4 p-3 text-xs select-none">
      {/* Selection Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-card-border/60 text-foreground">
        <div className="flex items-center space-x-2">
          <FaLayerGroup className="text-primary text-sm" />
          <span className="font-semibold text-xs">Multi-Selection</span>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-[10px] font-mono">
          {count} Selected
        </span>
      </div>

      {/* Quick Actions (Group, Duplicate, Visibility, Delete) */}
      <div className="grid grid-cols-4 gap-1.5">
        {onGroupSelected && (
          <button
            onClick={onGroupSelected}
            className="flex flex-col items-center justify-center p-2 rounded-lg bg-elevated hover:bg-elevated-hover border border-card-border text-foreground transition-colors cursor-pointer"
            title="Group (Ctrl+G)"
          >
            <FaObjectGroup className="text-xs text-primary mb-1" />
            <span className="text-[10px]">Group</span>
          </button>
        )}
        {onBatchDuplicate && (
          <button
            onClick={onBatchDuplicate}
            className="flex flex-col items-center justify-center p-2 rounded-lg bg-elevated hover:bg-elevated-hover border border-card-border text-foreground transition-colors cursor-pointer"
            title="Duplicate Selection"
          >
            <FaCopy className="text-xs text-sky-400 mb-1" />
            <span className="text-[10px]">Clone</span>
          </button>
        )}
        {onBatchToggleVisibility && (
          <button
            onClick={onBatchToggleVisibility}
            className="flex flex-col items-center justify-center p-2 rounded-lg bg-elevated hover:bg-elevated-hover border border-card-border text-foreground transition-colors cursor-pointer"
            title="Toggle Visibility"
          >
            <FaEye className="text-xs text-amber-400 mb-1" />
            <span className="text-[10px]">Hide/Show</span>
          </button>
        )}
        {onBatchDelete && (
          <button
            onClick={onBatchDelete}
            className="flex flex-col items-center justify-center p-2 rounded-lg bg-elevated hover:bg-rose-500/20 border border-card-border hover:border-rose-500/40 text-foreground transition-colors cursor-pointer"
            title="Delete Selection"
          >
            <FaTrashCan className="text-xs text-rose-400 mb-1" />
            <span className="text-[10px]">Delete</span>
          </button>
        )}
      </div>

      {/* Align Selection */}
      <div className="space-y-1.5 pb-3 border-b border-card-border/50 text-secondary">
        <span className="text-[11px] font-semibold text-foreground">Align to Center</span>
        <div className="grid grid-cols-3 gap-1">
          <button
            onClick={() => handleAlign('x')}
            className="py-1 rounded border border-card-border bg-elevated hover:text-foreground text-[10px] font-mono font-medium transition-colors cursor-pointer"
          >
            Align X
          </button>
          <button
            onClick={() => handleAlign('y')}
            className="py-1 rounded border border-card-border bg-elevated hover:text-foreground text-[10px] font-mono font-medium transition-colors cursor-pointer"
          >
            Align Y
          </button>
          <button
            onClick={() => handleAlign('z')}
            className="py-1 rounded border border-card-border bg-elevated hover:text-foreground text-[10px] font-mono font-medium transition-colors cursor-pointer"
          >
            Align Z
          </button>
        </div>
      </div>

      {/* Shared Batch Transformation */}
      <div className="space-y-2.5 pb-3 border-b border-card-border/50 text-secondary">
        <div className="flex items-center space-x-1.5 text-foreground font-semibold text-[11px]">
          <FaArrowsUpDownLeftRight className="text-primary text-xs" />
          <span>Batch Transform</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <button
            onClick={() => onBatchTransform([-0.5, 0, 0], 1)}
            className="py-1 rounded bg-elevated hover:bg-surface border border-card-border text-foreground transition-colors cursor-pointer"
          >
            ← Move X
          </button>
          <button
            onClick={() => onBatchTransform([0, 0.5, 0], 1)}
            className="py-1 rounded bg-elevated hover:bg-surface border border-card-border text-foreground transition-colors cursor-pointer"
          >
            ↑ Move Y
          </button>
          <button
            onClick={() => onBatchTransform([0.5, 0, 0], 1)}
            className="py-1 rounded bg-elevated hover:bg-surface border border-card-border text-foreground transition-colors cursor-pointer"
          >
            → Move X
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            onClick={() => onBatchTransform([0, 0, 0], 1.25)}
            className="flex-1 py-1 rounded bg-elevated hover:bg-surface border border-card-border text-foreground text-[10px] transition-colors cursor-pointer"
          >
            Scale +25%
          </button>
          <button
            onClick={() => onBatchTransform([0, 0, 0], 0.8)}
            className="flex-1 py-1 rounded bg-elevated hover:bg-surface border border-card-border text-foreground text-[10px] transition-colors cursor-pointer"
          >
            Scale -20%
          </button>
        </div>
      </div>

      {/* Shared Material Properties */}
      <div className="space-y-2.5 text-secondary">
        <div className="flex items-center space-x-1.5 text-foreground font-semibold text-[11px]">
          <FaPalette className="text-primary text-xs" />
          <span>Shared Material</span>
        </div>

        <CustomColorPicker
          label="Base Color"
          value={firstMat?.color || '#6366f1'}
          onChange={(hex) => onBatchMaterial({ color: hex })}
        />

        <CustomSlider
          label="Roughness"
          min={0}
          max={1}
          step={0.05}
          value={firstMat?.roughness ?? 0.3}
          onChange={(val) => onBatchMaterial({ roughness: val })}
        />

        <CustomSlider
          label="Metalness"
          min={0}
          max={1}
          step={0.05}
          value={firstMat?.metalness ?? 0.2}
          onChange={(val) => onBatchMaterial({ metalness: val })}
        />
      </div>
    </div>
  );
};
