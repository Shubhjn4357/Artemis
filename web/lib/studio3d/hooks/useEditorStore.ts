'use client';

import {
  AnimationTrackConfig, CameraConfig, EnvironmentConfig, GeometryType, LightConfig,
  LightType, MaterialConfig, ObjectPhysicsConfig, StarterScenes, StudioSceneConfig, Vec3,
} from '@/lib/studio3d/engine';
import { useCallback, useMemo, useState } from 'react';
import { checkSceneCollisions, mergeSceneObjects } from '@/lib/studio3d/utils/collisionUtils';
import { DEFAULT_PHYSICS, cloneSceneObject } from '@/lib/studio3d/lib/editorStorageUtils';
import { clearProjectInDB } from '@/lib/studio3d/engine/indexedDBStorage';
import { useSceneHistory } from '@/lib/studio3d/hooks/useSceneHistory';
import { useMultiScene } from '@/lib/studio3d/hooks/useMultiScene';
import {
  appendAnimationTrack,
  createSceneObject,
  filterAnimationTrack,
  patchAnimationTrack,
  patchSceneObject,
  reorderSceneObjects,
  groupObjects,
  ungroupObjects,
  toggleObjectLock,
} from '@/lib/studio3d/utils/editorSceneMutations';
import {
  batchTransformObjects,
  batchMaterialObjects,
  alignObjectsAxis,
} from '@/lib/studio3d/utils/editorBatchMutations';
import { useLightingState } from '@/lib/studio3d/hooks/useLightingState';
import { useEditorUIState } from '@/lib/studio3d/hooks/useEditorUIState';

/**
 * Custom React hook for managing 3D studio state, selection, multi-scene, and scene mutations.
 */
export function useEditorState() {
  const { sceneConfig, setSceneConfig, commitScene, undo, redo } = useSceneHistory(
    StarterScenes.vectorUniverse
  );
  const multiScene = useMultiScene(StarterScenes.vectorUniverse);

  const [selectedId, setSelectedIdState] = useState<string | null>('star-vector-1');
  const [selectedIds, setSelectedIds] = useState<string[]>(['star-vector-1']);
  const uiState = useEditorUIState();

  const selectedObject = sceneConfig.objects.find((o) => o.id === selectedId) || null;
  const collisions = useMemo(() => checkSceneCollisions(sceneConfig.objects), [sceneConfig.objects]);

  const setSelectedId = useCallback((id: string | null) => {
    setSelectedIdState(id);
    setSelectedIds(id ? [id] : []);
  }, []);

  const selectMultiple = useCallback((ids: string[]) => {
    setSelectedIds(ids);
    setSelectedIdState(ids[0] || null);
  }, []);

  const handleCommit = useCallback(
    (newConfig: StudioSceneConfig) => {
      commitScene(newConfig);
      multiScene.updateActiveSceneConfig(newConfig);
    },
    [commitScene, multiScene]
  );

  const handleSwitchScene = useCallback(
    (sceneId: string) => {
      const target = multiScene.scenes.find((s) => s.id === sceneId);
      if (target) {
        multiScene.switchScene(sceneId);
        commitScene(target.config);
        setSelectedId(null);
      }
    },
    [multiScene, commitScene, setSelectedId]
  );

  const handleAddScene = useCallback(
    (name?: string) => {
      const customName = typeof name === 'string' ? name : undefined;
      const newId = multiScene.addScene(customName);
      const newScene = multiScene.scenes.find((s) => s.id === newId);
      if (newScene) {
        commitScene(newScene.config);
        setSelectedId(null);
      }
    },
    [multiScene, commitScene, setSelectedId]
  );

  const addObject = useCallback(
    (
      type: GeometryType,
      name?: string,
      position?: Vec3,
      geometryParams?: StudioSceneConfig['objects'][0]['geometry'],
      materialConfig?: MaterialConfig
    ) => {
      const newObj = createSceneObject(type, name, sceneConfig.objects.length, position, geometryParams, materialConfig);
      handleCommit({ ...sceneConfig, objects: [...sceneConfig.objects, newObj] });
      setSelectedId(newObj.id);
      return newObj.id;
    },
    [sceneConfig, handleCommit, setSelectedId]
  );

  const removeObject = useCallback((id: string) => {
    handleCommit({ ...sceneConfig, objects: sceneConfig.objects.filter((o) => o.id !== id) });
    setSelectedIdState((curr) => (curr === id ? null : curr));
    setSelectedIds((prev) => prev.filter((i) => i !== id));
  }, [sceneConfig, handleCommit]);

  const duplicateObject = useCallback((id?: string) => {
    const targetId = id || selectedId;
    if (!targetId) return;
    const original = sceneConfig.objects.find((o) => o.id === targetId);
    if (!original) return;
    const clone = cloneSceneObject(original);
    handleCommit({ ...sceneConfig, objects: [...sceneConfig.objects, clone] });
    setSelectedId(clone.id);
  }, [sceneConfig, selectedId, handleCommit, setSelectedId]);

  const updateTransform = useCallback((id: string, pos?: Vec3, rot?: Vec3, scale?: Vec3) => {
    setSceneConfig((prev) => ({
      ...prev,
      objects: patchSceneObject(prev.objects, id, (obj) => ({
        position: pos ? [...pos] : obj.position,
        rotation: rot ? [...rot] : obj.rotation,
        scale: scale ? [...scale] : obj.scale,
      })),
    }));
  }, [setSceneConfig]);

  const updateMaterial = useCallback((id: string, mat: Partial<MaterialConfig>) => {
    setSceneConfig((prev) => ({
      ...prev,
      objects: patchSceneObject(prev.objects, id, (obj) => ({ material: { ...obj.material, ...mat } })),
    }));
  }, [setSceneConfig]);

  const updateGeometry = useCallback((id: string, geom: Partial<StudioSceneConfig['objects'][0]['geometry']>) => {
    setSceneConfig((prev) => ({
      ...prev,
      objects: patchSceneObject(prev.objects, id, (obj) => ({ geometry: { ...obj.geometry, ...geom } })),
    }));
  }, [setSceneConfig]);

  const toggleVisibility = useCallback((id: string) => {
    setSceneConfig((prev) => ({
      ...prev,
      objects: patchSceneObject(prev.objects, id, (obj) => ({ visible: !obj.visible })),
    }));
  }, [setSceneConfig]);

  const updateObjectPhysics = useCallback((id: string, physics: ObjectPhysicsConfig) => {
    setSceneConfig((prev) => ({ ...prev, objects: patchSceneObject(prev.objects, id, () => ({ physics })) }));
  }, [setSceneConfig]);

  const updateModifiers = useCallback((id: string, modifiers: import('@/lib/studio3d/engine').MeshModifier[]) => {
    setSceneConfig((prev) => ({ ...prev, objects: patchSceneObject(prev.objects, id, () => ({ modifiers })) }));
  }, [setSceneConfig]);

  const updateStates = useCallback((id: string, states: import('@/lib/studio3d/engine').ObjectStateConfig[], activeId: string) => {
    setSceneConfig((prev) => ({ ...prev, objects: patchSceneObject(prev.objects, id, () => ({ states, activeStateId: activeId })) }));
  }, [setSceneConfig]);

  const updateEvents = useCallback((id: string, events: import('@/lib/studio3d/engine').ObjectEventConfig[]) => {
    setSceneConfig((prev) => ({ ...prev, objects: patchSceneObject(prev.objects, id, () => ({ events })) }));
  }, [setSceneConfig]);

  const unlinkAsset = useCallback((id: string) => {
    setSceneConfig((prev) => ({ ...prev, objects: patchSceneObject(prev.objects, id, () => ({ linkedAssetId: undefined })) }));
  }, [setSceneConfig]);

  const toggleLock = useCallback((id: string) => {
    setSceneConfig((prev) => ({ ...prev, objects: toggleObjectLock(prev.objects, id) }));
  }, [setSceneConfig]);

  const groupSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const { objects, groupId } = groupObjects(sceneConfig.objects, selectedIds);
    handleCommit({ ...sceneConfig, objects });
    setSelectedId(groupId);
  }, [selectedIds, sceneConfig, handleCommit, setSelectedId]);

  const ungroupSelected = useCallback(() => {
    if (!selectedId) return;
    const target = sceneConfig.objects.find((o) => o.id === selectedId);
    if (!target || target.type !== 'group') return;
    const updated = ungroupObjects(sceneConfig.objects, selectedId);
    handleCommit({ ...sceneConfig, objects: updated });
    setSelectedId(null);
  }, [selectedId, sceneConfig, handleCommit, setSelectedId]);

  const renameObject = useCallback((id: string, name: string) => {
    setSceneConfig((prev) => ({ ...prev, objects: patchSceneObject(prev.objects, id, () => ({ name })) }));
  }, [setSceneConfig]);

  const batchUpdateTransform = useCallback((deltaPos: Vec3, scaleFactor: number) => {
    handleCommit({
      ...sceneConfig,
      objects: batchTransformObjects(sceneConfig.objects, selectedIds, deltaPos, scaleFactor),
    });
  }, [sceneConfig, selectedIds, handleCommit]);

  const batchUpdateMaterial = useCallback((mat: Partial<MaterialConfig>) => {
    handleCommit({
      ...sceneConfig,
      objects: batchMaterialObjects(sceneConfig.objects, selectedIds, mat),
    });
  }, [sceneConfig, selectedIds, handleCommit]);

  const batchAlignAxis = useCallback((axis: 'x' | 'y' | 'z') => {
    handleCommit({
      ...sceneConfig,
      objects: alignObjectsAxis(sceneConfig.objects, selectedIds, axis),
    });
  }, [sceneConfig, selectedIds, handleCommit]);

  const addAnimationTrack = useCallback((objectId: string, track: AnimationTrackConfig) => {
    setSceneConfig((prev) => ({ ...prev, objects: appendAnimationTrack(prev.objects, objectId, track) }));
  }, [setSceneConfig]);

  const removeAnimationTrack = useCallback((objectId: string, trackId: string) => {
    setSceneConfig((prev) => ({ ...prev, objects: filterAnimationTrack(prev.objects, objectId, trackId) }));
  }, [setSceneConfig]);

  const updateAnimationTrack = useCallback((objectId: string, trackId: string, track: Partial<AnimationTrackConfig>) => {
    setSceneConfig((prev) => ({ ...prev, objects: patchAnimationTrack(prev.objects, objectId, trackId, track) }));
  }, [setSceneConfig]);

  const updateEnvironment = useCallback((env: Partial<EnvironmentConfig>) => {
    setSceneConfig((prev) => ({ ...prev, environment: { ...prev.environment, ...env } }));
  }, [setSceneConfig]);

  const updateCamera = useCallback((cam: Partial<CameraConfig>) => {
    setSceneConfig((prev) => ({ ...prev, camera: { ...prev.camera, ...cam } }));
  }, [setSceneConfig]);

  const { updateLights, addLight, removeLight, updateLight } = useLightingState({ setSceneConfig });

  const clearScene = useCallback(() => {
    handleCommit({ ...sceneConfig, objects: [] });
    setSelectedId(null);
    clearProjectInDB();
  }, [sceneConfig, handleCommit, setSelectedId]);

  return {
    sceneConfig,
    scenes: multiScene.scenes,
    activeSceneId: multiScene.activeSceneId,
    addScene: handleAddScene,
    switchScene: handleSwitchScene,
    renameScene: multiScene.renameScene,
    deleteScene: multiScene.deleteScene,
    selectedId,
    selectedIds,
    selectedObject,
    setSelectedId,
    selectMultiple,
    ...uiState,
    collisions,
    addObject,
    removeObject,
    duplicateObject,
    updateTransform,
    updateMaterial,
    updateGeometry,
    updateObjectPhysics,
    updateModifiers,
    updateStates,
    updateEvents,
    unlinkAsset,
    batchUpdateTransform,
    batchUpdateMaterial,
    batchAlignAxis,
    addAnimationTrack,
    removeAnimationTrack,
    updateAnimationTrack,
    updateEnvironment,
    updateCamera,
    updateLights,
    addLight,
    removeLight,
    updateLight,
    reorderObjects: (sourceId: string, targetId: string) => setSceneConfig((prev) => reorderSceneObjects(prev, sourceId, targetId)),
    toggleVisibility,
    toggleLock,
    groupSelected,
    ungroupSelected,
    renameObject,
    clearScene,
    undo,
    redo,
  };
}
