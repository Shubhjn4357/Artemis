import * as THREE from 'three';
import { GLTFExporter } from 'three-stdlib';

export interface GLTFExportOptions {
  binary?: boolean;
  embedImages?: boolean;
  truncateDrawRange?: boolean;
}

/**
 * Exports a Three.js scene graph to binary .glb or JSON .gltf
 */
export async function exportSceneToGLTF(
  scene: THREE.Scene,
  options: GLTFExportOptions = { binary: true }
): Promise<Blob> {
  const exporter = new GLTFExporter();
  const binary = options.binary ?? true;

  // Clone scene to filter out helpers (grid, gizmo, box helpers)
  const exportRoot = new THREE.Group();
  scene.traverse((child) => {
    if (child instanceof THREE.Mesh && !child.name.startsWith('helper') && !child.name.startsWith('grid')) {
      const clone = child.clone();
      exportRoot.add(clone);
    }
  });

  return new Promise<Blob>((resolve, reject) => {
    exporter.parse(
      exportRoot,
      (gltf) => {
        if (gltf instanceof ArrayBuffer) {
          resolve(new Blob([gltf], { type: 'model/gltf-binary' }));
        } else {
          const jsonStr = JSON.stringify(gltf, null, 2);
          resolve(new Blob([jsonStr], { type: 'application/json' }));
        }
      },
      (error) => {
        reject(error);
      },
      {
        binary,
        embedImages: options.embedImages ?? true,
        truncateDrawRange: options.truncateDrawRange ?? true,
      }
    );
  });
}

/**
 * Downloads the exported .glb or .gltf directly to client machine
 */
export async function downloadGLTFScene(
  scene: THREE.Scene,
  filename = 'Studio3D_Export',
  binary = true
): Promise<void> {
  const blob = await exportSceneToGLTF(scene, { binary });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.${binary ? 'glb' : 'gltf'}`;
  a.click();
  URL.revokeObjectURL(url);
}
