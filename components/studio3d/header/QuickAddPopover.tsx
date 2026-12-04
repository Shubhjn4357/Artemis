'use client';

import React from 'react';
import { GeometryType, LightType } from '@/lib/studio3d/engine';
import { toast } from '@/lib/studio3d/hooks/useToast';
import {
  IconCube,
  IconSphere,
  IconCylinder,
  IconTorus,
  IconCone,
  IconRectangle,
  IconEllipse,
  IconTriangle,
  IconPolygon,
  IconStar,
} from './ToolbarPrimitiveIcons';
import { FaSun, FaLightbulb, FaCamera, FaFont, FaPenNib } from 'react-icons/fa6';

export interface QuickAddProps {
  onAddObject: (type: GeometryType, name?: string, pos?: any, geom?: any, mat?: any) => void;
  onAddLight: (type: LightType) => void;
  onOpenVectorWorkspace?: () => void;
  onClose: () => void;
}

/**
 * Quick Add Popover for the '+' top toolbar button.
 * Provides instant categorized creation for Primitives, 2D Shapes, Lights, Cameras, and Typography.
 */
export const QuickAddPopover: React.FC<QuickAddProps> = ({
  onAddObject,
  onAddLight,
  onOpenVectorWorkspace,
  onClose,
}) => {
  const primitives = [
    { type: 'box' as GeometryType, label: 'Cube', icon: <IconCube /> },
    { type: 'sphere' as GeometryType, label: 'Sphere', icon: <IconSphere /> },
    { type: 'cylinder' as GeometryType, label: 'Cylinder', icon: <IconCylinder /> },
    { type: 'torus' as GeometryType, label: 'Torus', icon: <IconTorus /> },
    { type: 'cone' as GeometryType, label: 'Cone', icon: <IconCone /> },
  ];

  const shapes2D = [
    { type: 'plane' as GeometryType, label: 'Rectangle', icon: <IconRectangle /> },
    { type: 'vector-shape' as GeometryType, label: 'Ellipse', icon: <IconEllipse />, shape: 'ellipse' },
    { type: 'vector-shape' as GeometryType, label: 'Triangle', icon: <IconTriangle />, shape: 'triangle' },
    { type: 'vector-shape' as GeometryType, label: 'Polygon', icon: <IconPolygon />, shape: 'polygon' },
    { type: 'vector-shape' as GeometryType, label: 'Star', icon: <IconStar />, shape: 'star' },
  ];

  const lights = [
    { type: 'directional' as LightType, label: 'Sunlight', icon: <FaSun className="text-yellow-400 text-xs" /> },
    { type: 'point' as LightType, label: 'Point Glow', icon: <FaLightbulb className="text-amber-400 text-xs" /> },
    { type: 'spot' as LightType, label: 'Spotlight', icon: <FaLightbulb className="text-sky-400 text-xs" /> },
    { type: 'ambient' as LightType, label: 'Soft Ambient', icon: <FaLightbulb className="text-purple-400 text-xs" /> },
  ];

  const handleAdd2D = (item: (typeof shapes2D)[0]) => {
    if (item.type === 'plane') {
      onAddObject('plane', 'Rectangle', undefined, { width: 2, height: 2 });
    } else {
      onAddObject('vector-shape', item.label, undefined, {
        vectorConfig: {
          shapeType: item.shape as any,
          depth: 0.15,
          bevelEnabled: true,
          bevelThickness: 0.03,
          bevelSize: 0.02,
          bevelSegments: 2,
          curveSegments: item.shape === 'ellipse' ? 24 : 12,
        },
      });
    }
    toast.success(`Created ${item.label}`);
    onClose();
  };

  return (
    <div className="w-56 max-h-[85vh] overflow-y-auto bg-[#191a21]/95 border border-[#2b2c37] rounded-2xl shadow-2xl p-1.5 backdrop-blur-xl text-xs select-none space-y-2">
      {/* 3D Primitives */}
      <div>
        <div className="px-2.5 py-1 text-[9px] uppercase font-bold text-secondary tracking-wider">
          3D Primitives
        </div>
        <div className="space-y-0.5">
          {primitives.map((p) => (
            <button
              key={p.label}
              onClick={() => {
                onAddObject(p.type, p.label);
                toast.success(`Created ${p.label}`);
                onClose();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-foreground hover:bg-surface flex items-center space-x-2.5 transition-colors cursor-pointer"
            >
              <span className="text-secondary">{p.icon}</span>
              <span className="font-medium">{p.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="h-px bg-card-border/50 mx-1" />

      {/* 2D Shapes */}
      <div>
        <div className="px-2.5 py-1 text-[9px] uppercase font-bold text-secondary tracking-wider">
          2D Shapes
        </div>
        <div className="space-y-0.5">
          {shapes2D.map((s) => (
            <button
              key={s.label}
              onClick={() => handleAdd2D(s)}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-foreground hover:bg-surface flex items-center space-x-2.5 transition-colors cursor-pointer"
            >
              <span className="text-secondary">{s.icon}</span>
              <span className="font-medium">{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="h-px bg-card-border/50 mx-1" />

      {/* Scene Lighting */}
      <div>
        <div className="px-2.5 py-1 text-[9px] uppercase font-bold text-secondary tracking-wider">
          Scene Lighting
        </div>
        <div className="space-y-0.5">
          {lights.map((l) => (
            <button
              key={l.label}
              onClick={() => {
                onAddLight(l.type);
                toast.success(`Added ${l.label}`);
                onClose();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-foreground hover:bg-surface flex items-center space-x-2.5 transition-colors cursor-pointer"
            >
              <span>{l.icon}</span>
              <span className="font-medium">{l.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="h-px bg-card-border/50 mx-1" />

      {/* Typography & Vector */}
      <div>
        <div className="px-2.5 py-1 text-[9px] uppercase font-bold text-secondary tracking-wider">
          Text & Vector
        </div>
        <div className="space-y-0.5">
          <button
            onClick={() => {
              onAddObject('text-3d', 'Typography 3D', undefined, { text: 'Studio 3D', depth: 0.2 });
              toast.success('Created 3D Text');
              onClose();
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left text-foreground hover:bg-surface flex items-center space-x-2.5 transition-colors cursor-pointer"
          >
            <FaFont className="text-secondary text-xs" />
            <span className="font-medium">3D Typography</span>
          </button>
          {onOpenVectorWorkspace && (
            <button
              onClick={() => {
                onOpenVectorWorkspace();
                onClose();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-primary hover:bg-surface flex items-center space-x-2.5 transition-colors cursor-pointer font-medium"
            >
              <FaPenNib className="text-xs" />
              <span>Vector Pen Studio</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
