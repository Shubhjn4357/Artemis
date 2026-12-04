import { StudioSceneConfig } from './types';

/**
 * Embed Code Generators: produces copy-paste ready code snippets
 * for React, Vanilla HTML/JS, and JSON Scene specifications.
 */
export class EmbedCodeGenerator {
  /**
   * Generates a self-contained React component with StudioEngine
   */
  public static toReact(config: StudioSceneConfig): string {
    const configStr = JSON.stringify(config, null, 2);
    return `'use client';

import React, { useEffect, useRef } from 'react';
import { StudioEngine } from '@Studio/engine';

export default function Embedded3DScene() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const sceneConfig = ${configStr};
    const engine = new StudioEngine(containerRef.current, sceneConfig);

    return () => {
      engine.destroy();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '500px',
        position: 'relative',
        borderRadius: '16px',
        overflow: 'hidden',
        background: '${config.environment.background}',
      }}
    />
  );
}
`;
  }

  /**
   * Generates a zero-dependency standalone HTML + Three.js page
   */
  public static toVanillaHTML(config: StudioSceneConfig): string {
    const serialized = JSON.stringify(config);
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${config.name || '3D Studio Embed'}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body, html { width: 100%; height: 100%; overflow: hidden; background: ${config.environment.background}; }
    #canvas-container { width: 100%; height: 100%; }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <div id="canvas-container"></div>
  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

    const cfg = ${serialized};
    const container = document.getElementById('canvas-container');
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(cfg.environment.background);

    const camera = new THREE.PerspectiveCamera(cfg.camera.fov || 50, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(...cfg.camera.position);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    if (cfg.environment.shadows) renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    // Lights
    (cfg.lights || []).forEach(l => {
      let light;
      if (l.type === 'ambient') light = new THREE.AmbientLight(l.color, l.intensity);
      else if (l.type === 'directional') {
        light = new THREE.DirectionalLight(l.color, l.intensity);
        if (l.position) light.position.set(...l.position);
      } else if (l.type === 'point') {
        light = new THREE.PointLight(l.color, l.intensity);
        if (l.position) light.position.set(...l.position);
      }
      if (light) scene.add(light);
    });

    // Mesh Loader
    const animatedMeshes = [];
    (cfg.objects || []).forEach(obj => {
      let geom;
      if (obj.type === 'box') geom = new THREE.BoxGeometry(obj.geometry.width || 1, obj.geometry.height || 1, obj.geometry.depth || 1);
      else if (obj.type === 'sphere') geom = new THREE.SphereGeometry(obj.geometry.radius || 0.75, 32, 24);
      else if (obj.type === 'torus') geom = new THREE.TorusGeometry(obj.geometry.radius || 0.8, obj.geometry.tubeRadius || 0.25, 24, 48);
      else geom = new THREE.BoxGeometry(1, 1, 1);

      const mat = new THREE.MeshStandardMaterial({
        color: obj.material.color || '#6366f1',
        metalness: obj.material.metalness ?? 0.2,
        roughness: obj.material.roughness ?? 0.4,
        wireframe: !!obj.material.wireframe
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(...obj.position);
      mesh.rotation.set(...obj.rotation);
      mesh.scale.set(...obj.scale);
      scene.add(mesh);
      if (obj.animations && obj.animations.length > 0) {
        animatedMeshes.push({ mesh, basePos: mesh.position.clone(), baseRot: mesh.rotation.clone(), anims: obj.animations });
      }
    });

    let time = 0;
    function animate() {
      requestAnimationFrame(animate);
      time += 0.016;
      controls.update();

      animatedMeshes.forEach(item => {
        item.anims.forEach(anim => {
          if (!anim.enabled) return;
          const omega = time * (anim.speed || 1) * Math.PI * 2;
          if (anim.type === 'spin') {
            if (anim.axis === 'y') item.mesh.rotation.y += (anim.speed || 1) * 0.03;
            if (anim.axis === 'x') item.mesh.rotation.x += (anim.speed || 1) * 0.03;
          } else if (anim.type === 'float') {
            item.mesh.position.y = item.basePos.y + Math.sin(omega) * (anim.distance || 0.5);
          }
        });
      });

      renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  </script>
</body>
</html>
`;
  }

  /**
   * Generates formatted JSON scene file
   */
  public static toJSON(config: StudioSceneConfig): string {
    return JSON.stringify(config, null, 2);
  }
}
