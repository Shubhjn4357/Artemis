import * as THREE from 'three';

export type StudioShaderPreset =
  | 'neon_glow'
  | 'holographic'
  | 'rgb_split'
  | 'scanlines'
  | 'liquid_wave'
  | 'gradient_sweep';

const SHADER_CACHE = new Map<string, THREE.ShaderMaterial>();

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADERS: Record<StudioShaderPreset, string> = {
  neon_glow: `
    uniform float uTime; uniform float uIntensity; uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
      float pulse = 0.75 + 0.25 * sin(uTime * 3.0 + vUv.x * 6.28);
      gl_FragColor = vec4(uColor * (1.0 + uIntensity * pulse), 1.0);
    }
  `,
  holographic: `
    uniform float uTime; uniform float uIntensity; uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
      float scan = sin(vUv.y * 80.0 - uTime * 6.0) * 0.5 + 0.5;
      gl_FragColor = vec4(mix(uColor, vec3(0.2, 0.95, 1.0), scan * uIntensity), 0.92);
    }
  `,
  rgb_split: `
    uniform float uTime; uniform float uIntensity; uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
      float shift = sin(uTime * 8.0) * 0.15 * uIntensity;
      gl_FragColor = vec4(uColor.r + shift, uColor.g, uColor.b - shift, 1.0);
    }
  `,
  scanlines: `
    uniform float uTime; uniform float uIntensity; uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
      float line = step(0.5, fract(vUv.y * 45.0 + uTime * 0.5));
      gl_FragColor = vec4(uColor * (1.0 - line * 0.35 * uIntensity), 1.0);
    }
  `,
  liquid_wave: `
    uniform float uTime; uniform float uIntensity; uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
      float w = sin(vUv.x * 12.0 + uTime * 3.0) * cos(vUv.y * 12.0 - uTime * 2.0);
      gl_FragColor = vec4(uColor + vec3(w * 0.2 * uIntensity), 1.0);
    }
  `,
  gradient_sweep: `
    uniform float uTime; uniform float uIntensity; uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
      float sweep = smoothstep(0.0, 1.0, fract(vUv.x - uTime * 0.35));
      gl_FragColor = vec4(mix(uColor, vec3(1.0), sweep * 0.35 * uIntensity), 1.0);
    }
  `,
};

/**
 * Returns a cached Three.js ShaderMaterial so shaders are never recompiled per text/object element.
 */
export function getCachedShaderMaterial(
  preset: StudioShaderPreset,
  colorHex = '#38bdf8',
  intensity = 0.8,
): THREE.ShaderMaterial {
  const key = `${preset}:${colorHex}:${intensity.toFixed(2)}`;
  const existing = SHADER_CACHE.get(key);
  if (existing) return existing;

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADERS[preset] || FRAGMENT_SHADERS.neon_glow,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uColor: { value: new THREE.Color(colorHex) },
    },
    transparent: true,
  });
  SHADER_CACHE.set(key, mat);
  return mat;
}
