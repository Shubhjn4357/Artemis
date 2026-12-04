import * as THREE from 'three';
import { MirrorModifierConfig } from './modifierTypes';

/**
 * Mirrors a BufferGeometry across an axis plane (X, Y, or Z) with normal winding preservation.
 */
export class MirrorModifier {
  public static apply(
    geometry: THREE.BufferGeometry,
    config: MirrorModifierConfig
  ): THREE.BufferGeometry {
    if (!config.enabled) return geometry;

    const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
    const posAttr = nonIndexed.getAttribute('position') as THREE.BufferAttribute;
    const uvAttr = nonIndexed.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const count = posAttr.count;

    const mirroredPos = new Float32Array(count * 3);
    const mirroredUv = uvAttr ? new Float32Array(count * 2) : null;

    const axis = config.axis;
    const offset = config.offset;

    // Process triangle-by-triangle to flip winding order (0, 2, 1 instead of 0, 1, 2)
    for (let i = 0; i < count; i += 3) {
      for (const [targetSub, srcSub] of [
        [0, 0],
        [1, 2],
        [2, 1],
      ]) {
        const srcIdx = i + srcSub;
        const targetIdx = i + targetSub;

        let x = posAttr.getX(srcIdx);
        let y = posAttr.getY(srcIdx);
        let z = posAttr.getZ(srcIdx);

        if (axis === 'x') x = -(x - offset) + offset;
        else if (axis === 'y') y = -(y - offset) + offset;
        else if (axis === 'z') z = -(z - offset) + offset;

        mirroredPos[targetIdx * 3] = x;
        mirroredPos[targetIdx * 3 + 1] = y;
        mirroredPos[targetIdx * 3 + 2] = z;

        if (uvAttr && mirroredUv) {
          mirroredUv[targetIdx * 2] = uvAttr.getX(srcIdx);
          mirroredUv[targetIdx * 2 + 1] = uvAttr.getY(srcIdx);
        }
      }
    }

    const mirroredGeom = new THREE.BufferGeometry();
    mirroredGeom.setAttribute('position', new THREE.BufferAttribute(mirroredPos, 3));
    if (mirroredUv) {
      mirroredGeom.setAttribute('uv', new THREE.BufferAttribute(mirroredUv, 2));
    }

    if (!config.mergeWithOriginal) {
      mirroredGeom.computeVertexNormals();
      return mirroredGeom;
    }

    // Combine original + mirrored geometry
    const totalCount = count * 2;
    const combinedPos = new Float32Array(totalCount * 3);
    combinedPos.set(posAttr.array, 0);
    combinedPos.set(mirroredPos, count * 3);

    const result = new THREE.BufferGeometry();
    result.setAttribute('position', new THREE.BufferAttribute(combinedPos, 3));

    if (uvAttr && mirroredUv) {
      const combinedUv = new Float32Array(totalCount * 2);
      combinedUv.set(uvAttr.array, 0);
      combinedUv.set(mirroredUv, count * 2);
      result.setAttribute('uv', new THREE.BufferAttribute(combinedUv, 2));
    }

    result.computeVertexNormals();
    return result;
  }
}
