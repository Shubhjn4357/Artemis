'use client';

import { useState, useCallback } from 'react';
import { StarterScenes, StudioSceneConfig } from '@/lib/studio3d/engine';
import { toast } from '@/lib/studio3d/hooks/useToast';

export interface SceneItem {
  id: string;
  name: string;
  config: StudioSceneConfig;
}

/**
 * Manages multiple project scenes (Scene 1, Scene 2, etc.) matching Wise/Spline multi-scene workflow.
 */
export function useMultiScene(initialScene: StudioSceneConfig) {
  const [scenes, setScenes] = useState<SceneItem[]>([
    {
      id: 'scene-1',
      name: 'Scene 1',
      config: initialScene,
    },
  ]);
  const [activeSceneId, setActiveSceneId] = useState<string>('scene-1');

  const addScene = useCallback((customName?: string) => {
    const sceneNum = scenes.length + 1;
    const newId = `scene-${Date.now()}`;
    const name = customName || `Scene ${sceneNum}`;

    // Create fresh scene with starter lighting and grid
    const newSceneConfig: StudioSceneConfig = {
      ...StarterScenes.vectorUniverse,
      objects: [],
    };

    setScenes((prev) => [...prev, { id: newId, name, config: newSceneConfig }]);
    setActiveSceneId(newId);
    toast.success(`Created ${name}`);
    return newId;
  }, [scenes.length]);

  const switchScene = useCallback((id: string) => {
    const target = scenes.find((s) => s.id === id);
    if (!target) return;
    setActiveSceneId(id);
    toast.info(`Switched to ${target.name}`);
  }, [scenes]);

  const renameScene = useCallback((id: string, name: string) => {
    setScenes((prev) =>
      prev.map((s) => (s.id === id ? { ...s, name } : s))
    );
  }, []);

  const deleteScene = useCallback((id: string) => {
    if (scenes.length <= 1) {
      toast.error('Cannot delete the only scene');
      return;
    }
    setScenes((prev) => prev.filter((s) => s.id !== id));
    setActiveSceneId((curr) => {
      if (curr === id) {
        const next = scenes.find((s) => s.id !== id);
        return next ? next.id : curr;
      }
      return curr;
    });
    toast.info('Deleted scene');
  }, [scenes]);

  const updateActiveSceneConfig = useCallback((newConfig: StudioSceneConfig) => {
    setScenes((prev) =>
      prev.map((s) => (s.id === activeSceneId ? { ...s, config: newConfig } : s))
    );
  }, [activeSceneId]);

  return {
    scenes,
    activeSceneId,
    addScene,
    switchScene,
    renameScene,
    deleteScene,
    updateActiveSceneConfig,
  };
}
