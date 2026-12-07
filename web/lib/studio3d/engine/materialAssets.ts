import { MaterialConfig } from './types';

export interface MaterialAssetItem {
  id: string;
  name: string;
  color: string;
  config: MaterialConfig;
}

export const DEFAULT_MATERIAL_ASSETS: MaterialAssetItem[] = [
  {
    id: 'mat_pink_light',
    name: 'pink-light',
    color: '#f472b6',
    config: { preset: 'standard', color: '#f472b6', roughness: 0.3, metalness: 0.1 },
  },
  {
    id: 'mat_white',
    name: 'white',
    color: '#ffffff',
    config: { preset: 'standard', color: '#ffffff', roughness: 0.2, metalness: 0.05 },
  },
  {
    id: 'mat_purple_dark',
    name: 'purple-dark',
    color: '#581c87',
    config: { preset: 'standard', color: '#581c87', roughness: 0.4, metalness: 0.2 },
  },
  {
    id: 'mat_yellow',
    name: 'yellow',
    color: '#eab308',
    config: { preset: 'standard', color: '#eab308', roughness: 0.35, metalness: 0.1 },
  },
  {
    id: 'mat_untitled',
    name: 'Untitled Material',
    color: '#ec4899',
    config: { preset: 'standard', color: '#ec4899', roughness: 0.3, metalness: 0.15 },
  },
  {
    id: 'mat_red_light',
    name: 'red-light',
    color: '#f87171',
    config: { preset: 'standard', color: '#f87171', roughness: 0.3, metalness: 0.1 },
  },
  {
    id: 'mat_donut',
    name: 'donut',
    color: '#fb7185',
    config: { preset: 'clay', color: '#fb7185', roughness: 0.6, metalness: 0.0 },
  },
  {
    id: 'mat_purple',
    name: 'purple',
    color: '#a855f7',
    config: { preset: 'standard', color: '#a855f7', roughness: 0.25, metalness: 0.3 },
  },
  {
    id: 'mat_blue',
    name: 'blue',
    color: '#3b82f6',
    config: { preset: 'standard', color: '#3b82f6', roughness: 0.2, metalness: 0.4 },
  },
  {
    id: 'mat_red',
    name: 'red',
    color: '#ef4444',
    config: { preset: 'standard', color: '#ef4444', roughness: 0.3, metalness: 0.2 },
  },
  {
    id: 'mat_bread',
    name: 'bread',
    color: '#d97706',
    config: { preset: 'clay', color: '#d97706', roughness: 0.7, metalness: 0.0 },
  },
];
