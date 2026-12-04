import { Vec3 } from '../types';

export type ModifierType = 'subdivision' | 'mirror' | 'array' | 'twist' | 'boolean';

export interface SubdivisionModifierConfig {
  id: string;
  type: 'subdivision';
  enabled: boolean;
  iterations: number; // 1 to 3
}

export interface MirrorModifierConfig {
  id: string;
  type: 'mirror';
  enabled: boolean;
  axis: 'x' | 'y' | 'z';
  offset: number;
  mergeWithOriginal: boolean;
}

export interface ArrayModifierConfig {
  id: string;
  type: 'array';
  enabled: boolean;
  count: number;
  offset: Vec3;
  rotationOffset?: Vec3;
  layout: 'linear' | 'radial';
  radius?: number;
}

export interface TwistModifierConfig {
  id: string;
  type: 'twist';
  enabled: boolean;
  angle: number; // in degrees
  axis: 'x' | 'y' | 'z';
}

export interface BooleanModifierConfig {
  id: string;
  type: 'boolean';
  enabled: boolean;
  operation: 'union' | 'subtract' | 'intersect';
  targetObjectId?: string;
}

export type MeshModifier =
  | SubdivisionModifierConfig
  | MirrorModifierConfig
  | ArrayModifierConfig
  | TwistModifierConfig
  | BooleanModifierConfig;

export function createDefaultModifier(type: ModifierType): MeshModifier {
  const id = `mod_${Math.random().toString(36).substring(2, 8)}`;
  switch (type) {
    case 'subdivision':
      return { id, type: 'subdivision', enabled: true, iterations: 1 };
    case 'mirror':
      return { id, type: 'mirror', enabled: true, axis: 'x', offset: 0, mergeWithOriginal: true };
    case 'array':
      return {
        id,
        type: 'array',
        enabled: true,
        count: 3,
        offset: [1.5, 0, 0],
        layout: 'linear',
        radius: 2,
      };
    case 'twist':
      return { id, type: 'twist', enabled: true, angle: 45, axis: 'y' };
    case 'boolean':
      return { id, type: 'boolean', enabled: true, operation: 'subtract' };
  }
}
