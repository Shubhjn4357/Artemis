import * as THREE from 'three';
import { ArrayModifier } from './arrayModifier';
import { BooleanModifier } from './booleanModifier';
import { MirrorModifier } from './mirrorModifier';
import { MeshModifier } from './modifierTypes';
import { SubdivisionModifier } from './subdivisionModifier';
import { TwistModifier } from './twistModifier';

/**
 * ModifierPipeline sequentially processes a stack of geometric modifiers on a mesh.
 */
export class ModifierPipeline {
  /**
   * Applies all enabled modifiers in stack order onto baseGeometry
   */
  public static apply(
    baseGeometry: THREE.BufferGeometry,
    modifiers?: MeshModifier[],
    context?: {
      sourceMesh?: THREE.Mesh;
      getMeshById?: (id: string) => THREE.Mesh | undefined;
    }
  ): THREE.BufferGeometry {
    if (!modifiers || modifiers.length === 0) {
      return baseGeometry;
    }

    let current = baseGeometry;

    for (const mod of modifiers) {
      if (!mod.enabled) continue;

      switch (mod.type) {
        case 'subdivision':
          current = SubdivisionModifier.apply(current, mod);
          break;
        case 'mirror':
          current = MirrorModifier.apply(current, mod);
          break;
        case 'array':
          current = ArrayModifier.apply(current, mod);
          break;
        case 'twist':
          current = TwistModifier.apply(current, mod);
          break;
        case 'boolean': {
          const target = mod.targetObjectId && context?.getMeshById
            ? context.getMeshById(mod.targetObjectId)
            : undefined;
          current = BooleanModifier.apply(current, mod, target, context?.sourceMesh);
          break;
        }
      }
    }

    return current;
  }
}
