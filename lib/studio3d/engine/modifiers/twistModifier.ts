import * as THREE from 'three';
import { TwistModifierConfig } from './modifierTypes';

/**
 * Applies continuous parametric twisting deformation along a principal axis.
 */
export class TwistModifier {
  public static apply(
    geometry: THREE.BufferGeometry,
    config: TwistModifierConfig
  ): THREE.BufferGeometry {
    if (!config.enabled || config.angle === 0) return geometry;

    const cloned = geometry.clone();
    const posAttr = cloned.getAttribute('position') as THREE.BufferAttribute;
    const count = posAttr.count;

    cloned.computeBoundingBox();
    const bbox = cloned.boundingBox;
    if (!bbox) return geometry;

    const min = bbox.min;
    const max = bbox.max;
    const radTotal = THREE.MathUtils.degToRad(config.angle);

    const v = new THREE.Vector3();
    const rot = new THREE.Quaternion();

    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(posAttr, i);

      let factor = 0;
      if (config.axis === 'y') {
        const height = Math.max(0.001, max.y - min.y);
        factor = (v.y - min.y) / height;
        rot.setFromAxisAngle(new THREE.Vector3(0, 1, 0), factor * radTotal);
      } else if (config.axis === 'x') {
        const width = Math.max(0.001, max.x - min.x);
        factor = (v.x - min.x) / width;
        rot.setFromAxisAngle(new THREE.Vector3(1, 0, 0), factor * radTotal);
      } else {
        const depth = Math.max(0.001, max.z - min.z);
        factor = (v.z - min.z) / depth;
        rot.setFromAxisAngle(new THREE.Vector3(0, 0, 1), factor * radTotal);
      }

      v.applyQuaternion(rot);
      posAttr.setXYZ(i, v.x, v.y, v.z);
    }

    posAttr.needsUpdate = true;
    cloned.computeVertexNormals();
    return cloned;
  }
}
