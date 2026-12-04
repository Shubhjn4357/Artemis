import * as THREE from 'three';
import { ArrayModifierConfig } from './modifierTypes';

/**
 * Array and cloner modifier creating linear or radial patterned repetitions of a BufferGeometry.
 */
export class ArrayModifier {
  public static apply(
    geometry: THREE.BufferGeometry,
    config: ArrayModifierConfig
  ): THREE.BufferGeometry {
    if (!config.enabled || config.count <= 1) return geometry;

    const count = Math.min(20, Math.max(2, config.count));
    const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
    const posAttr = nonIndexed.getAttribute('position') as THREE.BufferAttribute;
    const uvAttr = nonIndexed.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const baseVertexCount = posAttr.count;

    const totalVertexCount = baseVertexCount * count;
    const outPositions = new Float32Array(totalVertexCount * 3);
    const outUvs = uvAttr ? new Float32Array(totalVertexCount * 2) : null;

    const v = new THREE.Vector3();
    const rotEuler = new THREE.Euler();
    const rotQuat = new THREE.Quaternion();

    for (let i = 0; i < count; i++) {
      const vOffset = i * baseVertexCount;

      let tx = 0;
      let ty = 0;
      let tz = 0;

      if (config.layout === 'radial') {
        const angle = (i / count) * Math.PI * 2;
        const radius = config.radius ?? 2;
        tx = Math.cos(angle) * radius;
        tz = Math.sin(angle) * radius;
        rotEuler.set(0, -angle, 0);
        rotQuat.setFromEuler(rotEuler);
      } else {
        tx = config.offset[0] * i;
        ty = config.offset[1] * i;
        tz = config.offset[2] * i;
        if (config.rotationOffset) {
          rotEuler.set(
            config.rotationOffset[0] * i,
            config.rotationOffset[1] * i,
            config.rotationOffset[2] * i
          );
          rotQuat.setFromEuler(rotEuler);
        } else {
          rotQuat.identity();
        }
      }

      for (let j = 0; j < baseVertexCount; j++) {
        v.fromBufferAttribute(posAttr, j);
        v.applyQuaternion(rotQuat);
        v.x += tx;
        v.y += ty;
        v.z += tz;

        const outIdx = (vOffset + j) * 3;
        outPositions[outIdx] = v.x;
        outPositions[outIdx + 1] = v.y;
        outPositions[outIdx + 2] = v.z;

        if (uvAttr && outUvs) {
          const uvIdx = (vOffset + j) * 2;
          outUvs[uvIdx] = uvAttr.getX(j);
          outUvs[uvIdx + 1] = uvAttr.getY(j);
        }
      }
    }

    const result = new THREE.BufferGeometry();
    result.setAttribute('position', new THREE.BufferAttribute(outPositions, 3));
    if (outUvs) {
      result.setAttribute('uv', new THREE.BufferAttribute(outUvs, 2));
    }

    result.computeVertexNormals();
    return result;
  }
}
