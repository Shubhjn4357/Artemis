---
name: motion-graphics-code-film
description: Code Film / HyperFrames workflow for deterministic, frame-accurate HTML5 Canvas 2D and SVG motion graphics rendered directly to H.264 MP4 via Playwright + FFmpeg without generative video models.
---

# Motion Graphics: Code Film / HyperFrames

## Workflow
1. Drive every visual property from `t = frame / fps` (never `requestAnimationFrame` or wall-clock `Date.now()`).
2. Use Playwright headless Chromium with fixed viewport (`1080x1920` or `1920x1080`) and `window.renderShotFrame(name, t, dur)`.
3. Pipe frames directly into FFmpeg with `-r <fps>` CFR and `-pix_fmt yuv420p` (`src/animation_studio/hybrid_renderer/pro_reel_fx.html` & `canvas_scene_engine.html`).
