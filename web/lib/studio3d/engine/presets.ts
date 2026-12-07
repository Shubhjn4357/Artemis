import { EnvironmentConfig, LightConfig, StudioSceneConfig } from './types';

/**
 * Built-in lighting setups
 */
export const LightingPresets: Record<string, LightConfig[]> = {
  studio: [
    { id: 'l1', type: 'ambient', color: '#ffffff', intensity: 0.8 },
    { id: 'l2', type: 'directional', color: '#ffffff', intensity: 2.2, position: [5, 10, 5], castShadow: true },
    { id: 'l3', type: 'point', color: '#c7d2fe', intensity: 1.2, position: [-4, 3, -2] },
  ],
  cyberpunk: [
    { id: 'l1', type: 'ambient', color: '#2d1a4e', intensity: 0.85 },
    { id: 'l2', type: 'point', color: '#00f0ff', intensity: 3.0, position: [-5, 4, 3] },
    { id: 'l3', type: 'point', color: '#ff0077', intensity: 3.0, position: [5, 4, -3] },
    { id: 'l4', type: 'directional', color: '#c084fc', intensity: 1.8, position: [2, 8, 3], castShadow: true },
  ],
  sunset: [
    { id: 'l1', type: 'ambient', color: '#4a1528', intensity: 0.85 },
    { id: 'l2', type: 'directional', color: '#ff7700', intensity: 2.5, position: [6, 4, 3], castShadow: true },
    { id: 'l3', type: 'point', color: '#ff0055', intensity: 1.5, position: [-4, 2, -2] },
  ],
};

/**
 * Built-in environment presets
 */
/**
 * Built-in environment presets for atmospheric world simulation
 */
export const EnvironmentPresets: Record<string, EnvironmentConfig> = {
  studioDark: {
    preset: 'studioDark',
    background: '#0c0d14',
    gridVisible: true,
    gridColor: '#1e202e',
    shadows: true,
    toneMappingExposure: 1.1,
  },
  darkStudio: {
    preset: 'studioDark',
    background: '#0c0d14',
    gridVisible: true,
    gridColor: '#1e202e',
    shadows: true,
    toneMappingExposure: 1.1,
  },
  natureForest: {
    preset: 'natureForest',
    background: '#0a1c14',
    gridVisible: true,
    gridColor: '#133526',
    fogColor: '#07150f',
    fogNear: 8,
    fogFar: 38,
    shadows: true,
    toneMappingExposure: 1.05,
  },
  tropicalBeach: {
    preset: 'tropicalBeach',
    background: '#0284c7',
    gridVisible: true,
    gridColor: '#38bdf8',
    fogColor: '#7dd3fc',
    fogNear: 12,
    fogFar: 60,
    shadows: true,
    toneMappingExposure: 1.25,
  },
  sunsetSky: {
    preset: 'sunsetSky',
    background: '#c2410c',
    gridVisible: true,
    gridColor: '#ea580c',
    fogColor: '#9a3412',
    fogNear: 10,
    fogFar: 50,
    shadows: true,
    toneMappingExposure: 1.2,
  },
  clearSky: {
    preset: 'clearSky',
    background: '#38bdf8',
    gridVisible: true,
    gridColor: '#60a5fa',
    fogColor: '#bae6fd',
    fogNear: 18,
    fogFar: 80,
    shadows: true,
    toneMappingExposure: 1.15,
  },
  cyberpunkNeon: {
    preset: 'cyberpunkNeon',
    background: '#090514',
    gridVisible: true,
    gridColor: '#ec4899',
    fogColor: '#1e1035',
    fogNear: 6,
    fogFar: 32,
    shadows: true,
    toneMappingExposure: 1.35,
  },
  deepSpace: {
    preset: 'deepSpace',
    background: '#020208',
    gridVisible: true,
    gridColor: '#2e1065',
    shadows: true,
    toneMappingExposure: 1.2,
  },
  desertDunes: {
    preset: 'desertDunes',
    background: '#b45309',
    gridVisible: true,
    gridColor: '#d97706',
    fogColor: '#78350f',
    fogNear: 8,
    fogFar: 42,
    shadows: true,
    toneMappingExposure: 1.2,
  },
  moodyMist: {
    preset: 'moodyMist',
    background: '#1e293b',
    gridVisible: true,
    gridColor: '#475569',
    fogColor: '#334155',
    fogNear: 4,
    fogFar: 25,
    shadows: true,
    toneMappingExposure: 0.95,
  },
  cleanMinimal: {
    preset: 'cleanMinimal',
    background: '#f8fafc',
    gridVisible: true,
    gridColor: '#cbd5e1',
    shadows: true,
    toneMappingExposure: 1.0,
  },
};

/**
 * Prebuilt starter scenes
 */
export const StarterScenes: Record<string, StudioSceneConfig> = {
  vectorUniverse: {
    version: '1.0.0',
    name: 'Vector 3D Universe',
    camera: {
      fov: 50,
      near: 0.1,
      far: 1000,
      position: [0, 3, 7],
      target: [0, 0, 0],
    },
    environment: EnvironmentPresets.darkStudio,
    lights: LightingPresets.cyberpunk,
    objects: [
      {
        id: 'star-vector-1',
        name: 'Glowing Star Vector',
        type: 'vector-shape',
        visible: true,
        position: [0, 0.5, 0],
        rotation: [0, 0, 0],
        scale: [1.2, 1.2, 1.2],
        geometry: {
          vectorConfig: {
            shapeType: 'star',
            depth: 0.35,
            bevelEnabled: true,
            bevelThickness: 0.06,
            bevelSize: 0.04,
            bevelSegments: 4,
            curveSegments: 16,
          },
        },
        material: {
          preset: 'hologram',
          color: '#00f0ff',
          emissive: '#00f0ff',
          emissiveIntensity: 0.9,
          wireframe: false,
        },
        animations: [
          {
            id: 'anim-1',
            enabled: true,
            property: 'rotation',
            axis: 'y',
            type: 'spin',
            speed: 0.4,
            distance: 1,
          },
          {
            id: 'anim-2',
            enabled: true,
            property: 'position',
            axis: 'y',
            type: 'float',
            speed: 1.2,
            distance: 0.4,
          },
        ],
        physics: {
          enabled: false,
          bodyType: 'dynamic',
          collider: 'box',
          mass: 2.0,
          restitution: 0.75,
          friction: 0.3,
          linearDamping: 0.05,
          angularDamping: 0.05,
          gravityScale: 1.0,
        },
      },
      {
        id: 'torus-ring-1',
        name: 'Orbiting Torus',
        type: 'torus',
        visible: true,
        position: [0, 0.5, 0],
        rotation: [1.2, 0.4, 0],
        scale: [1.8, 1.8, 1.8],
        geometry: {
          radius: 1.6,
          tubeRadius: 0.06,
          radialSegments: 24,
          heightSegments: 64,
        },
        material: {
          preset: 'neon',
          color: '#ff0077',
          emissive: '#ff0077',
          emissiveIntensity: 1.2,
        },
        animations: [
          {
            id: 'anim-torus-spin',
            enabled: true,
            property: 'rotation',
            axis: 'z',
            type: 'spin',
            speed: 0.25,
            distance: 1,
          },
        ],
        physics: {
          enabled: false,
          bodyType: 'kinematic',
          collider: 'sphere',
          mass: 1.0,
          restitution: 0.8,
          friction: 0.2,
          linearDamping: 0.05,
          angularDamping: 0.05,
          gravityScale: 1.0,
        },
      },
    ],
  },
};
