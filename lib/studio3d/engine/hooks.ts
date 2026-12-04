'use client';

import { useEffect, useRef, useState } from 'react';
import { StudioEngine } from './engine';
import {
  AnimationTrackConfig,
  SceneObjectConfig,
  StudioSceneConfig,
  VectorExtrudeConfig,
} from './types';

/**
 * React hook to initialize and manage a Studio 3D Engine lifecycle inside a container ref.
 */
export function useStudioEngine(
  containerRef: React.RefObject<HTMLDivElement | null>,
  config?: Partial<StudioSceneConfig>
) {
  const [engine, setEngine] = useState<StudioEngine | null>(null);
  const engineRef = useRef<StudioEngine | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const instance = new StudioEngine(containerRef.current, config);
    engineRef.current = instance;
    setEngine(instance);

    return () => {
      instance.destroy();
      engineRef.current = null;
      setEngine(null);
    };
  }, [containerRef]);

  return engine;
}

/**
 * React hook to declaratively bind a 3D mesh object to an engine instance.
 */
export function useStudioObject(
  engine: StudioEngine | null,
  config: SceneObjectConfig
) {
  useEffect(() => {
    if (!engine) return;
    engine.addMesh(config);

    return () => {
      engine.removeMesh(config.id);
    };
  }, [engine, config.id]);

  useEffect(() => {
    if (!engine) return;
    engine.updateTransform(config.id, config.position, config.rotation, config.scale);
  }, [engine, config.id, config.position, config.rotation, config.scale]);

  useEffect(() => {
    if (!engine) return;
    engine.updateMaterial(config.id, config.material);
  }, [engine, config.id, config.material]);

  useEffect(() => {
    if (!engine) return;
    engine.updateGeometry(config.id, config.geometry);
  }, [engine, config.id, config.geometry]);
}

/**
 * React hook to declaratively bind animation tracks to an engine object.
 */
export function useStudioAnimation(
  engine: StudioEngine | null,
  objectId: string,
  tracks: AnimationTrackConfig[]
) {
  useEffect(() => {
    if (!engine) return;
    engine.updateAnimations(objectId, tracks);
  }, [engine, objectId, tracks]);
}

/**
 * React hook to update vector extrusion geometry parameters dynamically.
 */
export function useStudioVector(
  engine: StudioEngine | null,
  objectId: string,
  vectorConfig: VectorExtrudeConfig
) {
  useEffect(() => {
    if (!engine) return;
    engine.updateGeometry(objectId, { vectorConfig });
  }, [engine, objectId, vectorConfig]);
}
