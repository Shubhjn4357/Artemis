---
name: oversimplified-science
description: 10-Minute 16:9 OverSimplified-Style Science Explainer Skill combining /reanimate, /motion-graphics-code-film, /motion-graphics-master, and /what-if-animation. Generates a locked storyboard first, renders 8 modular parts via Canvas 2D, and stitches them into a consistent 10-minute MP4.
---

# OverSimplified Science (10-Min Part-by-Part Pipeline)

1. **Storyboard First (`storyboard.json`)**: Lock cast, science facts, 8 chapters (~75s each), `[emotion]`-tagged dialogue, and comedic cutaways before rendering any frame.
2. **Code Film Canvas 2D (`oversimplified_canvas.html`)**: Pure `window.renderAt(t)` 16:9 renderer with chibi characters, thick ink outlines, hop-bounce physics, science diagrams (`quantum_grid`, `cosmos_orbit`, `micro_cell`, `energy_reactor`, `lab_desk`), and bold outlined captions.
3. **Part-by-Part Render & Stitch**: Render `part_01.mp4`..`part_08.mp4` independently with 12-voice EN/HI Edge-TTS + `[emotion]` prosody, then stitch seamlessly via FFmpeg `concat` + `-14 LUFS` mastering.
4. **Verify**: Inspect 8-part storyboard sheet visually and run QA Gates A–E before scheduling/uploading.
