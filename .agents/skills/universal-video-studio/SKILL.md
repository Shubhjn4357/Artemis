---
name: universal-video-studio
description: Master Skill (UAVS-001) for autonomous video research, storytelling, art direction, animation, tool selection, and multi-engine production across 2D, 3D, motion graphics, AI-assisted, and hybrid video.
---

# UNIVERSAL AGENTIC VIDEO STUDIO (UAVS-001)

## Core Principle
Understand the story first. Design the visual language second. Select the production technology third. Create and verify the final video last. Never force every project into the same visual template.

## Production Workflow
1. **Input Analysis (`project_analysis.json`)**: Classify topic, format, target platform, aspect ratio, duration, and available assets.
2. **Creative Planning (`creative_brief.md`)**: Choose genre, audience, emotional objective, and narrative structure (Explainer, Cinematic, Mystery, Documentary, Product, or custom).
3. **Research & Scripting (`research.md`, `story_structure.md`, `script.md`)**: Verify facts when non-fiction; check `src/animation_studio/script_tracker.py` to prevent repetitive scripts.
4. **Art Direction & Storyboard (`visual_identity.json`, `storyboard.json`)**: Derive dynamic color tokens, typography, lighting, camera language, and scene-by-scene shot specs.
5. **Engine Selection**: Pick the best adapter from `src/universal_studio/engines/`:
   - `RemotionEngine`: React/TypeScript programmatic motion graphics (`remotion-studio/`).
   - `BlenderEngine`: Cinematic 3D modeling, simulation, and Cycles/Eevee rendering.
   - `ThreeJsEngine`: Real-time WebGL 3D procedural worlds (`hybrid_renderer/viewer.html`).
   - `CanvasEngine`: High-density procedural 2D Canvas/SVG animations (`hybrid_renderer/canvas_scene_engine.html`).
   - `AIVideoEngine`: Generative image/video workflows + FFmpeg compositing.
   - `HybridEngine`: Mixed 3D + Canvas 2D + audio/SFX in a single unified FFmpeg pipeline.
6. **Audio & Visual Sync**: Centralize timeline with `frame = round(timestamp_seconds * fps)`, word/phrase alignment, SFX triggers, and `-14 LUFS` mastering.
7. **Quality Control Gates (A–E)**: Validate Story, Art, Animation, Audio, and Final Render (FFprobe + black-frame/clipping checks) and write `reports/quality_report.md` before delivery.
