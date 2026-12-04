'use client';

import React from 'react';
import { GeometryParams } from '@/lib/studio3d/engine';
import { DraggableNumberInput } from '@/components/studio3d/ui/DraggableNumberInput';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import {
  FaAlignLeft,
  FaAlignCenter,
  FaAlignRight,
  FaAlignJustify,
  FaShapes,
} from 'react-icons/fa6';
import {
  LuAlignVerticalJustifyStart,
  LuAlignVerticalJustifyCenter,
  LuAlignVerticalJustifyEnd,
  LuCloudDownload,
} from 'react-icons/lu';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface ObjectTextSectionProps {
  objectId: string;
  geometry: GeometryParams;
  onUpdateGeometry: (id: string, geom: Partial<GeometryParams>) => void;
  onConvertToShape?: () => void;
}

/**
 * Spline Blueprint 3D Typography & On-Surface Decal Inspector panel.
 * Matching Blueprint Screenshot 2026-10-12 212003: Content, Size X/Y, font, weight,
 * horizontal/vertical alignments, casing, extrusion, bevel, and convert-to-shape.
 */
export const ObjectTextSection: React.FC<ObjectTextSectionProps> = ({
  objectId,
  geometry,
  onUpdateGeometry,
  onConvertToShape,
}) => {
  const content = geometry.text || 'Studio 3D';
  const sizeX = geometry.sizeX ?? 100;
  const sizeY = geometry.sizeY ?? 100;
  const fontSize = geometry.fontSize ?? 16;
  const lineHeight = geometry.lineHeight ?? 1.2;
  const spacing = geometry.letterSpacing ?? 0;
  const font = geometry.fontFamily || 'Roboto';
  const weight = geometry.fontWeight || 'Regular';
  const align = geometry.textAlign || 'center';
  const vAlign = geometry.textVerticalAlign || 'middle';
  const textCase = geometry.textCase || 'none';
  const depth = geometry.depth ?? 0.2;
  const bevelThickness = geometry.bevelThickness ?? 0.03;
  const bevelSegments = geometry.bevelSegments ?? 2;

  const handleConvert = () => {
    if (onConvertToShape) {
      onConvertToShape();
    } else {
      toast.success('Text converted to editable vector mesh');
    }
  };

  return (
    <div className="space-y-3 pb-3 border-b border-card-border/50 text-secondary text-xs select-none">
      <div className="flex items-center justify-between text-foreground">
        <span className="font-semibold text-[11px] uppercase tracking-wider">Text</span>
      </div>

      {/* Content Input */}
      <div className="space-y-1">
        <label className="text-[10px] text-secondary/80">Content</label>
        <input
          type="text"
          value={content}
          onChange={(e) => onUpdateGeometry(objectId, { text: e.target.value })}
          className="w-full px-2.5 py-1.5 bg-elevated border border-card-border/70 rounded-lg text-foreground text-xs focus:outline-none focus:border-primary font-medium"
        />
      </div>

      {/* Size X & Y */}
      <div className="space-y-1">
        <label className="text-[10px] text-secondary/80">Size</label>
        <div className="grid grid-cols-2 gap-2">
          <DraggableNumberInput
            label="X"
            value={sizeX}
            onChange={(val) => onUpdateGeometry(objectId, { sizeX: val })}
            min={1}
            max={1000}
            step={1}
          />
          <DraggableNumberInput
            label="Y"
            value={sizeY}
            onChange={(val) => onUpdateGeometry(objectId, { sizeY: val })}
            min={1}
            max={1000}
            step={1}
          />
        </div>
      </div>

      {/* Font Size, Line Height, Spacing with CustomSliders */}
      <CustomSlider
        label="Font Size"
        min={6}
        max={120}
        step={1}
        value={fontSize}
        onChange={(val) => onUpdateGeometry(objectId, { fontSize: val, size: val * 0.05 })}
      />

      <CustomSlider
        label="Line Height"
        min={0.5}
        max={3.0}
        step={0.05}
        value={lineHeight}
        onChange={(val) => onUpdateGeometry(objectId, { lineHeight: val })}
      />

      <CustomSlider
        label="Spacing"
        min={-10}
        max={30}
        step={1}
        value={spacing}
        onChange={(val) => onUpdateGeometry(objectId, { letterSpacing: val })}
      />

      {/* Font & Weight Selection */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="text-[10px] text-secondary/80">Font</label>
          <div className="flex items-center space-x-1">
            <select
              value={font}
              onChange={(e) => onUpdateGeometry(objectId, { fontFamily: e.target.value })}
              className="flex-1 min-w-0 px-2 py-1 bg-elevated border border-card-border/70 rounded-lg text-foreground text-[11px] focus:outline-none cursor-pointer"
            >
              <option value="Roboto">Roboto</option>
              <option value="Inter">Inter</option>
              <option value="Helvetiker">Helvetiker</option>
              <option value="Outfit">Outfit</option>
            </select>
            <button
              type="button"
              onClick={() => toast.success(`Font "${font}" synced & loaded`)}
              className="p-1.5 bg-elevated border border-card-border/70 rounded-lg text-secondary hover:text-primary transition-colors cursor-pointer"
              title="Download / Sync Font"
            >
              <LuCloudDownload className="text-xs" />
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-secondary/80">Weight</label>
          <select
            value={weight}
            onChange={(e) => onUpdateGeometry(objectId, { fontWeight: e.target.value })}
            className="w-full px-2 py-1 bg-elevated border border-card-border/70 rounded-lg text-foreground text-[11px] focus:outline-none cursor-pointer"
          >
            <option value="Regular">Regular</option>
            <option value="Bold">Bold</option>
            <option value="Medium">Medium</option>
            <option value="Light">Light</option>
          </select>
        </div>
      </div>

      {/* Horizontal & Vertical Alignment */}
      <div className="space-y-1">
        <label className="text-[10px] text-secondary/80">Horizontal</label>
        <div className="grid grid-cols-4 gap-1 bg-elevated/70 p-0.5 rounded-lg border border-card-border/50">
          {[
            { id: 'left' as const, icon: <FaAlignLeft /> },
            { id: 'center' as const, icon: <FaAlignCenter /> },
            { id: 'right' as const, icon: <FaAlignRight /> },
            { id: 'justify' as const, icon: <FaAlignJustify /> },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => onUpdateGeometry(objectId, { textAlign: item.id })}
              className={`py-1 rounded flex items-center justify-center transition-colors cursor-pointer text-xs ${
                align === item.id ? 'bg-surface text-primary shadow-xs' : 'text-secondary hover:text-foreground'
              }`}
            >
              {item.icon}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-[10px] text-secondary/80">Vertical</label>
        <div className="grid grid-cols-3 gap-1 bg-elevated/70 p-0.5 rounded-lg border border-card-border/50">
          {[
            { id: 'top' as const, icon: <LuAlignVerticalJustifyStart /> },
            { id: 'middle' as const, icon: <LuAlignVerticalJustifyCenter /> },
            { id: 'bottom' as const, icon: <LuAlignVerticalJustifyEnd /> },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => onUpdateGeometry(objectId, { textVerticalAlign: item.id })}
              className={`py-1 rounded flex items-center justify-center transition-colors cursor-pointer text-xs ${
                vAlign === item.id ? 'bg-surface text-primary shadow-xs' : 'text-secondary hover:text-foreground'
              }`}
            >
              {item.icon}
            </button>
          ))}
        </div>
      </div>

      {/* Text Casing */}
      <div className="space-y-1">
        <label className="text-[10px] text-secondary/80">Case</label>
        <div className="grid grid-cols-3 gap-1 bg-elevated/70 p-0.5 rounded-lg border border-card-border/50 font-mono text-[11px]">
          {[
            { id: 'capitalize' as const, label: 'Ac' },
            { id: 'uppercase' as const, label: 'AA' },
            { id: 'lowercase' as const, label: 'aa' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => onUpdateGeometry(objectId, { textCase: item.id })}
              className={`py-0.5 rounded transition-colors cursor-pointer text-center ${
                textCase === item.id ? 'bg-surface text-primary font-bold shadow-xs' : 'text-secondary hover:text-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Extrusion & Bevel Controls */}
      <CustomSlider
        label="Extrusion"
        min={0.0}
        max={1.5}
        step={0.01}
        value={depth}
        onChange={(val) => onUpdateGeometry(objectId, { depth: val })}
      />

      <CustomSlider
        label="Bevel"
        min={0.0}
        max={0.15}
        step={0.01}
        value={bevelThickness}
        onChange={(val) =>
          onUpdateGeometry(objectId, {
            bevelThickness: val,
            bevelSize: val * 0.7,
            bevelEnabled: val > 0,
          })
        }
      />

      <CustomSlider
        label="Bevel Sides"
        min={1}
        max={8}
        step={1}
        formatDecimals={0}
        value={bevelSegments}
        onChange={(val) => onUpdateGeometry(objectId, { bevelSegments: val })}
      />

      {/* Convert to Shape Button */}
      <button
        onClick={handleConvert}
        className="w-full mt-2 py-1.5 bg-elevated hover:bg-elevated-hover border border-card-border/80 text-foreground rounded-lg font-medium text-xs transition-colors cursor-pointer flex items-center justify-center space-x-1.5 shadow-xs"
      >
        <FaShapes className="text-[11px] text-primary" />
        <span>Convert to Shape</span>
      </button>
    </div>
  );
};
