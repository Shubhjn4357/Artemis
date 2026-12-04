'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { ViewHelper } from 'three/examples/jsm/helpers/ViewHelper.js';
import { StudioEngine, StudioSceneConfig, Vec3 } from '@/lib/studio3d/engine';
import { EditorStats, EnvironmentPhysicsConfig, TransformGizmoMode } from '@/lib/studio3d/types/editorTypes';

interface UseViewportEngineParams {
  containerRef: React.RefObject<HTMLDivElement | null>;
  sceneConfig: StudioSceneConfig;
  selectedId: string | null;
  transformMode: TransformGizmoMode;
  coordSpace: 'world' | 'local';
  snapEnabled: boolean;
  isPlaying: boolean;
  physicsConfig?: EnvironmentPhysicsConfig;
  onUpdateTransform: (id: string, pos?: Vec3, rot?: Vec3, scale?: Vec3) => void;
  onUpdateStats: (stats: EditorStats) => void;
  onEngineReady?: (engine: StudioEngine) => void;
}

/**
 * Initializes and manages Three.js StudioEngine, OrbitControls, and TransformControls lifecycle.
 */
export function useViewportEngine({
  containerRef,
  sceneConfig,
  selectedId,
  transformMode,
  coordSpace,
  snapEnabled,
  isPlaying,
  physicsConfig,
  onUpdateTransform,
  onUpdateStats,
  onEngineReady
}: UseViewportEngineParams) {
  const engineRef = useRef<StudioEngine | null>(null);
  const orbitControlsRef = useRef<OrbitControls | null>(null);
  const transformControlsRef = useRef<TransformControls | null>(null);
  const viewHelperRef = useRef<ViewHelper | null>(null);
  const isDraggingGizmoRef = useRef(false);
  const selectedIdRef = useRef(selectedId);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    if (!containerRef.current) return;

    const engine = new StudioEngine(containerRef.current, sceneConfig);
    engineRef.current = engine;
    onEngineReady?.(engine);

    const orbit = new OrbitControls(engine.camera, engine.renderer.renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.05;
    orbit.addEventListener('change', () => engine.renderer.optimizer.notifyInteraction());
    orbitControlsRef.current = orbit;

    const viewHelper = new ViewHelper(engine.camera, engine.renderer.renderer.domElement);
    viewHelperRef.current = viewHelper;

    const transform = new TransformControls(engine.camera, engine.renderer.renderer.domElement);
    transformControlsRef.current = transform;
    transform.enabled = false;
    transform.addEventListener('objectChange', () => engine.renderer.optimizer.notifyInteraction());
    const helper = transform.getHelper();
    helper.visible = false;
    engine.scene.add(helper);

    transform.addEventListener('dragging-changed', (event) => {
      isDraggingGizmoRef.current = !!event.value;
      orbit.enabled = !event.value;
      if (!event.value) {
        const obj = transform.object;
        if (obj && selectedIdRef.current) {
          onUpdateTransform(
            selectedIdRef.current,
            [obj.position.x, obj.position.y, obj.position.z],
            [obj.rotation.x, obj.rotation.y, obj.rotation.z],
            [obj.scale.x, obj.scale.y, obj.scale.z]
          );
        }
      }
    });

    transform.addEventListener('objectChange', () => {
      const obj = transform.object;
      if (obj && selectedIdRef.current) {
        onUpdateTransform(
          selectedIdRef.current,
          [obj.position.x, obj.position.y, obj.position.z],
          [obj.rotation.x, obj.rotation.y, obj.rotation.z],
          [obj.scale.x, obj.scale.y, obj.scale.z]
        );
      }
    });

    let lastStatsTime = 0;
    const unregisterBefore = engine.renderer.onBeforeRender(() => {
      orbit.update();
      if (transform.object && !transform.object.parent) {
        transform.detach();
      }
      const now = performance.now();
      if (now - lastStatsTime > 400) {
        lastStatsTime = now;
        const stats = engine.renderer.getStats();
        onUpdateStats({ fps: stats.fps, triangles: stats.triangles, drawCalls: stats.drawCalls });
      }
    });

    const unregisterAfter = engine.renderer.onAfterRender((renderer, delta) => {
      if (viewHelper.animating) viewHelper.update(delta);
      const oldAutoClear = renderer.autoClear;
      renderer.autoClear = false;
      viewHelper.render(renderer);
      renderer.autoClear = oldAutoClear;
    });

    return () => {
      unregisterBefore();
      unregisterAfter();
      transform.detach();
      transform.dispose();
      orbit.dispose();
      viewHelper.dispose();
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.isPlaying = isPlaying;
      engineRef.current.renderer.isPlaying = isPlaying;
      engineRef.current.renderer.optimizer.markDirty(3);
    }
  }, [isPlaying]);

  useEffect(() => {
    if (transformControlsRef.current) transformControlsRef.current.setMode(transformMode);
  }, [transformMode]);

  useEffect(() => {
    if (transformControlsRef.current) transformControlsRef.current.setSpace(coordSpace);
  }, [coordSpace]);

  useEffect(() => {
    const transform = transformControlsRef.current;
    if (!transform) return;
    if (snapEnabled) {
      transform.setTranslationSnap(0.5);
      transform.setRotationSnap(THREE.MathUtils.degToRad(15));
      transform.setScaleSnap(0.25);
    } else {
      transform.setTranslationSnap(null);
      transform.setRotationSnap(null);
      transform.setScaleSnap(null);
    }
  }, [snapEnabled]);

  useEffect(() => {
    if (engineRef.current && physicsConfig) {
      engineRef.current.physics.enabled = physicsConfig.enabled;
      let gravY = -physicsConfig.gravity;
      if (physicsConfig.simulationType === 'zero-g') gravY = 0;
      else if (physicsConfig.simulationType === 'water') gravY = -2;
      engineRef.current.physics.updateWorldOptions({
        gravity: [0, gravY, 0],
        wind: [physicsConfig.windSpeed, 0, 0],
        groundRestitution: physicsConfig.bounciness,
        airDensity: physicsConfig.airFriction,
      });
    }
  }, [physicsConfig]);

  return {
    engineRef,
    orbitControlsRef,
    transformControlsRef,
    viewHelperRef,
    isDraggingGizmoRef,
  };
}
