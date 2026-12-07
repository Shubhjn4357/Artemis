'use client';

import React from 'react';
import { GeometryParams, VectorExtrudeConfig, VectorMeshBuilder } from '@/lib/studio3d/engine';
import { FaPenNib, FaShapes, FaCopy } from 'react-icons/fa6';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface ObjectVectorExtrudeSectionProps {
  objectId: string;
  geometry: GeometryParams;
  onUpdateGeometry: (id: string, geom: Partial<GeometryParams>) => void;
  onOpenVectorWorkspace?: () => void;
}

const PRESET_SHAPES: Array<{ value: VectorExtrudeConfig['shapeType']; label: string }> = [
  { value: 'star', label: 'Star' },
  { value: 'heart', label: 'Heart' },
  { value: 'gear', label: 'Gear' },
  { value: 'polygon', label: 'Hexagon' },
  { value: 'lightning', label: 'Lightning' },
  { value: 'custom-path', label: 'Custom Bézier Path' },
];

/**
 * Inspector controls for non-destructive 3D vector extrusion and bevel modifiers.
 */
export const ObjectVectorExtrudeSection: React.FC<ObjectVectorExtrudeSectionProps> = ({
  objectId,
  geometry,
  onUpdateGeometry,
  onOpenVectorWorkspace,
}) => {
  const cfg = geometry.vectorConfig || {
    shapeType: 'star',
    depth: 0.35,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 12,
  };

  const updateConfig = (partial: Partial<VectorExtrudeConfig>) => {
    onUpdateGeometry(objectId, {
      vectorConfig: { ...cfg, ...partial },
    });
  };

  const handleCopySvg = () => {
    const svgPath = cfg.nodes
      ? VectorMeshBuilder.nodesToSvgPath(cfg.nodes, cfg.closed ?? true)
      : cfg.svgPath || '<svg><path d="M 0 0" /></svg>';
    navigator.clipboard.writeText(svgPath);
    toast.success('Copied SVG Path to clipboard');
  };

  return (
    <div className="space-y-2.5 pb-3 border-b border-card-border/50 text-secondary">
      <div className="flex items-center justify-between text-foreground">
        <div className="flex items-center space-x-1.5 font-semibold text-[11px]">
          <FaPenNib className="text-amber-400 text-xs" />
          <span>3D Vector Extrusion</span>
        </div>
        <span className="text-[10px] font-mono text-secondary">Modifier</span>
      </div>

      {/* Preset Shape Selector */}
      <div className="space-y-1">
        <label className="text-[10px] text-secondary">Vector Shape</label>
        <select
          value={cfg.shapeType || 'star'}
          onChange={(e) => updateConfig({ shapeType: e.target.value as any })}
          className="w-full bg-elevated border border-card-border/60 rounded px-2 py-1 text-xs text-foreground focus:outline-none cursor-pointer"
        >
          {PRESET_SHAPES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {/* Extrude Depth */}
      <CustomSlider
        label="Extrude Depth"
        min={0.05}
        max={2.0}
        step={0.05}
        value={cfg.depth ?? 0.35}
        onChange={(val) => updateConfig({ depth: val })}
      />

      {/* Bevel Toggle */}
      <div className="flex items-center justify-between">
        <span>Beveled Edges</span>
        <button
          onClick={() => updateConfig({ bevelEnabled: !cfg.bevelEnabled })}
          className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
            cfg.bevelEnabled ? 'bg-primary text-white' : 'bg-elevated text-secondary'
          }`}
        >
          {cfg.bevelEnabled ? 'Active' : 'Off'}
        </button>
      </div>

      {/* Bevel Settings */}
      {cfg.bevelEnabled && (
        <div className="space-y-2 p-2 bg-elevated/40 rounded-lg border border-card-border/40">
          <CustomSlider
            label="Thickness"
            min={0.01}
            max={0.2}
            step={0.01}
            value={cfg.bevelThickness ?? 0.05}
            onChange={(val) => updateConfig({ bevelThickness: val })}
          />
          <CustomSlider
            label="Size"
            min={0.01}
            max={0.2}
            step={0.01}
            value={cfg.bevelSize ?? 0.04}
            onChange={(val) => updateConfig({ bevelSize: val })}
          />
          <CustomSlider
            label="Bevel Segments"
            min={1}
            max={8}
            step={1}
            formatDecimals={0}
            value={cfg.bevelSegments ?? 3}
            onChange={(val) => updateConfig({ bevelSegments: val })}
          />
        </div>
      )}

      {/* Curve Smoothing */}
      <CustomSlider
        label="Curve Quality"
        min={6}
        max={32}
        step={2}
        formatDecimals={0}
        value={cfg.curveSegments ?? 12}
        onChange={(val) => updateConfig({ curveSegments: val })}
      />

      {/* Action Buttons */}
      <div className="pt-1 flex items-center space-x-2">
        {onOpenVectorWorkspace && (
          <button
            onClick={onOpenVectorWorkspace}
            className="flex-1 py-1 px-2 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30 rounded text-xs font-medium flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
          >
            <FaShapes className="text-[11px]" />
            <span>Edit in 2D Canvas</span>
          </button>
        )}
        <button
          onClick={handleCopySvg}
          className="p-1 px-2 bg-elevated hover:bg-elevated-hover text-secondary hover:text-foreground border border-card-border/60 rounded text-xs font-medium flex items-center justify-center space-x-1 transition-colors cursor-pointer"
        >
          <FaCopy className="text-[10px]" />
          <span>SVG</span>
        </button>
      </div>
    </div>
  );
};
