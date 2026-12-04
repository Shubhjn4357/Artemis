'use client';

import React from 'react';
import { GeometryParams, GeometryType } from '@/lib/studio3d/engine';
import { FaShapes } from 'react-icons/fa6';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';

interface ObjectGeometrySectionProps {
  objectId: string;
  type: GeometryType;
  geometry: GeometryParams;
  onUpdateGeometry: (id: string, geom: Partial<GeometryParams>) => void;
  onEnterMeshEdit?: () => void;
}

/**
 * Parametric geometry inspector providing live dimension, radius, and segment controls.
 */
export const ObjectGeometrySection: React.FC<ObjectGeometrySectionProps> = ({
  objectId,
  type,
  geometry,
  onUpdateGeometry,
  onEnterMeshEdit,
}) => {
  return (
    <div className="space-y-3 text-xs">

      {/* Box / Cube Controls */}
      {type === 'box' && (
        <div className="space-y-2">
          <CustomSlider
            label="Width"
            min={0.2}
            max={8}
            step={0.1}
            value={geometry.width ?? 1}
            onChange={(val) => onUpdateGeometry(objectId, { width: val })}
          />
          <CustomSlider
            label="Height"
            min={0.2}
            max={8}
            step={0.1}
            value={geometry.height ?? 1}
            onChange={(val) => onUpdateGeometry(objectId, { height: val })}
          />
          <CustomSlider
            label="Depth"
            min={0.2}
            max={8}
            step={0.1}
            value={geometry.depth ?? 1}
            onChange={(val) => onUpdateGeometry(objectId, { depth: val })}
          />
        </div>
      )}

      {/* Sphere Controls */}
      {type === 'sphere' && (
        <div className="space-y-2">
          <CustomSlider
            label="Radius"
            min={0.1}
            max={5}
            step={0.05}
            value={geometry.radius ?? 0.75}
            onChange={(val) => onUpdateGeometry(objectId, { radius: val })}
          />
          <CustomSlider
            label="Segments"
            min={8}
            max={64}
            step={4}
            formatDecimals={0}
            value={geometry.radialSegments ?? 32}
            onChange={(val) => onUpdateGeometry(objectId, { radialSegments: val })}
          />
        </div>
      )}

      {/* Cylinder Controls */}
      {type === 'cylinder' && (
        <div className="space-y-2">
          <CustomSlider
            label="Radius"
            min={0.1}
            max={4}
            step={0.05}
            value={geometry.radius ?? 0.5}
            onChange={(val) => onUpdateGeometry(objectId, { radius: val })}
          />
          <CustomSlider
            label="Height"
            min={0.2}
            max={6}
            step={0.1}
            value={geometry.height ?? 1.5}
            onChange={(val) => onUpdateGeometry(objectId, { height: val })}
          />
        </div>
      )}

      {/* Torus / Donut Controls */}
      {type === 'torus' && (
        <div className="space-y-2">
          <CustomSlider
            label="Outer Radius"
            min={0.2}
            max={5}
            step={0.05}
            value={geometry.radius ?? 0.8}
            onChange={(val) => onUpdateGeometry(objectId, { radius: val })}
          />
          <CustomSlider
            label="Tube Radius"
            min={0.05}
            max={1.5}
            step={0.02}
            value={geometry.tubeRadius ?? 0.25}
            onChange={(val) => onUpdateGeometry(objectId, { tubeRadius: val })}
          />
        </div>
      )}

      {/* Cone / Pyramid Controls */}
      {type === 'cone' && (
        <div className="space-y-2">
          <CustomSlider
            label="Base Radius"
            min={0.1}
            max={4}
            step={0.05}
            value={geometry.radius ?? 0.7}
            onChange={(val) => onUpdateGeometry(objectId, { radius: val })}
          />
          <CustomSlider
            label="Height"
            min={0.2}
            max={6}
            step={0.1}
            value={geometry.height ?? 1.4}
            onChange={(val) => onUpdateGeometry(objectId, { height: val })}
          />
        </div>
      )}

      {/* Floor Plane Controls */}
      {type === 'plane' && (
        <div className="space-y-2">
          <CustomSlider
            label="Width"
            min={0.5}
            max={15}
            step={0.5}
            value={geometry.width ?? 2}
            onChange={(val) => onUpdateGeometry(objectId, { width: val })}
          />
          <CustomSlider
            label="Length"
            min={0.5}
            max={15}
            step={0.5}
            value={geometry.height ?? 2}
            onChange={(val) => onUpdateGeometry(objectId, { height: val })}
          />
        </div>
      )}

      {/* Helix Controls */}
      {type === 'helix' && (
        <div className="space-y-2">
          <CustomSlider
            label="Radius"
            min={0.1}
            max={3}
            step={0.05}
            value={geometry.radius ?? 0.6}
            onChange={(val) => onUpdateGeometry(objectId, { radius: val })}
          />
          <CustomSlider
            label="Height"
            min={0.2}
            max={5}
            step={0.1}
            value={geometry.height ?? 1.6}
            onChange={(val) => onUpdateGeometry(objectId, { height: val })}
          />
          <CustomSlider
            label="Turns"
            min={1}
            max={10}
            step={1}
            formatDecimals={0}
            value={geometry.turns ?? 3}
            onChange={(val) => onUpdateGeometry(objectId, { turns: val })}
          />
          <CustomSlider
            label="Tube Radius"
            min={0.02}
            max={0.5}
            step={0.01}
            value={geometry.tubeRadius ?? 0.08}
            onChange={(val) => onUpdateGeometry(objectId, { tubeRadius: val })}
          />
        </div>
      )}

      {/* Pyramid Controls */}
      {type === 'pyramid' && (
        <div className="space-y-2">
          <CustomSlider
            label="Base Radius"
            min={0.1}
            max={4}
            step={0.05}
            value={geometry.radius ?? 0.8}
            onChange={(val) => onUpdateGeometry(objectId, { radius: val })}
          />
          <CustomSlider
            label="Height"
            min={0.2}
            max={6}
            step={0.1}
            value={geometry.height ?? 1.4}
            onChange={(val) => onUpdateGeometry(objectId, { height: val })}
          />
        </div>
      )}

      {/* Icosahedron & Dodecahedron Controls */}
      {(type === 'icosahedron' || type === 'dodecahedron') && (
        <div className="space-y-2">
          <CustomSlider
            label="Radius"
            min={0.1}
            max={4}
            step={0.05}
            value={geometry.radius ?? 0.8}
            onChange={(val) => onUpdateGeometry(objectId, { radius: val })}
          />
          <CustomSlider
            label="Detail"
            min={0}
            max={4}
            step={1}
            formatDecimals={0}
            value={geometry.detail ?? 0}
            onChange={(val) => onUpdateGeometry(objectId, { detail: val })}
          />
        </div>
      )}

      {/* Torus Knot Controls */}
      {type === 'torus-knot' && (
        <div className="space-y-2">
          <CustomSlider
            label="Radius"
            min={0.2}
            max={4}
            step={0.05}
            value={geometry.radius ?? 0.7}
            onChange={(val) => onUpdateGeometry(objectId, { radius: val })}
          />
          <CustomSlider
            label="Tube Radius"
            min={0.05}
            max={1}
            step={0.02}
            value={geometry.tubeRadius ?? 0.2}
            onChange={(val) => onUpdateGeometry(objectId, { tubeRadius: val })}
          />
        </div>
      )}

      {/* Smooth & Edit Mode Button */}
      {onEnterMeshEdit && type !== 'plane' && (
        <button
          onClick={onEnterMeshEdit}
          className="w-full mt-2 py-1.5 bg-elevated hover:bg-elevated-hover border border-card-border/80 text-foreground rounded-lg font-medium text-xs transition-colors cursor-pointer flex items-center justify-center space-x-1.5 shadow-xs"
        >
          <FaShapes className="text-[11px] text-primary" />
          <span>Smooth & Edit</span>
        </button>
      )}
    </div>
  );
};
