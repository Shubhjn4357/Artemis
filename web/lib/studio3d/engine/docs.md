# Studio 3D Engine Documentation

A high-performance, ultra-lightweight 3D graphics and procedural animation engine built for modern web applications.

## 🚀 Key Features

- **Lightweight & Fast**: Direct WebGL abstractions with zero bulky scene-graph bloat.
- **Vector & SVG to 3D**: Real-time parametric 2D shapes (Star, Heart, Polygon, Gears) and SVG path parsing with instant bevel/extrusion.
- **Procedural Axis Animation**: Animate position, rotation, and scale on any axis (`X`, `Y`, `Z`, `all`) with prebuilt movements (spin, float, pulse, bounce, orbit, wave, wobble, spiral).
- **React First**: Dedicated declarative hooks (`useStudioEngine`, `useStudioObject`, `useStudioAnimation`, `useStudioVector`).
- **Instant Embeds**: 1-click generators for React components, zero-dependency Vanilla HTML/JS, and JSON scene graphs.

---

## 📦 Quick Start

### 1. Basic Scene Setup

```typescript
import { StudioEngine, StarterScenes } from '@/../package';

// In your component or vanilla script:
const container = document.getElementById('canvas-box');
const engine = new StudioEngine(container, StarterScenes.vectorUniverse);

// Play / Pause animation
engine.isPlaying = true;

// Clean up when unmounting
engine.destroy();
```

---

## 🎨 Vector 3D Extrusion

Convert 2D vectors and SVGs into 3D geometry dynamically:

```typescript
engine.addMesh({
  id: 'my-star',
  name: 'Cyber Star',
  type: 'vector-shape',
  visible: true,
  position: [0, 1, 0],
  rotation: [0, 0, 0],
  scale: [1, 1, 1],
  geometry: {
    vectorConfig: {
      shapeType: 'star', // 'star' | 'heart' | 'gear' | 'polygon' | 'lightning'
      depth: 0.4,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 16,
    },
  },
  material: {
    preset: 'neon',
    color: '#ff0077',
    emissive: '#ff0077',
    emissiveIntensity: 1.0,
  },
  animations: [
    {
      id: 'spin-y',
      enabled: true,
      property: 'rotation',
      axis: 'y',
      type: 'spin',
      speed: 0.5,
      distance: 1,
    },
  ],
});
```

---

## 🎬 Animation Controls

Studio Engine allows animating any property across any axis with customizable distance/amplitude and speed:

```typescript
engine.updateAnimations('my-star', [
  // Continuous Y rotation
  {
    id: 'track-1',
    enabled: true,
    property: 'rotation',
    axis: 'y',
    type: 'spin',
    speed: 1.2,
    distance: 1,
  },
  // Floating vertical bob on Y axis
  {
    id: 'track-2',
    enabled: true,
    property: 'position',
    axis: 'y',
    type: 'float',
    speed: 1.5,
    distance: 0.5, // Move distance
  },
]);
```

---

## ⚛️ React Integration Hooks

```tsx
'use client';
import React, { useRef } from 'react';
import { useStudioEngine, useStudioObject } from '@/../package';

export function InteractiveSphere() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engine = useStudioEngine(containerRef);

  useStudioObject(engine, {
    id: 'floating-sphere',
    name: 'Sphere',
    type: 'sphere',
    visible: true,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    geometry: { radius: 1 },
    material: { preset: 'glass', color: '#00f0ff' },
    animations: [
      {
        id: 'pulse-all',
        enabled: true,
        property: 'scale',
        axis: 'all',
        type: 'pulse',
        speed: 1,
        distance: 0.2,
      },
    ],
  });

  return <div ref={containerRef} className="w-full h-[500px]" />;
}
```

---

## 🛠 Embed Code Generation

Generate production-ready code with `EmbedCodeGenerator`:

```typescript
import { EmbedCodeGenerator } from '@/../package';

const reactCode = EmbedCodeGenerator.toReact(engine.exportConfig());
const htmlSnippet = EmbedCodeGenerator.toVanillaHTML(engine.exportConfig());
const jsonConfig = EmbedCodeGenerator.toJSON(engine.exportConfig());
```
