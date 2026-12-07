import * as THREE from 'three';

/**
 * Blueprint-style visual bounding box gizmo with 8 corner square handles
 * and 6 face-center square handles matching Spline Blueprint Screenshot 2026-10-12 211751.
 */
export class BlueprintBoundingGizmo extends THREE.Group {
  private lineMesh: THREE.LineSegments;
  private handles: THREE.Mesh[] = [];
  private target: THREE.Object3D | null = null;
  private readonly handleSize = 0.08;

  constructor() {
    super();
    this.name = '__blueprint_bounding_gizmo__';

    // 12 edges for bounding box
    const lineIndices = new Uint16Array([
      0, 1, 1, 2, 2, 3, 3, 0, // bottom rectangle
      4, 5, 5, 6, 6, 7, 7, 4, // top rectangle
      0, 4, 1, 5, 2, 6, 3, 7, // vertical edges
    ]);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
    lineGeo.setIndex(new THREE.BufferAttribute(lineIndices, 1));

    const lineMat = new THREE.LineBasicMaterial({
      color: 0x94a3b8,
      linewidth: 1,
      transparent: true,
      opacity: 0.85,
    });
    this.lineMesh = new THREE.LineSegments(lineGeo, lineMat);
    this.add(this.lineMesh);

    // 8 corner handles + 6 face handles = 14 handle boxes
    const boxGeo = new THREE.BoxGeometry(this.handleSize, this.handleSize, this.handleSize);
    const boxMat = new THREE.MeshBasicMaterial({ color: 0x64748b });

    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(boxGeo, boxMat);
      mesh.visible = false;
      this.handles.push(mesh);
      this.add(mesh);
    }
  }

  /**
   * Attaches gizmo to target 3D object and updates bounds.
   */
  public attachToTarget(object: THREE.Object3D): this {
    this.target = object;
    this.visible = true;
    this.update();
    return this;
  }

  /**
   * Detaches gizmo from active object.
   */
  public detachTarget(): void {
    this.target = null;
    this.visible = false;
  }

  /**
   * Recalculates bounding box corners and updates handles in world coordinates.
   */
  public update(): void {
    if (!this.target) {
      this.visible = false;
      return;
    }

    const box = new THREE.Box3().setFromObject(this.target);
    if (box.isEmpty()) return;

    const min = box.min;
    const max = box.max;
    const midX = (min.x + max.x) * 0.5;
    const midY = (min.y + max.y) * 0.5;
    const midZ = (min.z + max.z) * 0.5;

    // 8 corners
    const positions = [
      min.x, min.y, min.z, // 0
      max.x, min.y, min.z, // 1
      max.x, min.y, max.z, // 2
      min.x, min.y, max.z, // 3
      min.x, max.y, min.z, // 4
      max.x, max.y, min.z, // 5
      max.x, max.y, max.z, // 6
      min.x, max.y, max.z, // 7
    ];

    const posAttr = this.lineMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < positions.length; i++) {
      posAttr.array[i] = positions[i];
    }
    posAttr.needsUpdate = true;

    // Position 8 corner handles
    for (let i = 0; i < 8; i++) {
      const handle = this.handles[i];
      handle.position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      handle.visible = true;
    }

    // 6 face center handles
    const faceCenters = [
      [midX, min.y, midZ], // bottom
      [midX, max.y, midZ], // top
      [min.x, midY, midZ], // left
      [max.x, midY, midZ], // right
      [midX, midY, min.z], // back
      [midX, midY, max.z], // front
    ];

    for (let i = 0; i < 6; i++) {
      const handle = this.handles[8 + i];
      const fc = faceCenters[i];
      handle.position.set(fc[0], fc[1], fc[2]);
      handle.visible = true;
    }
  }

  public dispose(): void {
    this.lineMesh.geometry.dispose();
    (this.lineMesh.material as THREE.Material).dispose();
    if (this.handles[0]) {
      this.handles[0].geometry.dispose();
      (this.handles[0].material as THREE.Material).dispose();
    }
  }
}
