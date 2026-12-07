import * as THREE from 'three';
import { StudioAnimator } from './animation';
import { EnvironmentSimulator } from './environmentSimulator';
import { GeometryFactory } from './geometry-factory';
import { LightManager } from './lightManager';
import { MaterialBuilder } from './materials';
import { ModifierPipeline, MeshModifier } from './modifiers';
import { StudioPhysicsAdapter } from './physicsAdapter';
import { StudioRenderer } from './render';
import { ShaderMaterialBuilder } from './shaders/shaderMaterialBuilder';
import { ViewportShadingManager } from './shadingModes';
import { exportSceneConfig } from './sceneExporter';
import { raycastScene } from './sceneRaycaster';
import { updateMeshTransform, updateMeshMaterial } from './meshMutationHandler';
import { PostProcessingPipeline } from './shaders';
import {
  EnvironmentConfig, GeometryParams, LightConfig, MaterialConfig,
  ObjectPhysicsConfig, PostProcessingConfig, SceneObjectConfig, StudioSceneConfig, Vec3,
  ViewportShadingMode,
} from './types';

/**
 * Core 3D engine orchestrator for building, animating, and rendering 3D scenes.
 */
export class StudioEngine {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: StudioRenderer;
  public animator = new StudioAnimator();
  public physics = new StudioPhysicsAdapter();

  private meshMap = new Map<string, THREE.Mesh>();
  private objectConfigs = new Map<string, SceneObjectConfig>();
  private lightManager = new LightManager();
  private envSimulator = new EnvironmentSimulator();
  private shadingManager = new ViewportShadingManager();
  private pipeline?: PostProcessingPipeline;
  private currentEnv: EnvironmentConfig | null = null;
  public gridHelper: THREE.GridHelper | null = null;
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  public isPlaying = true;
  private playbackTime = 0;

  constructor(public container: HTMLElement, config?: Partial<StudioSceneConfig>) {
    this.scene = new THREE.Scene();
    const aspect = container.clientWidth / Math.max(container.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(config?.camera?.fov ?? 50, aspect, 0.1, 1000);
    const camPos = config?.camera?.position ?? [0, 3, 7];
    this.camera.position.set(camPos[0], camPos[1], camPos[2]);
    this.camera.lookAt(new THREE.Vector3(...(config?.camera?.target ?? [0, 0, 0])));

    this.renderer = new StudioRenderer(container, {
      shadows: config?.environment?.shadows ?? true,
    });

    this.renderer.onResize((width, height) => {
      this.camera.aspect = width / Math.max(height, 1);
      this.camera.updateProjectionMatrix();
      if (this.currentEnv) this.envSimulator.resize(width, height, this.scene, this.currentEnv);
      if (this.pipeline) this.pipeline.setSize(width, height);
      this.requestRender(3);
    });

    if (config?.environment) this.setEnvironment(config.environment);
    if (config?.lights) this.setLights(config.lights);
    if (config?.objects) {
      for (const obj of config.objects) this.addMesh(obj);
    }

    this.renderer.onBeforeRender((delta) => {
      if (this.isPlaying) {
        this.playbackTime += delta;
        ShaderMaterialBuilder.updateTime(this.playbackTime);
        this.physics.step(delta, this.meshMap, this.objectConfigs);

        for (const [id, mesh] of this.meshMap.entries()) {
          const cfg = this.objectConfigs.get(id);
          if (cfg && cfg.animations.length > 0) {
            this.animator.updateObject(id, mesh, cfg.animations, this.playbackTime);
          }
        }
      }
    });

    this.renderer.start(() => {
      if (this.pipeline?.active) this.pipeline.render();
      else this.renderer.renderer.render(this.scene, this.camera);
    });
  }

  public requestRender(frames = 5): void {
    this.renderer.requestRender(frames);
  }

  public setShadingMode(mode: ViewportShadingMode): void {
    this.shadingManager.setMode(mode, this.meshMap, this.objectConfigs);
    this.requestRender(5);
  }

  public addMesh(config: SceneObjectConfig): THREE.Mesh {
    this.removeMesh(config.id);
    const baseGeom = GeometryFactory.create(config.type, config.geometry);
    const geometry = ModifierPipeline.apply(baseGeom, config.modifiers, { getMeshById: (mid) => this.meshMap.get(mid) });
    const mesh = new THREE.Mesh(geometry, MaterialBuilder.create(config.material));

    mesh.name = config.id;
    mesh.position.set(...config.position);
    mesh.rotation.set(...config.rotation);
    mesh.scale.set(...config.scale);
    mesh.visible = config.visible;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    this.shadingManager.applyToMesh(mesh, config);
    this.scene.add(mesh);
    this.meshMap.set(config.id, mesh);
    this.objectConfigs.set(config.id, { ...config });
    this.animator.registerBaseTransform(config.id, mesh);
    this.physics.registerObject(config);
    this.requestRender(5);
    return mesh;
  }

  public removeMesh(id: string): void {
    const mesh = this.meshMap.get(id);
    if (!mesh) return;
    this.scene.remove(mesh);
    mesh.geometry.dispose();
    if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
    else mesh.material.dispose();
    this.meshMap.delete(id);
    this.objectConfigs.delete(id);
    this.animator.unregisterObject(id);
    this.physics.unregisterObject(id);
    this.requestRender(5);
  }

  public updateTransform(id: string, pos?: Vec3, rot?: Vec3, scale?: Vec3): void {
    updateMeshTransform(this.meshMap, this.objectConfigs, this.animator, this.physics, id, pos, rot, scale);
    this.requestRender(5);
  }

  public updatePhysics(id: string, config: ObjectPhysicsConfig): void {
    const cfg = this.objectConfigs.get(id);
    if (!cfg) return;
    cfg.physics = { ...config };
    this.physics.updatePhysicsConfig(id, cfg.physics, cfg.scale);
    this.requestRender(3);
  }

  public applyImpulse(id: string, impulse: Vec3): void {
    this.physics.applyImpulse(id, impulse);
    this.requestRender(10);
  }

  public updateVisibility(id: string, visible: boolean): void {
    const mesh = this.meshMap.get(id);
    const cfg = this.objectConfigs.get(id);
    if (!mesh || !cfg) return;
    mesh.visible = visible;
    cfg.visible = visible;
    this.requestRender(5);
  }

  public updateMaterial(id: string, matConfig: MaterialConfig): void {
    updateMeshMaterial(this.meshMap, this.objectConfigs, this.shadingManager, id, matConfig);
    this.requestRender(5);
  }

  private rebuildGeometry(id: string): void {
    const mesh = this.meshMap.get(id);
    const cfg = this.objectConfigs.get(id);
    if (!mesh || !cfg) return;
    mesh.geometry.dispose();
    const base = GeometryFactory.create(cfg.type, cfg.geometry);
    mesh.geometry = ModifierPipeline.apply(base, cfg.modifiers, {
      sourceMesh: mesh,
      getMeshById: (mid) => this.meshMap.get(mid),
    });
    this.requestRender(5);
  }

  public updateGeometry(id: string, params: GeometryParams): void {
    const cfg = this.objectConfigs.get(id);
    if (!cfg) return;
    if (JSON.stringify(cfg.geometry) === JSON.stringify({ ...cfg.geometry, ...params })) return;
    cfg.geometry = { ...cfg.geometry, ...params };
    this.rebuildGeometry(id);
  }

  public updateModifiers(id: string, modifiers: MeshModifier[]): void {
    const cfg = this.objectConfigs.get(id);
    if (!cfg) return;
    if (JSON.stringify(cfg.modifiers || []) === JSON.stringify(modifiers || [])) return;
    cfg.modifiers = [...modifiers];
    this.rebuildGeometry(id);
  }

  public updateAnimations(id: string, animations: SceneObjectConfig['animations']): void {
    const cfg = this.objectConfigs.get(id);
    const mesh = this.meshMap.get(id);
    if (!cfg || !mesh) return;
    cfg.animations = [...animations];
    this.animator.resetTransform(id, mesh);
    this.requestRender(5);
  }

  public scrubAnimation(timeInSeconds: number): void {
    this.playbackTime = timeInSeconds;
    ShaderMaterialBuilder.updateTime(timeInSeconds);
    for (const [id, mesh] of this.meshMap.entries()) {
      const cfg = this.objectConfigs.get(id);
      if (cfg && cfg.animations.length > 0) {
        this.animator.updateObject(id, mesh, cfg.animations, timeInSeconds);
      }
    }
    this.requestRender(5);
  }

  public setEnvironment(env: EnvironmentConfig): void {
    this.currentEnv = env;
    this.envSimulator.apply(this.scene, this.renderer.renderer, env, this.container.clientWidth || 1024, this.container.clientHeight || 512);
    if (this.gridHelper) { this.scene.remove(this.gridHelper); this.gridHelper.dispose(); this.gridHelper = null; }
    if (env.gridVisible) {
      this.gridHelper = new THREE.GridHelper(20, 20, env.gridColor || 0x222233, env.gridColor || 0x181824);
      this.gridHelper.position.y = -0.01;
      this.scene.add(this.gridHelper);
    }
    if (env.postProcessing) this.updatePostProcessing(env.postProcessing);
    this.requestRender(5);
  }

  public updatePostProcessing(config?: PostProcessingConfig): void {
    if (!this.pipeline) {
      this.pipeline = new PostProcessingPipeline(
        this.renderer.renderer, this.scene, this.camera,
        this.container.clientWidth || 800, this.container.clientHeight || 600
      );
    }
    this.pipeline.updateConfig(config);
    this.requestRender(5);
  }

  public resize(width?: number, height?: number): void {
    const w = width ?? this.container.clientWidth; const h = height ?? this.container.clientHeight;
    if (w > 0 && h > 0) {
      this.renderer.resize(w, h);
      if (this.pipeline) this.pipeline.setSize(w, h);
    }
  }

  public setLights(lights: LightConfig[]): void {
    this.lightManager.setLights(this.scene, lights);
    this.requestRender(5);
  }

  public setHelpersVisible(visible: boolean): void {
    this.lightManager.setHelpersVisible(visible);
    if (this.gridHelper) this.gridHelper.visible = visible;
    this.requestRender(3);
  }

  public getObject(id: string): THREE.Object3D | null {
    return this.meshMap.get(id) || this.lightManager.getLight(id) || null;
  }

  public raycast(clientX: number, clientY: number): string | null {
    return raycastScene(clientX, clientY, this.container, this.camera, this.raycaster, this.mouse, this.meshMap, this.lightManager);
  }

  public exportConfig(): StudioSceneConfig {
    return exportSceneConfig(this.scene, this.camera, this.gridHelper, this.renderer.renderer, this.objectConfigs);
  }

  public getMesh(id: string): THREE.Mesh | undefined { return this.meshMap.get(id); }
  public getAllMeshIds(): string[] { return Array.from(this.meshMap.keys()); }

  public destroy(): void {
    for (const id of Array.from(this.meshMap.keys())) this.removeMesh(id);
    this.shadingManager.dispose();
    this.lightManager.dispose(this.scene);
    if (this.gridHelper) { this.scene.remove(this.gridHelper); this.gridHelper.dispose(); this.gridHelper = null; }
    this.envSimulator.dispose();
    this.pipeline?.dispose();
    this.renderer.dispose();
  }
}
