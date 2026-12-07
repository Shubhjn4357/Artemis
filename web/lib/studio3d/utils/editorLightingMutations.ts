import { LightConfig, LightType, Vec3 } from '@/lib/studio3d/engine';

/**
 * Creates a new light configuration object.
 */
export function createLightItem(
  type: LightType,
  color = '#ffffff',
  intensity = 1.0,
  position: Vec3 = [2, 4, 2]
): LightConfig {
  const id = `light_${type}_${Math.random().toString(36).substring(2, 7)}`;
  return { id, type, color, intensity, position, castShadow: true };
}

/**
 * Filters out a light by id.
 */
export function removeLightItem(lights: LightConfig[] | undefined, id: string): LightConfig[] {
  return (lights || []).filter((l) => l.id !== id);
}

/**
 * Updates a light by id with partial configuration.
 */
export function patchLightItem(
  lights: LightConfig[] | undefined,
  id: string,
  partial: Partial<LightConfig>
): LightConfig[] {
  return (lights || []).map((l) => (l.id === id ? { ...l, ...partial } : l));
}
