---
name: cinematic-effects-engine
description: Master Professional Cinematic Effects & Motion Animation Engine Skill (Camera, 2.5D/3D, Transitions, Motion Graphics, Typography/Shaders, VFX, Subject-Aware AI). Enforces dynamic cut-synced multi-beat editing (8-10+ beats adapted to footage) and clean subject-matte text occlusion.
---

# Professional Cinematic Effects & Motion Animation Engine

## Mandatory Editing Rule (Dynamic Context-Aware Style + 24-Frame Storyboard)
Whenever the user asks to **edit a video**:
1. **Use `claude-editing-skills` + Brand Sheet**: Combine [external_repos/claude-editing-skills](file:///d:/Video-genartor/external_repos/claude-editing-skills) (`RobustVideoMatting` `kit/cutout.py` + `hyperframes@0.8.34` + `behind-the-person` / `explainer` / `split-screen` / `ranking-list`) with the approved **Studio Slate & Signal Amber** [brand_sheet.json](file:///d:/Video-genartor/brand_sheet.json).
2. **Research & Download Context Assets First**: Before building the storyboard, inspect the video's transcript/cuts, research each spoken topic/context, and download real visual assets (via `src/universal_studio/asset_intelligence.py` -> Openverse / Wikimedia / Poly Haven / Pexels) into `workspace/raw/<clip>_assets/`.
3. **24-Frame Storyboard Approval Gate (Mandatory Before Full Render)**: Generate a **24-frame storyboard** with **24 individual preview images** (`frame_01.jpg`..`frame_24.jpg`) covering every beat, context-based component, transition, animation, downloaded asset, and caption — and present it to the user for approval **before** rendering the full scene.
4. **Never force a fixed 4-act template or copy another video**: Detect real camera cuts (`frame diff`), audio beats, and speaker vs screen-demo segments first.
2. **Dynamic Multi-Beat Choreography (4–10+ Beats)**: Adapt the number of beats (`2–4s` each) to the footage's actual pacing. Alternate dynamically between:
   - **Speaker Segments**: Clean `rembg` subject-aware **Text Behind Subject** (`_refine_subject_matte` with interior alpha boost + soft edge feather so text never bleeds through hair/face).
   - **Demo / Screen Segments**: Full-frame `9:16` rounded shrink + Motion Graph, 2-frame Up/Down parallel layout with stroke-drawn popup cards, Swiss Grid kinetic callouts, Dark Tech Keynote metrics, HUD Terminal lock-ons, and Data Story comparison bars.
3. **Three-System Separation**:
   - **AI Director (`plan_dynamic_effects_for_video`)**: Analyzes cuts & context and outputs a validated effect plan.
   - **Motion Engine (`easing_value`, `interpolate_transform`)**: Shared deterministic animation math (`cubic-bezier`, `spring`, `damped_spring`, `overshoot`, `smoothstep`, shutter-angle motion blur).
   - **Visual Effects Engine (`EFFECT_REGISTRY` in `src/universal_studio/effects_catalog.py` & `src/universal_studio/effects_renderer.py`)**: 52+ registered effects across all 7 families (`camera`, `depth_3d`, `transitions`, `motion_graphics`, `typography`, `vfx`, `subject_aware`) rendered via Canvas 2D / Playwright / OpenCV / FFmpeg with explicit `export_supported` flags.

## Effect Families Covered
- **A. Cinematic Camera**: Ken Burns (`p(t)=p0+(p1-p0)E(t)`), Slow Push In, Pull Out, Dolly Zoom, Whip Pan/Tilt, Crash/Snap Zoom, Handheld, Parallax, 2.5D Camera.
- **B. 2.5D / 3D**: 2.5D Parallax, Depth Map Animation, 3D Typography/Extrusion, 3D Card Flip, Depth of Field, Portal Effect.
- **C. Transitions**: Camera (Whip, Crash Zoom, Slide, Spin), Dissolve/Light (Film Burn, Light Leak), Distortion (RGB Split, Liquid Warp, VHS), Shape (Wipes, Shape Morph, Page Peel), Impact (Flash, Zoom Blur, Light Sweep).
- **D. Motion Graphics**: Kinetic Typography, Shape Morph/Stagger, Spring/Elastic, Follow-Through, Motion Trails, Trim Path / Stroke Reveal.
- **E. Typography & Shaders**: Entrance/Exit animators, Text Behind Subject (`C = M_f * C_f + (1 - M_f) * C_b`), GPU Shader masks (Fresnel, Chromatic Aberration, Scanlines, Metallic Sweep).
- **F. Cinematic VFX**: Lens Flare, Halation, Film Grain (seeded), VHS/CRT, Duotone, Halftone.
- **G. Subject-Aware AI**: Person/Object Segmentation, Face/Pose Tracking, Speech-Aligned Captions, Subject-Aware Text Occlusion, Contextual Asset Discovery.
