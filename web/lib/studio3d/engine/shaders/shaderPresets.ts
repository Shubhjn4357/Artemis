export interface ShaderPresetDefinition {
  id: string;
  name: string;
  description: string;
  vertexShader: string;
  fragmentShader: string;
  defaultUniforms?: Record<string, number | string>;
}

export const SHADER_PRESETS: Record<string, ShaderPresetDefinition> = {
  hologram: {
    id: 'hologram',
    name: 'Hologram Glitch',
    description: 'Scanning lines, edge fresnel, and oscillating cyber glitch',
    vertexShader: `
varying vec3 vNormal;
varying vec3 vPosition;
varying vec2 vUv;
uniform float u_time;

void main() {
  vNormal = normalize(normalMatrix * normal);
  vPosition = position;
  vUv = uv;
  vec3 pos = position;
  pos.x += sin(pos.y * 10.0 + u_time * 5.0) * 0.02;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`,
    fragmentShader: `
varying vec3 vNormal;
varying vec3 vPosition;
varying vec2 vUv;
uniform float u_time;
uniform vec3 u_color;

void main() {
  vec3 viewDir = normalize(-vPosition);
  float fresnel = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.0);
  float scanline = sin(vPosition.y * 24.0 + u_time * 4.0) * 0.5 + 0.5;
  vec3 finalColor = u_color * (0.65 + fresnel * 0.7) + (u_color * scanline * 0.15);
  float alpha = clamp(0.55 + fresnel * 0.35 + scanline * 0.1, 0.4, 0.98);
  gl_FragColor = vec4(finalColor, alpha);
}
`,
  },
  toon: {
    id: 'toon',
    name: 'Stylized Cel Shading',
    description: 'Anime/comic quantized diffuse tone bands with rim light',
    vertexShader: `
varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec2 vUv;

void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPos.xyz;
  vUv = uv;
  gl_Position = projectionMatrix * mvPos;
}
`,
    fragmentShader: `
varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec2 vUv;
uniform vec3 u_color;
uniform float u_intensity;

void main() {
  vec3 lightDir = normalize(vec3(0.5, 1.0, 0.7));
  float nDotL = dot(vNormal, lightDir);
  float tone = 0.2;
  if (nDotL > 0.6) tone = 1.0;
  else if (nDotL > 0.2) tone = 0.65;
  else if (nDotL > -0.1) tone = 0.4;
  vec3 viewDir = normalize(vViewPosition);
  float rim = 1.0 - max(dot(vNormal, viewDir), 0.0);
  rim = smoothstep(0.65, 0.85, rim);
  vec3 col = u_color * tone + vec3(rim * 0.35 * (u_intensity > 0.0 ? u_intensity : 1.0));
  gl_FragColor = vec4(col, 1.0);
}
`,
  },
  fresnelGlow: {
    id: 'fresnelGlow',
    name: 'Iridescent Thin Film',
    description: 'View-dependent prismatic perimeter rainbow glow',
    vertexShader: `
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewDir = normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
}
`,
    fragmentShader: `
varying vec3 vNormal;
varying vec3 vViewDir;
uniform float u_time;
uniform vec3 u_color;

void main() {
  float fresnel = 1.0 - max(dot(vNormal, vViewDir), 0.0);
  fresnel = pow(fresnel, 2.5);
  vec3 iridescent = 0.5 + 0.5 * cos(u_time * 0.5 + vNormal.xyx + vec3(0.0, 2.0, 4.0));
  vec3 col = mix(u_color * 0.2, iridescent, fresnel);
  gl_FragColor = vec4(col, clamp(fresnel + 0.4, 0.0, 1.0));
}
`,
  },
  glassDispersion: {
    id: 'glassDispersion',
    name: 'Glass Chromatic Dispersion',
    description: 'Optical refractive dispersion with RGB wavelength split',
    vertexShader: `
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec2 vUv;

void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewDir = normalize(-mv.xyz);
  vUv = uv;
  gl_Position = projectionMatrix * mv;
}
`,
    fragmentShader: `
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec2 vUv;
uniform vec3 u_color;
uniform float u_time;

void main() {
  float fresnel = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 3.0);
  float r = pow(1.0 - max(dot(vNormal, vViewDir * 0.96), 0.0), 3.0);
  float g = fresnel;
  float b = pow(1.0 - max(dot(vNormal, vViewDir * 1.04), 0.0), 3.0);
  vec3 dispersion = vec3(r, g, b) * 0.7;
  vec3 glassCol = mix(u_color * 0.2, vec3(0.9, 0.95, 1.0) + dispersion, fresnel * 0.85);
  gl_FragColor = vec4(glassCol, clamp(fresnel * 0.7 + 0.3, 0.2, 0.95));
}
`,
  },
  lava: {
    id: 'lava',
    name: 'Lava Magma Plasma',
    description: 'Pulsing procedural molten magma thermal veins',
    vertexShader: `
varying vec2 vUv;
varying vec3 vNormal;
uniform float u_time;

void main() {
  vUv = uv;
  vNormal = normal;
  vec3 pos = position + normal * (sin(position.x * 4.0 + u_time * 2.0) * 0.05);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`,
    fragmentShader: `
varying vec2 vUv;
uniform float u_time;
uniform vec3 u_color;

void main() {
  vec2 p = vUv * 6.0;
  float v = sin(p.x + u_time) + sin(p.y + u_time * 0.5) + sin((p.x + p.y + u_time) * 0.5);
  vec3 col = mix(vec3(0.1, 0.0, 0.0), vec3(1.0, 0.25, 0.0), sin(v) * 0.5 + 0.5);
  col = mix(col, vec3(1.0, 0.9, 0.2), pow(sin(v * 2.0) * 0.5 + 0.5, 3.0));
  gl_FragColor = vec4(col, 1.0);
}
`,
  },
  waveDeform: {
    id: 'waveDeform',
    name: 'Waveform Vertex Ripple',
    description: 'Sine-cosine surface ripples displacement',
    vertexShader: `
varying vec2 vUv;
varying vec3 vNormal;
uniform float u_time;

void main() {
  vUv = uv;
  vec3 pos = position;
  float wave = sin(pos.x * 6.0 + u_time * 3.0) * cos(pos.z * 6.0 + u_time * 2.0) * 0.15;
  pos.y += wave;
  vNormal = normalize(normal + vec3(wave, 1.0, wave));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`,
    fragmentShader: `
varying vec2 vUv;
varying vec3 vNormal;
uniform vec3 u_color;

void main() {
  float diff = max(dot(vNormal, vec3(0.577, 0.577, 0.577)), 0.2);
  gl_FragColor = vec4(u_color * diff, 1.0);
}
`,
  },
  wireframeGrid: {
    id: 'wireframeGrid',
    name: 'Cyber Laser Grid',
    description: 'Barycentric neon matrix grid with animated traveling pulses',
    vertexShader: `
varying vec3 vPosition;
varying vec2 vUv;
varying vec3 vNormal;

void main() {
  vPosition = position;
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,
    fragmentShader: `
varying vec3 vPosition;
varying vec2 vUv;
varying vec3 vNormal;
uniform float u_time;
uniform vec3 u_color;

void main() {
  vec2 grid = abs(fract(vUv * 16.0 - 0.5) - 0.5) / fwidth(vUv * 16.0);
  float line = min(grid.x, grid.y);
  float wire = 1.0 - min(line, 1.0);
  float pulse = sin(vPosition.y * 10.0 - u_time * 4.0) * 0.5 + 0.5;
  vec3 col = u_color * (wire * (1.2 + pulse * 0.8) + 0.1);
  gl_FragColor = vec4(col, clamp(wire + 0.2, 0.15, 0.95));
}
`,
  },
  liquidChrome: {
    id: 'liquidChrome',
    name: 'Liquid Mercury Chrome',
    description: 'Dynamic environment reflection simulation with liquid waviness',
    vertexShader: `
varying vec3 vNormal;
varying vec3 vReflect;
uniform float u_time;

void main() {
  vec3 pos = position;
  pos += normal * (sin(pos.x * 4.0 + u_time * 2.0) * cos(pos.z * 4.0 + u_time * 2.0) * 0.04);
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vec3 viewDir = normalize(mv.xyz);
  vNormal = normalize(normalMatrix * normal);
  vReflect = reflect(viewDir, vNormal);
  gl_Position = projectionMatrix * mv;
}
`,
    fragmentShader: `
varying vec3 vNormal;
varying vec3 vReflect;
uniform vec3 u_color;
uniform float u_time;

void main() {
  float spec = pow(max(dot(vReflect, vec3(0.0, 1.0, 0.5)), 0.0), 32.0);
  float env = sin(vReflect.x * 3.0 + u_time) * cos(vReflect.y * 3.0) * 0.5 + 0.5;
  vec3 chrome = mix(vec3(0.7, 0.72, 0.8), vec3(1.0), env) + vec3(spec * 1.5);
  gl_FragColor = vec4(mix(chrome, u_color, 0.25), 1.0);
}
`,
  },
};
