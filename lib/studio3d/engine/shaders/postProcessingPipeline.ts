import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';
import { SAOPass } from 'three/examples/jsm/postprocessing/SAOPass.js';
import { PostProcessingConfig } from '../types';

/**
 * High-performance Post-Processing pipeline wrapping Three.js EffectComposer.
 * Manages Bloom, Vignette, and Ambient Occlusion (SAO) with dynamic parameter toggling.
 */
export class PostProcessingPipeline {
  public composer: EffectComposer;
  private renderPass: RenderPass;
  private bloomPass: UnrealBloomPass;
  private vignettePass: ShaderPass;
  private saoPass: SAOPass;
  private isEnabled: boolean = false;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number
  ) {
    this.composer = new EffectComposer(renderer);

    // Primary scene pass
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    // Unreal Bloom Pass
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      1.2,
      0.4,
      0.85
    );
    this.bloomPass.enabled = false;
    this.composer.addPass(this.bloomPass);

    // Ambient Occlusion Pass
    this.saoPass = new SAOPass(scene, camera, new THREE.Vector2(width, height));
    this.saoPass.params.saoIntensity = 0.15;
    this.saoPass.params.saoScale = 1.0;
    this.saoPass.params.saoKernelRadius = 50;
    this.saoPass.enabled = false;
    this.composer.addPass(this.saoPass);

    // Vignette Pass
    this.vignettePass = new ShaderPass(VignetteShader);
    this.vignettePass.uniforms['offset'].value = 1.0;
    this.vignettePass.uniforms['darkness'].value = 1.1;
    this.vignettePass.enabled = false;
    this.composer.addPass(this.vignettePass);
  }

  /**
   * Applies post-processing configuration updates in real-time
   */
  public updateConfig(config?: PostProcessingConfig): void {
    const bloomActive = !!config?.bloom;
    const vignetteActive = !!config?.vignette;
    const isGloballyActive = !!config && config.enabled !== false && (bloomActive || vignetteActive);

    if (!isGloballyActive) {
      this.isEnabled = false;
      this.bloomPass.enabled = false;
      this.saoPass.enabled = false;
      this.vignettePass.enabled = false;
      return;
    }

    this.isEnabled = true;

    // Bloom controls
    this.bloomPass.enabled = bloomActive;
    this.bloomPass.strength = config?.bloomIntensity ?? 1.2;
    this.bloomPass.radius = config?.bloomRadius ?? 0.4;
    this.bloomPass.threshold = config?.bloomThreshold ?? 0.85;

    // SAO kept disabled in direct composer chain to prevent raw depth/AO mask override
    this.saoPass.enabled = false;

    // Vignette controls (clamped to 0.0 - 1.0 to prevent negative color inversion artifacts)
    this.vignettePass.enabled = vignetteActive;
    if (this.vignettePass.uniforms['darkness']) {
      const rawDarkness = config?.vignetteDarkness ?? 0.8;
      this.vignettePass.uniforms['darkness'].value = Math.max(0.0, Math.min(1.0, rawDarkness));
    }
    if (this.vignettePass.uniforms['offset']) {
      this.vignettePass.uniforms['offset'].value = Math.max(0.1, config?.vignetteOffset ?? 1.1);
    }

    // Crucial: assign renderToScreen dynamically to the last enabled pass in composer
    const passes = [this.renderPass, this.bloomPass, this.vignettePass];
    passes.forEach((p) => { p.renderToScreen = false; });
    const activePasses = passes.filter((p) => p.enabled);
    if (activePasses.length > 0) {
      activePasses[activePasses.length - 1].renderToScreen = true;
    }
  }

  /**
   * Updates screen dimensions on resize
   */
  public setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
    this.saoPass.setSize(width, height);
  }

  /**
   * Returns whether post-processing pipeline is currently active
   */
  public get active(): boolean {
    return this.isEnabled;
  }

  /**
   * Executes the post-processing render pass pipeline
   */
  public render(): void {
    this.composer.render();
  }

  /**
   * Releases allocated resources
   */
  public dispose(): void {
    this.composer.passes.forEach((p) => {
      if ('dispose' in p && typeof (p as { dispose: () => void }).dispose === 'function') {
        (p as { dispose: () => void }).dispose();
      }
    });
  }
}
