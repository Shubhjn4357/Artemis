import * as THREE from 'three';

/**
 * Visual 2D on-surface bounding frame gizmo with 4 corner anchor handles
 * specifically designed for text decals and 3D typography projection,
 * matching Blueprint Screenshot 2026-10-12 212003.png.
 */
export class TextDecalAnchorGizmo extends THREE.Group {
  private lineMesh: THREE.LineSegments;
  private handles: THREE.Mesh[] = [];
  private target: THREE.Object3D | null = null;
  private readonly handleSize = 0.06;
  private lineGeo: THREE.BufferGeometry;
  private lineMat: THREE.LineBasicMaterial;
  private boxGeo: THREE.BoxGeometry;
  private boxMat: THREE.MeshBasicMaterial;

  constructor() {
    super();
    this.name = '__text_decal_anchor_gizmo__';

    // 4 edges forming rectangular boundary loop (8 vertices)
    const lineIndices = new Uint16Array([
      0, 1, 1, 2, 2, 3, 3, 0,
    ]);
    this.lineGeo = new THREE.BufferGeometry();
    this.lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
    this.lineGeo.setIndex(new THREE.BufferAttribute(lineIndices, 1));

    this.lineMat = new THREE.LineBasicMaterial({
      color: 0x94a3b8,
      linewidth: 1,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    this.lineMesh = new THREE.LineSegments(this.lineGeo, this.lineMat);
    this.lineMesh.renderOrder = 999;
    this.add(this.lineMesh);

    // 4 corner anchor handles (Top-Left, Top-Right, Bottom-Right, Bottom-Left)
    this.boxGeo = new THREE.BoxGeometry(this.handleSize, this.handleSize, 0.01);
    this.boxMat = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      depthTest: false,
    });

    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(this.boxGeo, this.boxMat);
      mesh.renderOrder = 1000;
      mesh.visible = false;
      this.handles.push(mesh);
      this.add(mesh);
    }
  }

  /**
   * Attaches gizmo to target 3D text object and updates bounds.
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
   * Recalculates bounding box corners and updates handles.
   */
  public update(): void {
    if (!this.target) {
      this.visible = false;
      return;
    }

    const mesh = this.target as THREE.Mesh;
    if (!mesh.geometry) {
      this.visible = false;
      return;
    }

    if (!mesh.geometry.boundingBox) {
      mesh.geometry.computeBoundingBox();
    }
    const bbox = mesh.geometry.boundingBox;
    if (!bbox) return;

    // Apply target's transform to this group
    this.target.updateWorldMatrix(true, false);
    this.matrix.copy(this.target.matrixWorld);
    this.matrixAutoUpdate = false;

    const padX = Math.max(0.04, (bbox.max.x - bbox.min.x) * 0.04);
    const padY = Math.max(0.04, (bbox.max.y - bbox.min.y) * 0.04);
    const zOffset = bbox.max.z + 0.005;

    const minX = bbox.min.x - padX;
    const maxX = bbox.max.x + padX;
    const minY = bbox.min.y - padY;
    const maxY = bbox.max.y + padY;

    // 4 corners: 0=TL, 1=TR, 2=BR, 3=BL
    const positions = [
      minX, maxY, zOffset, // 0: Top-Left
      maxX, maxY, zOffset, // 1: Top-Right
      maxX, minY, zOffset, // 2: Bottom-Right
      minX, minY, zOffset, // 3: Bottom-Left
    ];

    const posAttr = this.lineGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < positions.length; i++) {
      posAttr.array[i] = positions[i];
    }
    posAttr.needsUpdate = true;

    // Update 4 corner anchor positions
    const cornerCoords = [
      [minX, maxY, zOffset],
      [maxX, maxY, zOffset],
      [maxX, minY, zOffset],
      [minX, minY, zOffset],
    ];

    for (let i = 0; i < 4; i++) {
      const handle = this.handles[i];
      handle.position.set(cornerCoords[i][0], cornerCoords[i][1], cornerCoords[i][2]);
      handle.visible = true;
    }
  }

  /**
   * Frees allocated geometry and material resources.
   */
  public dispose(): void {
    this.lineGeo.dispose();
    this.lineMat.dispose();
    this.boxGeo.dispose();
    this.boxMat.dispose();
  }
}
