import * as THREE from 'three';

export interface PerformanceOptions {
  enableAdaptiveDPR?: boolean;
  minDPR?: number;
  maxDPR?: number;
  idleFrameThrottle?: boolean;
  idleFps?: number;
}

/**
 * Dynamic performance boost manager:
 * - Adaptive DPR scaling (lowers resolution during active drag/orbit, restores crispness on rest)
 * - Demand-driven rendering & background tab throttling (visibilitychange)
 * - Graceful WebGL context loss recovery
 * - Deep GPU memory and resource disposal
 */
export class PerformanceOptimizer {
  private isInteracting = false;
  private interactionTimeout: number | null = null;
  private currentDPR = 1;
  private isTabVisible = true;
  private dirtyFramesNeeded = 3;
  private onContextRestoredCallback: (() => void) | null = null;

  constructor(
    private renderer: THREE.WebGLRenderer,
    private options: PerformanceOptions = {}
  ) {
    this.currentDPR = Math.min(window.devicePixelRatio || 1, options.maxDPR ?? 2.0);
    this.setupVisibilityListener();
    this.setupContextLossListener();
  }

  private setupVisibilityListener(): void {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      this.isTabVisible = !document.hidden;
      if (this.isTabVisible) {
        this.markDirty(5);
      }
    });
  }

  private setupContextLossListener(): void {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('[Studio3D] WebGL context lost. Pausing renderer until restoration...');
    });

    canvas.addEventListener('webglcontextrestored', () => {
      console.info('[Studio3D] WebGL context restored. Rehydrating resources...');
      this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
      this.markDirty(10);
      if (this.onContextRestoredCallback) {
        this.onContextRestoredCallback();
      }
    });
  }

  public onContextRestored(callback: () => void): void {
    this.onContextRestoredCallback = callback;
  }

  /**
   * Signals that user is actively moving the camera, dragging gizmo, or interacting.
   * Dynamically drops DPR to maintain silky smooth 60fps, and schedules restoration.
   */
  public notifyInteraction(): void {
    if (!this.options.enableAdaptiveDPR) return;

    if (!this.isInteracting) {
      this.isInteracting = true;
      const targetDPR = this.options.minDPR ?? 1.0;
      if (this.currentDPR !== targetDPR) {
        this.currentDPR = targetDPR;
        this.renderer.setPixelRatio(targetDPR);
      }
    }

    this.markDirty(3);

    if (this.interactionTimeout !== null) {
      window.clearTimeout(this.interactionTimeout);
    }

    this.interactionTimeout = window.setTimeout(() => {
      this.isInteracting = false;
      const targetDPR = Math.min(window.devicePixelRatio || 1, this.options.maxDPR ?? 2.0);
      if (this.currentDPR !== targetDPR) {
        this.currentDPR = targetDPR;
        this.renderer.setPixelRatio(targetDPR);
      }
      this.markDirty(3);
    }, 140);
  }

  /**
   * Marks that the scene changed and needs rendering
   */
  public markDirty(frames = 1): void {
    this.dirtyFramesNeeded = Math.max(this.dirtyFramesNeeded, frames);
  }

  /**
   * Determines if the current frame should render or be skipped to conserve GPU resources
   */
  public shouldRender(isPlaying: boolean): boolean {
    if (!this.isTabVisible) return false;
    if (isPlaying || this.isInteracting) return true;
    if (this.dirtyFramesNeeded > 0) {
      this.dirtyFramesNeeded--;
      return true;
    }
    return false;
  }

  /**
   * Recursively frees GPU textures, geometries, and materials
   */
  public static disposeTree(root: THREE.Object3D): void {
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (child.geometry) {
          child.geometry.dispose();
        }
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => PerformanceOptimizer.disposeMaterial(m));
          } else {
            PerformanceOptimizer.disposeMaterial(child.material);
          }
        }
      }
    });
  }

  private static disposeMaterial(material: THREE.Material): void {
    material.dispose();
    for (const key of Object.keys(material)) {
      const prop = (material as unknown as Record<string, unknown>)[key];
      if (prop instanceof THREE.Texture) {
        prop.dispose();
      }
    }
  }

  public dispose(): void {
    if (this.interactionTimeout !== null) {
      window.clearTimeout(this.interactionTimeout);
    }
  }
}
