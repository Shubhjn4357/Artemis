import * as THREE from 'three';
import { LightConfig } from './types';

/**
 * Manages Three.js light instances, shadow parameters, and visual helpers.
 */
export class LightManager {
  private lightObjects: Map<string, THREE.Light> = new Map();
  private lightHelpers: Map<string, THREE.Object3D> = new Map();

  public setLights(scene: THREE.Scene, lights: LightConfig[]): void {
    for (const helper of this.lightHelpers.values()) {
      scene.remove(helper);
    }
    this.lightHelpers.clear();

    for (const light of this.lightObjects.values()) {
      scene.remove(light);
      light.dispose();
    }
    this.lightObjects.clear();

    // Ensure baseline soft ambient illumination so unlit object faces are never 100% black
    const hasAmbient = lights.some((item) => item.type === 'ambient');
    if (!hasAmbient) {
      const autoAmb = new THREE.AmbientLight(0xffffff, 0.75);
      autoAmb.name = '__auto_ambient__';
      scene.add(autoAmb);
      this.lightObjects.set('__auto_ambient__', autoAmb);
    }

    for (const item of lights) {
      let light: THREE.Light;
      const color = new THREE.Color(item.color);

      switch (item.type) {
        case 'ambient':
          light = new THREE.AmbientLight(color, item.intensity);
          break;

        case 'directional': {
          const dirLight = new THREE.DirectionalLight(color, item.intensity);
          if (item.position) dirLight.position.set(...item.position);
          if (item.castShadow ?? true) {
            dirLight.castShadow = true;
            dirLight.shadow.mapSize.width = 2048;
            dirLight.shadow.mapSize.height = 2048;
            dirLight.shadow.camera.near = 0.5;
            dirLight.shadow.camera.far = 50;
            dirLight.shadow.camera.left = -12;
            dirLight.shadow.camera.right = 12;
            dirLight.shadow.camera.top = 12;
            dirLight.shadow.camera.bottom = -12;
            dirLight.shadow.bias = -0.00005;
            dirLight.shadow.normalBias = 0.03;
            dirLight.shadow.radius = 2.0;
          }
          const helper = new THREE.DirectionalLightHelper(dirLight, 0.8, 0xfbbf24);
          scene.add(helper);
          this.lightHelpers.set(item.id, helper);
          light = dirLight;
          break;
        }

        case 'point': {
          const ptLight = new THREE.PointLight(color, item.intensity, 30);
          if (item.position) ptLight.position.set(...item.position);
          if (item.castShadow ?? true) {
            ptLight.castShadow = true;
            ptLight.shadow.mapSize.width = 1024;
            ptLight.shadow.mapSize.height = 1024;
            ptLight.shadow.bias = -0.0001;
            ptLight.shadow.normalBias = 0.02;
          }
          const helper = new THREE.PointLightHelper(ptLight, 0.4, 0xfbbf24);
          scene.add(helper);
          this.lightHelpers.set(item.id, helper);
          light = ptLight;
          break;
        }

        case 'spot': {
          const spotLight = new THREE.SpotLight(color, item.intensity);
          if (item.position) spotLight.position.set(...item.position);
          if (item.castShadow ?? true) {
            spotLight.castShadow = true;
            spotLight.shadow.mapSize.width = 2048;
            spotLight.shadow.mapSize.height = 2048;
            spotLight.shadow.camera.near = 0.5;
            spotLight.shadow.camera.far = 40;
            spotLight.shadow.bias = -0.00005;
            spotLight.shadow.normalBias = 0.03;
            spotLight.shadow.radius = 2.0;
          }
          const helper = new THREE.SpotLightHelper(spotLight, 0xfbbf24);
          scene.add(helper);
          this.lightHelpers.set(item.id, helper);
          light = spotLight;
          break;
        }
      }

      light.name = item.id;
      scene.add(light);
      this.lightObjects.set(item.id, light);
    }
  }

  public setHelpersVisible(visible: boolean): void {
    for (const helper of this.lightHelpers.values()) {
      helper.visible = visible;
    }
  }

  public getHelpers(): THREE.Object3D[] {
    return Array.from(this.lightHelpers.values());
  }

  public getLight(id: string): THREE.Light | undefined {
    return this.lightObjects.get(id);
  }

  public dispose(scene: THREE.Scene): void {
    for (const helper of this.lightHelpers.values()) {
      scene.remove(helper);
    }
    this.lightHelpers.clear();

    for (const light of this.lightObjects.values()) {
      scene.remove(light);
      light.dispose();
    }
    this.lightObjects.clear();
  }
}
