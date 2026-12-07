'use client';

import React, { useState } from 'react';
import { Vec3 } from '@/lib/studio3d/engine';
import { toast } from '@/lib/studio3d/hooks/useToast';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { CreationProps } from './ToolbarCreationPopovers';

/**
 * Popover for creating customizable 3D extruded typography or flat surface decal text
 * matching Blueprint Screenshot 2026-10-12 212003.png.
 */
export const TextMenu: React.FC<CreationProps> = ({ onAddObject, onClose }) => {
  const [text, setText] = useState('Studio 3D');
  const [mode, setMode] = useState<'3d' | 'flat'>('3d');
  const [surface, setSurface] = useState<'top' | 'front' | 'right'>('top');
  const [depth, setDepth] = useState(0.25);
  const [size, setSize] = useState(0.8);

  const handleCreate = (e: React.SubmitEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const isFlat = mode === 'flat';
    const rot: Vec3 =
      surface === 'top'
        ? [-Math.PI / 2, 0, 0]
        : surface === 'right'
        ? [0, Math.PI / 2, 0]
        : [0, 0, 0];
    const pos: Vec3 = surface === 'top' ? [0, 0.02, 0] : [0, 1, 0];

    onAddObject(
      'text-3d',
      `${isFlat ? 'Flat Text' : '3D Text'}: "${text}"`,
      pos,
      {
        text,
        size,
        fontSize: Math.round(size * 20),
        sizeX: 100,
        sizeY: 100,
        depth: isFlat ? 0.001 : depth,
        bevelEnabled: !isFlat,
        bevelThickness: isFlat ? 0 : 0.03,
        bevelSize: isFlat ? 0 : 0.02,
        bevelSegments: isFlat ? 1 : 2,
        fontFamily: 'Roboto',
        fontWeight: 'Regular',
        textAlign: 'center',
        textVerticalAlign: 'middle',
      }
    );
    toast.success(`Created ${isFlat ? 'Flat Surface Decal Text' : '3D Text'}: "${text}"`);
    onClose();
  };

  return (
    <form
      onSubmit={handleCreate}
      className="w-64 bg-[#191a21]/95 border border-[#2b2c37] rounded-2xl shadow-2xl p-3 backdrop-blur-xl text-xs flex flex-col gap-2.5 select-none"
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase font-bold text-secondary tracking-wider">
          Typography Tool
        </span>
        <div className="flex bg-surface p-0.5 rounded-lg border border-card-border/60 text-[10px]">
          <button
            type="button"
            onClick={() => setMode('3d')}
            className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
              mode === '3d'
                ? 'bg-primary text-white font-semibold'
                : 'text-secondary hover:text-foreground'
            }`}
          >
            3D Solid
          </button>
          <button
            type="button"
            onClick={() => setMode('flat')}
            className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
              mode === 'flat'
                ? 'bg-primary text-white font-semibold'
                : 'text-secondary hover:text-foreground'
            }`}
          >
            Flat Surface
          </button>
        </div>
      </div>

      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Enter text..."
        className="w-full px-2.5 py-1.5 bg-surface border border-card-border/70 rounded-lg text-foreground text-xs focus:outline-none focus:border-primary font-medium"
        autoFocus
      />

      {mode === 'flat' ? (
        <div className="space-y-1">
          <label className="text-[10px] text-secondary font-medium">Surface Plane</label>
          <div className="grid grid-cols-3 gap-1">
            {(['top', 'front', 'right'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSurface(s)}
                className={`py-1 text-[10px] capitalize rounded border transition-colors cursor-pointer ${
                  surface === s
                    ? 'bg-primary/20 border-primary text-primary font-bold'
                    : 'bg-surface border-card-border/60 text-secondary'
                }`}
              >
                {s === 'top' ? 'Floor/Top' : s}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <CustomSlider
          label="Depth"
          min={0.05}
          max={0.8}
          step={0.05}
          value={depth}
          onChange={setDepth}
        />
      )}

      <CustomSlider
        label="Size"
        min={0.3}
        max={2.0}
        step={0.1}
        value={size}
        onChange={setSize}
      />

      <button
        type="submit"
        className="w-full mt-1 py-1.5 bg-primary hover:bg-primary-hover text-white rounded-lg font-medium text-xs shadow-md transition-colors cursor-pointer"
      >
        {mode === 'flat' ? 'Insert Flat Surface Text' : 'Insert 3D Extruded Text'}
      </button>
    </form>
  );
};
