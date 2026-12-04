import * as THREE from 'three';
import { BooleanModifierConfig } from './modifierTypes';

/**
 * CSG Boolean mesh modifier supporting Union, Subtract, and Intersect operations.
 */
export class BooleanModifier {
  public static apply(
    geometryA: THREE.BufferGeometry,
    config: BooleanModifierConfig,
    targetMesh?: THREE.Mesh,
    sourceMesh?: THREE.Mesh
  ): THREE.BufferGeometry {
    if (!config.enabled || !targetMesh) return geometryA;

    const nonIndexedA = geometryA.index ? geometryA.toNonIndexed() : geometryA.clone();
    const geomB = targetMesh.geometry;
    const nonIndexedB = geomB.index ? geomB.toNonIndexed() : geomB.clone();

    // Transform B's vertices into A's local space
    const matrixBtoA = new THREE.Matrix4();
    if (sourceMesh) {
      sourceMesh.updateMatrixWorld(true);
      targetMesh.updateMatrixWorld(true);
      matrixBtoA.copy(sourceMesh.matrixWorld).invert().multiply(targetMesh.matrixWorld);
    }
    nonIndexedB.applyMatrix4(matrixBtoA);

    const bMeshInA = new THREE.Mesh(nonIndexedB, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    bMeshInA.updateMatrixWorld(true);
    const aMesh = new THREE.Mesh(nonIndexedA, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    aMesh.updateMatrixWorld(true);

    const boxA = new THREE.Box3().setFromObject(aMesh);
    const boxB = new THREE.Box3().setFromObject(bMeshInA);

    // Early exit if bounding boxes do not intersect
    if (!boxA.intersectsBox(boxB)) {
      if (config.operation === 'subtract') return geometryA;
      if (config.operation === 'intersect') return geometryA;
    }

    const raycaster = new THREE.Raycaster();
    const rayDir = new THREE.Vector3(0.577, 0.577, 0.577).normalize();

    // Fast-path: point containment checked against box prior to raycasting
    const isPointInsideB = (pt: THREE.Vector3): boolean => {
      if (!boxB.containsPoint(pt)) return false;
      raycaster.set(pt, rayDir);
      const hits = raycaster.intersectObject(bMeshInA, false);
      return hits.length % 2 === 1;
    };

    const isPointInsideA = (pt: THREE.Vector3): boolean => {
      if (!boxA.containsPoint(pt)) return false;
      raycaster.set(pt, rayDir);
      const hits = raycaster.intersectObject(aMesh, false);
      return hits.length % 2 === 1;
    };

    const posA = nonIndexedA.getAttribute('position') as THREE.BufferAttribute;
    const posB = nonIndexedB.getAttribute('position') as THREE.BufferAttribute;

    const centroid = new THREE.Vector3();
    const v0 = new THREE.Vector3();
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();

    const resultTriangles: number[] = [];

    const appendTriangle = (
      attr: THREE.BufferAttribute,
      i0: number,
      i1: number,
      i2: number,
      reverse = false
    ) => {
      const idxs = reverse ? [i0, i2, i1] : [i0, i1, i2];
      for (const idx of idxs) {
        resultTriangles.push(attr.getX(idx), attr.getY(idx), attr.getZ(idx));
      }
    };

    // Filter A triangles
    const countA = posA.count;
    for (let i = 0; i < countA; i += 3) {
      v0.fromBufferAttribute(posA, i);
      v1.fromBufferAttribute(posA, i + 1);
      v2.fromBufferAttribute(posA, i + 2);
      centroid.set(0, 0, 0).add(v0).add(v1).add(v2).divideScalar(3);

      const insideB = isPointInsideB(centroid);

      if (config.operation === 'union' && !insideB) {
        appendTriangle(posA, i, i + 1, i + 2);
      } else if (config.operation === 'subtract' && !insideB) {
        appendTriangle(posA, i, i + 1, i + 2);
      } else if (config.operation === 'intersect' && insideB) {
        appendTriangle(posA, i, i + 1, i + 2);
      }
    }

    // Filter B triangles
    const countB = posB.count;
    for (let i = 0; i < countB; i += 3) {
      v0.fromBufferAttribute(posB, i);
      v1.fromBufferAttribute(posB, i + 1);
      v2.fromBufferAttribute(posB, i + 2);
      centroid.set(0, 0, 0).add(v0).add(v1).add(v2).divideScalar(3);

      const insideA = isPointInsideA(centroid);

      if (config.operation === 'union' && !insideA) {
        appendTriangle(posB, i, i + 1, i + 2);
      } else if (config.operation === 'subtract' && insideA) {
        appendTriangle(posB, i, i + 1, i + 2, true); // Invert winding for subtract cavity
      } else if (config.operation === 'intersect' && insideA) {
        appendTriangle(posB, i, i + 1, i + 2);
      }
    }

    if (resultTriangles.length === 0) {
      return geometryA;
    }

    const outputGeom = new THREE.BufferGeometry();
    outputGeom.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(resultTriangles), 3)
    );
    outputGeom.computeVertexNormals();

    return outputGeom;
  }
}
