'use client';

import { useCallback } from 'react';
import { LightConfig, LightType, StudioSceneConfig, Vec3 } from '@/lib/studio3d/engine';
import { createLightItem, patchLightItem, removeLightItem } from '@/lib/studio3d/utils/editorLightingMutations';

interface UseLightingStateParams {
  setSceneConfig: React.Dispatch<React.SetStateAction<StudioSceneConfig>>;
}

/**
 * Manages scene lights state mutations.
 */
export function useLightingState({ setSceneConfig }: UseLightingStateParams) {
  const updateLights = useCallback((lights: LightConfig[]) => {
    setSceneConfig((prev) => ({ ...prev, lights }));
  }, [setSceneConfig]);

  const addLight = useCallback((type: LightType, color = '#ffffff', intensity = 1.0, position: Vec3 = [2, 4, 2]) => {
    const newLight = createLightItem(type, color, intensity, position);
    setSceneConfig((prev) => ({ ...prev, lights: [...(prev.lights || []), newLight] }));
  }, [setSceneConfig]);

  const removeLight = useCallback((id: string) => {
    setSceneConfig((prev) => ({ ...prev, lights: removeLightItem(prev.lights, id) }));
  }, [setSceneConfig]);

  const updateLight = useCallback((id: string, partial: Partial<LightConfig>) => {
    setSceneConfig((prev) => ({ ...prev, lights: patchLightItem(prev.lights, id, partial) }));
  }, [setSceneConfig]);

  return {
    updateLights,
    addLight,
    removeLight,
    updateLight,
  };
}
