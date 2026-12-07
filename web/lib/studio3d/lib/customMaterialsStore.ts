'use client';

import { MaterialAssetItem, DEFAULT_MATERIAL_ASSETS } from '@/lib/studio3d/engine/materialAssets';
import { MaterialConfig } from '@/lib/studio3d/engine';

const STORAGE_KEY = 'studio3d_custom_materials_v1';

export const EXPANDED_DEFAULT_MATERIALS: MaterialAssetItem[] = [
  ...DEFAULT_MATERIAL_ASSETS,
  {
    id: 'mat_cyber_neon',
    name: 'Cyberpunk Neon',
    color: '#06b6d4',
    config: { preset: 'neon', color: '#06b6d4', emissive: '#06b6d4', emissiveIntensity: 2.5, roughness: 0.1 },
  },
  {
    id: 'mat_crystal_glass',
    name: 'Crystal Glass',
    color: '#e0f2fe',
    config: { preset: 'glass', color: '#ffffff', transmission: 0.95, roughness: 0.05, ior: 1.5, transparent: true },
  },
  {
    id: 'mat_liquid_chrome',
    name: 'Liquid Chrome',
    color: '#cbd5e1',
    config: { preset: 'chrome', color: '#e2e8f0', metalness: 0.98, roughness: 0.08 },
  },
  {
    id: 'mat_pure_gold',
    name: 'Pure Gold',
    color: '#f59e0b',
    config: { preset: 'standard', color: '#fbbf24', metalness: 0.9, roughness: 0.2 },
  },
  {
    id: 'mat_hologram_grid',
    name: 'Hologram Grid',
    color: '#a855f7',
    config: { preset: 'hologram', color: '#c084fc', wireframe: true, emissive: '#a855f7', emissiveIntensity: 1.8 },
  },
  {
    id: 'mat_matte_clay',
    name: 'Matte Clay',
    color: '#f97316',
    config: { preset: 'clay', color: '#ea580c', roughness: 0.85, metalness: 0.0 },
  },
];

export function getStoredCustomMaterials(): MaterialAssetItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomMaterial(name: string, config: MaterialConfig): MaterialAssetItem {
  const customList = getStoredCustomMaterials();
  const newItem: MaterialAssetItem = {
    id: `custom_mat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    name: name.trim() || 'Custom Material',
    color: config.color || '#38bdf8',
    config: { ...config },
  };
  const updated = [newItem, ...customList];
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
  return newItem;
}

export function deleteCustomMaterial(id: string): void {
  const customList = getStoredCustomMaterials();
  const updated = customList.filter((m) => m.id !== id);
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
}
