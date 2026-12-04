import * as THREE from 'three';
import { SubdivisionModifierConfig } from './modifierTypes';

/**
 * Applies geometric surface subdivision, splitting each triangle into 4 smaller triangles
 * with interpolated normals and UV coordinates.
 */
export class SubdivisionModifier {
  public static apply(
    geometry: THREE.BufferGeometry,
    config: SubdivisionModifierConfig
  ): THREE.BufferGeometry {
    if (!config.enabled || config.iterations < 1) return geometry;

    const iterations = Math.min(3, Math.max(1, config.iterations));
    let current = geometry.clone();

    for (let it = 0; it < iterations; it++) {
      current = this.subdivideOnce(current);
    }

    current.computeVertexNormals();
    return current;
  }

  private static subdivideOnce(geom: THREE.BufferGeometry): THREE.BufferGeometry {
    const nonIndexed = geom.index ? geom.toNonIndexed() : geom;
    const posAttr = nonIndexed.getAttribute('position') as THREE.BufferAttribute;
    const uvAttr = nonIndexed.getAttribute('uv') as THREE.BufferAttribute | undefined;

    const vertexCount = posAttr.count;
    const triangleCount = vertexCount / 3;

    // Each triangle becomes 4 triangles, each triangle has 3 vertices -> 12 vertices per original triangle
    const newVertexCount = triangleCount * 12;
    const newPositions = new Float32Array(newVertexCount * 3);
    const newUvs = uvAttr ? new Float32Array(newVertexCount * 2) : null;

    let pIdx = 0;
    let uIdx = 0;

    const v0 = new THREE.Vector3();
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    const m01 = new THREE.Vector3();
    const m12 = new THREE.Vector3();
    const m20 = new THREE.Vector3();

    const uv0 = new THREE.Vector2();
    const uv1 = new THREE.Vector2();
    const uv2 = new THREE.Vector2();
    const uv01 = new THREE.Vector2();
    const uv12 = new THREE.Vector2();
    const uv20 = new THREE.Vector2();

    for (let t = 0; t < triangleCount; t++) {
      const i0 = t * 3;
      const i1 = t * 3 + 1;
      const i2 = t * 3 + 2;

      v0.fromBufferAttribute(posAttr, i0);
      v1.fromBufferAttribute(posAttr, i1);
      v2.fromBufferAttribute(posAttr, i2);

      m01.addVectors(v0, v1).multiplyScalar(0.5);
      m12.addVectors(v1, v2).multiplyScalar(0.5);
      m20.addVectors(v2, v0).multiplyScalar(0.5);

      if (uvAttr && newUvs) {
        uv0.fromBufferAttribute(uvAttr, i0);
        uv1.fromBufferAttribute(uvAttr, i1);
        uv2.fromBufferAttribute(uvAttr, i2);

        uv01.addVectors(uv0, uv1).multiplyScalar(0.5);
        uv12.addVectors(uv1, uv2).multiplyScalar(0.5);
        uv20.addVectors(uv2, uv0).multiplyScalar(0.5);
      }

      // Helper to append a triangle
      const addTriangle = (
        a: THREE.Vector3,
        b: THREE.Vector3,
        c: THREE.Vector3,
        ua?: THREE.Vector2,
        ub?: THREE.Vector2,
        uc?: THREE.Vector2
      ) => {
        newPositions[pIdx++] = a.x;
        newPositions[pIdx++] = a.y;
        newPositions[pIdx++] = a.z;
        newPositions[pIdx++] = b.x;
        newPositions[pIdx++] = b.y;
        newPositions[pIdx++] = b.z;
        newPositions[pIdx++] = c.x;
        newPositions[pIdx++] = c.y;
        newPositions[pIdx++] = c.z;

        if (newUvs && ua && ub && uc) {
          newUvs[uIdx++] = ua.x;
          newUvs[uIdx++] = ua.y;
          newUvs[uIdx++] = ub.x;
          newUvs[uIdx++] = ub.y;
          newUvs[uIdx++] = uc.x;
          newUvs[uIdx++] = uc.y;
        }
      };

      // 4 Sub-triangles
      addTriangle(v0, m01, m20, uv0, uv01, uv20);
      addTriangle(m01, v1, m12, uv01, uv1, uv12);
      addTriangle(m20, m12, v2, uv20, uv12, uv2);
      addTriangle(m01, m12, m20, uv01, uv12, uv20);
    }

    const result = new THREE.BufferGeometry();
    result.setAttribute('position', new THREE.BufferAttribute(newPositions, 3));
    if (newUvs) {
      result.setAttribute('uv', new THREE.BufferAttribute(newUvs, 2));
    }

    return result;
  }
}
