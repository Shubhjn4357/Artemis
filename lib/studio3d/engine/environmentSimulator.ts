import * as THREE from 'three';
import { EnvironmentConfig } from './types';

/**
 * Procedural canvas background texture generator for world simulation.
 */
function createAtmosphericCanvas(
  preset: string,
  baseColor: string,
  width = 1024,
  height = 512
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(width, 512);
  canvas.height = Math.max(height, 256);
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);

  switch (preset) {
    case 'sunsetSky':
      grad.addColorStop(0, '#1e1b4b'); // dusk violet
      grad.addColorStop(0.4, '#c026d3'); // fuchsia glow
      grad.addColorStop(0.7, '#f97316'); // intense amber
      grad.addColorStop(1, '#ffedd5'); // sunset horizon
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      break;

    case 'tropicalBeach':
      grad.addColorStop(0, '#0284c7'); // deep azure
      grad.addColorStop(0.5, '#38bdf8'); // sky blue
      grad.addColorStop(0.85, '#a5f3fc'); // coastal haze
      grad.addColorStop(1, '#06b6d4'); // turquoise horizon
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      break;

    case 'natureForest':
      grad.addColorStop(0, '#052e16'); // deep forest canopy
      grad.addColorStop(0.4, '#064e3b'); // rich emerald
      grad.addColorStop(0.8, '#10b981'); // sun-dappled mist
      grad.addColorStop(1, '#022c22'); // moss horizon
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      break;

    case 'deepSpace':
      grad.addColorStop(0, '#020208');
      grad.addColorStop(1, '#090514');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // Generate stars
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 300; i++) {
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        const radius = Math.random() * 1.5;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      break;

    case 'clearSky':
      grad.addColorStop(0, '#1d4ed8'); // zenith blue
      grad.addColorStop(0.5, '#60a5fa'); // daylight azure
      grad.addColorStop(1, '#e0f2fe'); // horizon white haze
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      break;

    case 'desertDunes':
      grad.addColorStop(0, '#78350f'); // warm amber sky
      grad.addColorStop(0.4, '#b45309'); // golden haze
      grad.addColorStop(0.85, '#f59e0b'); // sand dust
      grad.addColorStop(1, '#fde68a'); // heat shimmer
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      break;

    case 'cyberpunkNeon':
      grad.addColorStop(0, '#05050f');
      grad.addColorStop(0.6, '#180728');
      grad.addColorStop(1, '#3b0764');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      break;

    case 'moodyMist':
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.5, '#1e293b');
      grad.addColorStop(1, '#334155');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      break;

    case 'studioDark':
      grad.addColorStop(0, '#181b2e'); // soft studio zenith
      grad.addColorStop(0.5, '#0c0d14'); // deep dark studio horizon
      grad.addColorStop(1, '#050608'); // grounding floor dark
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(canvas.width * 0.2, 0, canvas.width * 0.6, canvas.height * 0.35);
      break;

    case 'cleanMinimal':
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.6, '#f1f5f9');
      grad.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      break;

    default:
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      break;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

/**
 * Handles applying world simulation backgrounds, fog, grids, and tone mapping to a Three.js scene.
 */
export class EnvironmentSimulator {
  private currentTexture: THREE.CanvasTexture | null = null;
  private currentEnvMap: THREE.Texture | null = null;
  private pmremGenerator: THREE.PMREMGenerator | null = null;

  public apply(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    env: EnvironmentConfig,
    width = 1024,
    height = 512
  ): void {
    if (this.currentTexture) {
      this.currentTexture.dispose();
      this.currentTexture = null;
    }
    if (this.currentEnvMap) {
      this.currentEnvMap.dispose();
      this.currentEnvMap = null;
    }

    if (!this.pmremGenerator) {
      this.pmremGenerator = new THREE.PMREMGenerator(renderer);
      this.pmremGenerator.compileEquirectangularShader();
    }

    const presetName = env.preset || 'studioDark';
    const tex = createAtmosphericCanvas(presetName, env.background || '#0c0d14', width, height);
    this.currentTexture = tex;

    if (presetName === 'studioDark' || presetName === 'cleanMinimal') {
      scene.background = new THREE.Color(env.background || '#0c0d14');
    } else {
      scene.background = tex;
    }

    const pmremTarget = this.pmremGenerator.fromEquirectangular(tex);
    this.currentEnvMap = pmremTarget.texture;
    scene.environment = this.currentEnvMap;

    const intensity = typeof env.environmentIntensity === 'number' ? env.environmentIntensity : 1.0;
    if ('environmentIntensity' in scene) {
      (scene as unknown as { environmentIntensity: number }).environmentIntensity = intensity;
    }

    // Atmospheric Fog (Linear or Exponential)
    if (env.fogColor) {
      if (env.fogMode === 'exponential') {
        scene.fog = new THREE.FogExp2(new THREE.Color(env.fogColor), env.fogDensity ?? 0.02);
      } else {
        scene.fog = new THREE.Fog(
          new THREE.Color(env.fogColor),
          env.fogNear ?? 10,
          env.fogFar ?? 50
        );
      }
    } else {
      scene.fog = null;
    }

    // Tone mapping exposure
    if (env.toneMappingExposure) {
      renderer.toneMappingExposure = env.toneMappingExposure;
    }
  }

  public resize(width: number, height: number, scene: THREE.Scene, env: EnvironmentConfig, renderer?: THREE.WebGLRenderer): void {
    if (renderer) {
      this.apply(scene, renderer, env, width, height);
    }
  }

  public dispose(): void {
    if (this.currentTexture) {
      this.currentTexture.dispose();
      this.currentTexture = null;
    }
    if (this.currentEnvMap) {
      this.currentEnvMap.dispose();
      this.currentEnvMap = null;
    }
    if (this.pmremGenerator) {
      this.pmremGenerator.dispose();
      this.pmremGenerator = null;
    }
  }
}
