---
name: glass-folder-reel
description: 3D Translucent Glassmorphism Folder Fan-Out, Orbital Card Ring, Frosted Player + Activity Drawer, Matched Frosted Pills, and Subject-Tracked Text-Behind-Person Reel Pipeline.
---

# Glass Folder & Frosted UI Reel Skill

## When to Use
Use this skill when editing a 9:16 talking-head or tool-demo reel with:
- **3D Translucent Glass Folder Fan-Out** (frosted glass pocket in front, glowing ambient orbs behind, 4 fanned cards, animated cursor)
- **3D Orbital Card Strip + Frosted Player Card & Activity Drawer** (non-gradient circular progress ring, live waveform)
- **Matched Frosted Glass Pills** (borderless translucent glass, colored orb glow, circular icon badge, top specular rim)
- **Subject-Tracked Text-Behind-Person** (MediaPipe `ImageSegmenter` with `selfie_segmenter.tflite`, max ~20% hair/head occlusion)

## Modules & Saved Assets
- **UI Renderer:** `src/universal_studio/glass_folder_renderer.py` (`render_glass_sequence`, modes: `fanout`, `player`, `pills`)
- **Video Compositor:** `src/universal_studio/glass_reel_compositor.py` (`build_24_frame_storyboard`, `render_full_video`)
- **Curated Icons (18 Lucide SVGs):** `workspace/raw/curated_assets/icons/` + `workspace/raw/curated_assets/manifest.json`
- **Pre-rendered UI Sequences (48 PNGs):** `workspace/raw/curated_assets/ui_renders/`

## Mandatory Rules
1. **24-Frame Storyboard First:** Always run `build_24_frame_storyboard()` and show the contact sheet for approval before rendering the full MP4.
2. **Distortion-Free `9:16` PiP:** Always use uniform scaling + center crop (`450x800`) in `_draw_rounded_pip()` — never stretch `9:16` video into `3:4`.
3. **Human-Perspective Framing:** Keep zoom in `1.0x–1.12x` with generous headroom; shrink zoomed-in segments into a rounded PiP frame.
4. **Rotating Studio Background:** Use `_make_studio_bg(t)` behind translucent frosted layers so glass refraction and orbs pop.
5. **No Subtitles by Default:** Only add captions if explicitly requested.
