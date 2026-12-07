import * as THREE from 'three';
import { PerformanceOptimizer } from './performanceOptimizer';

export interface RenderStats {
  fps: number;
  drawCalls: number;
  triangles: number;
  textures: number;
}

/**
 * High-performance, lightweight rendering manager wrapping WebGLRenderer.
 * Manages frame loop, resize observers, DPR scaling, and resource cleanup.
 */
export class StudioRenderer {
  public renderer: THREE.WebGLRenderer;
  public optimizer: PerformanceOptimizer;
  public isPlaying: boolean = true;
  private animationFrameId: number | null = null;
  private isRunning: boolean = false;
  private resizeObserver: ResizeObserver | null = null;
  private lastTime: number = 0;
  private frameCount: number = 0;
  private fps: number = 60;
  private renderCallbacks: Array<(delta: number, time: number) => void> = [];
  private afterRenderCallbacks: Array<(renderer: THREE.WebGLRenderer, delta: number) => void> = [];

  constructor(
    public container: HTMLElement,
    options?: { antialias?: boolean; alpha?: boolean; shadows?: boolean }
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: options?.antialias ?? true,
      alpha: options?.alpha ?? true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });

    this.optimizer = new PerformanceOptimizer(this.renderer, { enableAdaptiveDPR: true });

    this.renderer.autoClear = true;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    if (options?.shadows ?? true) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }

    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);
    this.setupResizeObserver();
  }

  private resizeCallbacks: Array<(width: number, height: number) => void> = [];

  /**
   * Automatically monitors container bounds and resizes the WebGL viewport
   */
  private setupResizeObserver(): void {
    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          this.resize(width, height);
        }
      }
    });
    this.resizeObserver.observe(this.container);
  }

  /**
   * Resizes viewport canvas and notifies subscribers
   */
  public resize(width: number, height: number): void {
    this.renderer.setSize(width, height, true);
    this.optimizer.markDirty(3);
    for (const callback of this.resizeCallbacks) {
      callback(width, height);
    }
  }

  /**
   * Immediately schedules one or more dirty render frames for live reactivity
   */
  public requestRender(frames = 5): void {
    this.optimizer.markDirty(frames);
  }

  /**
   * Subscribes to viewport resize changes
   */
  public onResize(callback: (width: number, height: number) => void): () => void {
    this.resizeCallbacks.push(callback);
    return () => {
      this.resizeCallbacks = this.resizeCallbacks.filter((cb) => cb !== callback);
    };
  }

  /**
   * Registers a per-frame update callback
   */
  public onBeforeRender(callback: (delta: number, time: number) => void): () => void {
    this.renderCallbacks.push(callback);
    return () => {
      this.renderCallbacks = this.renderCallbacks.filter((cb) => cb !== callback);
    };
  }

  /**
   * Registers a per-frame post-render callback (for ViewHelper or overlay gizmos)
   */
  public onAfterRender(callback: (renderer: THREE.WebGLRenderer, delta: number) => void): () => void {
    this.afterRenderCallbacks.push(callback);
    return () => {
      this.afterRenderCallbacks = this.afterRenderCallbacks.filter((cb) => cb !== callback);
    };
  }

  /**
   * Starts the high-frequency animation loop
   */
  public start(renderFn: () => void): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();

    const loop = (time: number) => {
      if (!this.isRunning) return;
      this.animationFrameId = requestAnimationFrame(loop);

      if (!this.optimizer.shouldRender(this.isPlaying)) {
        return;
      }

      const delta = Math.min((time - this.lastTime) / 1000, 0.1);
      this.lastTime = time;

      // Update FPS counter
      this.frameCount++;
      if (this.frameCount % 30 === 0) {
        this.fps = Math.round(1 / (delta || 0.016));
      }

      for (const cb of this.renderCallbacks) {
        cb(delta, time / 1000);
      }

      this.renderer.clear();
      renderFn();

      for (const cb of this.afterRenderCallbacks) {
        cb(this.renderer, delta);
      }
    };

    this.animationFrameId = requestAnimationFrame(loop);
  }

  /**
   * Stops the active frame loop
   */
  public stop(): void {
    this.isRunning = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * Collects real-time WebGL performance statistics
   */
  public getStats(): RenderStats {
    const info = this.renderer.info;
    return {
      fps: this.fps,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      textures: info.memory.textures,
    };
  }

  /**
   * Captures high-res screenshot data URL
   */
  public captureScreenshot(format = 'image/png', quality = 0.95): string {
    return this.renderer.domElement.toDataURL(format, quality);
  }

  /**
   * Fully releases WebGL context and DOM attachments
   */
  public dispose(): void {
    this.stop();
    this.optimizer.dispose();
    this.renderCallbacks = [];
    this.afterRenderCallbacks = [];
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
    this.renderer.dispose();
  }
}
