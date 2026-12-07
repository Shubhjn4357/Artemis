'use client';

import React, { useState } from 'react';
import { GeometryType, LightType, Vec3 } from '@/lib/studio3d/engine';
import { FaCheck, FaHeart, FaStar, FaGear, FaBolt, FaCamera, FaSun, FaLightbulb, FaPenNib } from 'react-icons/fa6';
import { toast } from '@/lib/studio3d/hooks/useToast';
import {
  IconCube,
  IconSphere,
  IconCylinder,
  IconTorus,
  IconHelix,
  IconCone,
  IconPyramid,
  IconIcosahedron,
  IconDodecahedron,
  IconTorusKnot,
  IconRectangle,
  IconEllipse,
  IconTriangle,
  IconPolygon,
  IconStar,
} from './ToolbarPrimitiveIcons';

export { TextMenu } from './ToolbarTextPopover';

export interface CreationProps {
  onAddObject: (
    type: GeometryType,
    name?: string,
    pos?: Vec3,
    geom?: any,
    mat?: any
  ) => void;
  onAddLight: (type: LightType) => void;
  onOpenVectorWorkspace?: () => void;
  onClose: () => void;
}

/**
 * 3D Primitives popover matching Blueprint Screenshot 2026-10-12 211926.
 */
export const GeometryMenu: React.FC<CreationProps> = ({ onAddObject, onClose }) => {
  const [selectedType, setSelectedType] = useState<GeometryType>('box');

  const items = [
    { type: 'box' as GeometryType, label: 'Cube', icon: <IconCube /> },
    { type: 'sphere' as GeometryType, label: 'Sphere', icon: <IconSphere /> },
    { type: 'cylinder' as GeometryType, label: 'Cylinder', icon: <IconCylinder /> },
    { type: 'torus' as GeometryType, label: 'Torus', icon: <IconTorus /> },
    { type: 'helix' as GeometryType, label: 'Helix', icon: <IconHelix /> },
    { type: 'cone' as GeometryType, label: 'Cone', icon: <IconCone /> },
    { type: 'pyramid' as GeometryType, label: 'Pyramid', icon: <IconPyramid /> },
    { type: 'icosahedron' as GeometryType, label: 'Icosahedron', icon: <IconIcosahedron /> },
    { type: 'dodecahedron' as GeometryType, label: 'Dodecahedron', icon: <IconDodecahedron /> },
    { type: 'torus-knot' as GeometryType, label: 'Torus Knot', icon: <IconTorusKnot /> },
  ];

  return (
    <div className="w-52 bg-[#191a21]/95 border border-[#2b2c37] rounded-2xl shadow-2xl p-1.5 backdrop-blur-xl text-xs select-none">
      {items.map((it) => {
        const isActive = selectedType === it.type;
        return (
          <button
            key={it.label}
            onClick={() => {
              setSelectedType(it.type);
              onAddObject(it.type, it.label);
              toast.success(`Created ${it.label}`);
              onClose();
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left text-foreground hover:bg-surface flex items-center space-x-2.5 transition-colors cursor-pointer group"
          >
            <span className="w-4 flex items-center justify-center text-primary text-[10px]">
              {isActive && <FaCheck />}
            </span>
            <span className="text-secondary group-hover:text-foreground transition-colors">{it.icon}</span>
            <span className="font-medium text-[13px]">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
};

/**
 * 2D Shapes popover matching Blueprint Screenshot 2026-10-12 211916.
 */
export const Shape2DMenu: React.FC<CreationProps> = ({ onAddObject, onClose }) => {
  const [selectedShape, setSelectedShape] = useState<string>('Rectangle');

  const items = [
    { label: 'Rectangle', shortcut: 'R', icon: <IconRectangle />, type: 'plane' as const },
    { label: 'Ellipse', shortcut: 'O', icon: <IconEllipse />, type: 'ellipse' as const },
    { label: 'Triangle', shortcut: 'K', icon: <IconTriangle />, type: 'triangle' as const },
    { label: 'Polygon', shortcut: 'P', icon: <IconPolygon />, type: 'polygon' as const },
    { label: 'Star', shortcut: '', icon: <IconStar />, type: 'star' as const },
  ];

  const handleCreate = (item: (typeof items)[0]) => {
    setSelectedShape(item.label);
    if (item.type === 'plane') {
      onAddObject('plane', 'Rectangle', undefined, { width: 2, height: 2 });
    } else {
      onAddObject('vector-shape', item.label, undefined, {
        vectorConfig: {
          shapeType: item.type as any,
          depth: 0.12,
          bevelEnabled: true,
          bevelThickness: 0.025,
          bevelSize: 0.02,
          bevelSegments: 2,
          curveSegments: item.type === 'ellipse' ? 24 : 12,
        },
      });
    }
    toast.success(`Created 2D Shape: ${item.label}`);
    onClose();
  };

  return (
    <div className="w-48 bg-[#191a21]/95 border border-[#2b2c37] rounded-2xl shadow-2xl p-1.5 backdrop-blur-xl text-xs select-none">
      {items.map((it) => {
        const isActive = selectedShape === it.label;
        return (
          <button
            key={it.label}
            onClick={() => handleCreate(it)}
            className="w-full px-2.5 py-1.5 rounded-lg text-left text-foreground hover:bg-surface flex items-center justify-between transition-colors cursor-pointer group"
          >
            <div className="flex items-center space-x-2.5">
              <span className="w-4 flex items-center justify-center text-primary text-[10px]">
                {isActive && <FaCheck />}
              </span>
              <span className="text-secondary group-hover:text-foreground transition-colors">{it.icon}</span>
              <span className="font-medium text-[13px]">{it.label}</span>
            </div>
            {it.shortcut && <span className="text-[11px] text-secondary font-mono mr-1">{it.shortcut}</span>}
          </button>
        );
      })}
    </div>
  );
};

/**
 * Vector Extrusion & Pen Studio Popover.
 */
export const PenMenu: React.FC<CreationProps> = ({ onAddObject, onOpenVectorWorkspace, onClose }) => {
  const shapes = [
    { type: 'star', label: 'Star Vector', icon: <FaStar className="text-amber-400" /> },
    { type: 'heart', label: 'Heart Vector', icon: <FaHeart className="text-rose-400" /> },
    { type: 'gear', label: 'Mechanical Gear', icon: <FaGear className="text-sky-400" /> },
    { type: 'polygon', label: 'Hexagon Vector', icon: <IconPolygon className="text-emerald-400" /> },
    { type: 'lightning', label: 'Lightning Bolt', icon: <FaBolt className="text-yellow-400" /> },
  ];

  return (
    <div className="w-56 bg-[#191a21]/95 border border-[#2b2c37] rounded-2xl shadow-2xl p-1.5 backdrop-blur-xl text-xs select-none">
      <div className="px-3 py-1 text-[9px] uppercase font-bold text-secondary tracking-wider flex items-center justify-between">
        <span>Vector Extrusion</span>
        <FaPenNib className="text-secondary text-[10px]" />
      </div>
      {onOpenVectorWorkspace && (
        <button
          onClick={() => {
            onOpenVectorWorkspace();
            onClose();
          }}
          className="w-full px-3 py-2 rounded-lg text-left text-primary hover:bg-primary/20 flex items-center space-x-2.5 transition-colors cursor-pointer font-medium mb-1 border-b border-[#2b2c37]/60"
        >
          <FaPenNib className="text-xs" />
          <span>Open 2D Vector Studio</span>
        </button>
      )}
      {shapes.map((s) => (
        <button
          key={s.type}
          onClick={() => {
            onAddObject('vector-shape', s.label, undefined, {
              vectorConfig: {
                shapeType: s.type as any,
                depth: 0.35,
                bevelEnabled: true,
                bevelThickness: 0.05,
                bevelSize: 0.03,
                bevelSegments: 3,
                curveSegments: 12,
              },
            });
            toast.success(`Created ${s.label}`);
            onClose();
          }}
          className="w-full px-2.5 py-1.5 rounded-lg text-left text-foreground hover:bg-surface flex items-center space-x-2.5 transition-colors cursor-pointer"
        >
          <span className="text-xs">{s.icon}</span>
          <span>{s.label}</span>
        </button>
      ))}
    </div>
  );
};

/**
 * Lighting & Camera perspectives popover.
 */
export const CameraLightMenu: React.FC<CreationProps> = ({ onAddLight, onClose }) => {
  const lights = [
    { type: 'directional' as LightType, label: 'Sunlight Directional', icon: <FaSun className="text-yellow-400" /> },
    { type: 'point' as LightType, label: 'Point Glow Light', icon: <FaLightbulb className="text-amber-400" /> },
    { type: 'spot' as LightType, label: 'Spotlight Focus', icon: <FaCamera className="text-sky-400" /> },
    { type: 'ambient' as LightType, label: 'Ambient Soft Light', icon: <FaLightbulb className="text-purple-400" /> },
  ];

  return (
    <div className="w-52 bg-[#191a21]/95 border border-[#2b2c37] rounded-2xl shadow-2xl p-1.5 backdrop-blur-xl text-xs select-none">
      <div className="px-3 py-1 text-[9px] uppercase font-bold text-secondary tracking-wider">
        Add Scene Light
      </div>
      {lights.map((l) => (
        <button
          key={l.type}
          onClick={() => {
            onAddLight(l.type);
            toast.success(`Added ${l.label}`);
            onClose();
          }}
          className="w-full px-2.5 py-1.5 rounded-lg text-left text-foreground hover:bg-surface flex items-center space-x-2.5 transition-colors cursor-pointer"
        >
          <span className="text-xs">{l.icon}</span>
          <span>{l.label}</span>
        </button>
      ))}
    </div>
  );
};
