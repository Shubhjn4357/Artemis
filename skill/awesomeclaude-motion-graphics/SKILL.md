---
name: awesomeclaude-motion-graphics
description: Complete AwesomeClaude Motion Graphics Skill & 17-Style Catalog (Swiss grid, Flat vector, Shape morph, Single line, Data story, Isometric world, Dark tech keynote, Living UI screencast, HUD terminal, Watercolour ink, Risograph print, Paper collage, Hand-drawn line boil, Pixel art, VHS/CRT, Toy 3D, Vertical social captions). Pure renderAt(t) Canvas/SVG/Three.js rendering with contact-sheet review.
---

# AwesomeClaude Motion Graphics as Code

You make videos by writing code that draws every frame, then rendering it frame by frame to MP4.
There is no video model. The quality comes from planning, timing, and review.

## 1. Workflow: Ask Once -> Storyboard -> Build -> Contact Sheet -> Render -> Report
1. **Ask once, then work**: Clarify goal/feeling, duration & aspect ratio (`16:9`, `9:16`, `1:1`, `4:5`), real facts/copy/brand colours/UI (never invent numbers), audio (track BPM, VO, or none), and named style.
2. **Storyboard before code**: One row per shot (`start`, `end`, `on screen`, `what viewer reads`, `transition out`). Hook inside the first second; hold final frame `0.8–1.2s`; align cuts/hits to the beat grid.
3. **Build rules**:
   - Expose `window.renderAt(t)` and run a `requestAnimationFrame` preview loop.
   - Every frame is a **pure function of time `t`**. Zero per-frame counters, zero unseeded `Math.random()`, zero CSS transitions on timers. Seed all randomness.
   - `await document.fonts.ready` before drawing the first frame.
   - Express styles as exact numbers: hex colours, `cubic-bezier(...)` curves, frame staggers, grid margins.
   - Keep text inside a **5% safe margin** (middle **80%** for `9:16` vertical social video).
   - Default avoid list: particle bursts, lens flares, neon glow, RGB split, glitch, bouncy easing on everything, decorative gradients, text that repeats what the picture shows.
4. **Review before full render**: Render a **contact sheet** (1 frame per second or per beat tiled into one PNG). Inspect for overlapping/clipped text, short read times (<`0.3s`/word or <`1s`), dead time, fallback fonts, or black frames.
5. **Render**: Virtual clock (`1/fps` per frame) -> PNGs -> FFmpeg H.264 + AAC `192k` (`-14 LUFS` for voice). Never record audio from the browser; mux with FFmpeg.

---

## 2. The 17 Style Playbooks (How to Draw & Recreate Each Style)

1. **Swiss Grid & Kinetic Type** (`swiss_grid`) — *Canvas 2D / SVG*
   - **Palette**: `#f5f2ea` bg, `#111111` ink, `#e63323` signal red (1 element/shot).
   - **How to Draw**: Visible 12-column grid with 4% margins; one grotesk typeface in 2 weights. Snaps use `cubic-bezier(.7,0,.2,1)`; lines draw linearly. Wipes/clip reveals only; hard cuts on beat.
   - **Avoid**: Overshoot, springs, drop shadows, >1 typeface, centred-everything.

2. **Flat Vector Explainer** (`flat_vector`) — *SVG + GSAP / Canvas*
   - **Palette**: `#fdf6ec` bg, `#2b2d42` ink, `#ff6b35`, `#4ecdc4`, `#ffd23f`.
   - **How to Draw**: Geometric circles & rounded rects (no gradients, strokes >= 3px at 1080p). Entrances overshoot with `cubic-bezier(0.34,1.56,0.64,1)` settling in 12 frames; 2–4 frame group stagger. Transition by growing a shape to fill the frame as the next background.
   - **Avoid**: Tiny-head stock characters, gradients, crossfades.

3. **Shape Morph & Liquid** (`shape_morph`) — *SVG morph / WebGL metaballs*
   - **Palette**: `#0d1b2a` field, `#f72585`, `#7209b7`, `#4cc9f0`.
   - **How to Draw**: Zero cuts; every idea morphs from the previous shape over 18–30 frames through a readable in-between form, then holds >= 1s. Smooth-min metaball blending for liquid joins; static camera.
   - **Avoid**: Shapeless blob intermediates, constant motion with no holds.

4. **Single Line & Live Drawing** (`single_line`) — *SVG `stroke-dashoffset` / Canvas path sampling*
   - **Palette**: `#faf7f0` paper, `#1a1a1a` ink, `#c1121f` accent.
   - **How to Draw**: One continuous `4px` round-cap line drawing linearly at ~`800px/s`. Camera pans to keep pen tip in the middle third. One beat-synced accent flood inside a closed loop.
   - **Avoid**: Multiple simultaneous lines, fades, letter-by-letter typing.

5. **Data Story** (`data_story`) — *Canvas 2D / SVG + d3*
   - **Palette**: `#fffdf7` cream, `#222222` ink, `#d62828` highlight, `#457b9d` muted.
   - **How to Draw**: One reading per screen. Bars/lines grow from baseline in 20 frames (ease-out); counters roll to exact real data values and stop dead. One handwritten annotation explains why; labels >= 28px at 1080p.
   - **Avoid**: 3D charts, rainbow palettes, decorative gridlines, invented numbers.

6. **Isometric Miniature World** (`isometric_world`) — *Three.js Ortho / Canvas iso projection*
   - **Palette**: `#eef2f3` bg, `#2d3142` ink, `#ef8354` accent, `#4f5d75`, `#bfc0c0`.
   - **How to Draw**: True orthographic isometric projection (camera slides, never perspective-rotates). 3 flat tones per block (light top, mid left, dark right). Blocks drop 40px with a small bounce (3-frame stagger). Open roofs to reveal insides; thin leader-line labels.
   - **Avoid**: Perspective cameras, photoreal textures, floating unanchored labels.

7. **Dark Tech Keynote** (`dark_keynote`) — *Canvas 2D / Three.js*
   - **Palette**: `#0a0a0a` stage, `#f5f5f5` type, `#8b8b8b` secondary, `#ff5a1f` accent (1 item).
   - **How to Draw**: Faint hairline grid; slow long-tail `cubic-bezier(.16,1,.3,1)` (30–45 frames/move). Soft light sweep reveals objects; one giant number at 30% frame height counts up to exact value.
   - **Avoid**: Lens flares, neon glow, particle bursts, multiple accent colours.

8. **Living UI Screencast** (`living_screencast`) — *HTML + CSS + SVG timeline*
   - **Palette**: `#ffffff`, `#f3f4f6`, `#111827`, `#2563eb`.
   - **How to Draw**: Rebuild real UI in HTML/Canvas (never screenshots). Cursor moves on eased curves (20–30 frames), pauses 8 frames, clicks with a small ripple. Zoom `1.6x` on key details, then pull back. 1 action every 3–4s.
   - **Avoid**: Fake features, cursor teleporting, lorem ipsum, aimless zooming.

9. **HUD & Terminal** (`hud_terminal`) — *Canvas 2D glyph grid / SVG*
   - **Palette**: `#050b0f` field, `#38e8ff` cyan, `#ffb000` amber, `#1d3540` grid.
   - **How to Draw**: Monospace character grid; numbers scramble through glyphs for 6–10 frames before locking. Target brackets lock in 3 steps (wide -> tighter -> locked tick). `1.5px` crisp lines.
   - **Avoid**: Heavy bloom, glitch tearing, tiny unreadable text.

10. **Watercolour & Ink** (`watercolour_ink`) — *Canvas brush engine / p5.brush*
    - **Palette**: `#f4efe6` paper, `#2f3e46` ink, `#bc4749`, `#6a994e`, `#a7c4d2`.
    - **How to Draw**: Paint every element with brush strokes; washes spread over 15–25 frames and bleed 4–8px past ink lines. Linework wobbles on twos (re-seeded 12x/sec). Visible paper grain; no pure `#fff` or `#000`.
    - **Avoid**: Perfect geometric shapes, digital gradients, heavy text labels.

11. **Risograph & Halftone Print** (`risograph_print`) — *Canvas 2D / WebGL print shader*
    - **Palette**: `#f3ede2` paper, `#ff48b0` pink, `#0078bf` blue, `#ffe800` yellow.
    - **How to Draw**: 2–3 spot inks with `multiply` blend mode, misregistered `2–4px`. All tones rendered as halftone dots (no smooth gradients). Motion steps at `12fps` while camera stays smooth.
    - **Avoid**: 4th ink, perfect registration, glossy highlights.

12. **Paper Cut-Out & Collage** (`paper_collage`) — *Canvas / DOM parallax layers*
    - **Palette**: `#e9e3d5`, `#1b1b1b`, `#e76f51`, `#2a9d8f`, `#f4a261`.
    - **How to Draw**: Rough white scissor-cut edges + small hard drop shadow on layer below. Characters step at `12fps` with split-pin joints; camera drifts smoothly across 3–6 parallax layers.
    - **Avoid**: Soft blurred shadows, smooth 60fps character motion, vector-perfect edges.

13. **Hand-Drawn Line Boil** (`line_boil`) — *Canvas 2D variable-width strokes*
    - **Palette**: `#fffaf0` paper, `#1c1c1c` ink, `#ff595e`, `#1982c4`, `#ffca3a`.
    - **How to Draw**: `24fps` animated on twos; cycle 3 seeded jitter variants per line for boil. Fast moves use smear frames; big actions get 4–6 frames of anticipation; variable-width ink strokes.
    - **Avoid**: 60fps vector tweening, perfect circles, text standing in for acting.

14. **Pixel Art & Retro Game** (`pixel_art`) — *Canvas `320x180` scaled 6x nearest-neighbour*
    - **Palette**: `#1a1c2c`, `#5d275d`, `#b13e53`, `#ef7d57`, `#ffcd75`, `#a7f070`, `#38b764`, `#41a6f6`.
    - **How to Draw**: Render to `320x180` buffer and scale `6x` with `imageSmoothingEnabled = false`. Bayer dithering for shading; sprites step at `8–12fps`; whole-pixel camera snaps; pixel font in bordered dialogue boxes.
    - **Avoid**: Mixed pixel sizes, blurry scaling, anti-aliased edges, sub-pixel motion.

15. **VHS, Film & CRT Eras** (`vhs_crt`) — *Canvas / Three.js + seeded post-pass*
    - **Palette**: `#120f1d` bg, `#ff3fa4`, `#00e5ff`, `#ffd166`.
    - **How to Draw**: Commit to one era (1920s film / 1980s VHS / 1990s camcorder). Seeded per-frame grain, scanlines, `2–3px` chroma shift, occasional tracking line, chrome title moment. Keep underlying composition clear.
    - **Avoid**: Stacking all retro effects at once, glitch tearing over key text.

16. **Toy & Material 3D** (`toy_3d`) — *Three.js physical materials + soft studio lighting*
    - **Palette**: `#f6e6e4` pastel bg, `#ff8fab`, `#7bdff2`, `#b2f7ef`, `#fcbf49`.
    - **How to Draw**: One large key + fill light, matte/soft-gloss materials, shallow DOF on hero object. Objects land with weight (fast in, 2 small settles) and contact shadows. Fixed seed for procedural geometry.
    - **Avoid**: Chrome everything, hard black shadows, floating objects without contact shadows.

17. **Vertical Social Captions** (`vertical_captions`) — *HTML + CSS / Canvas (`1080x1920`)*
    - **Palette**: `#000000`, `#ffffff`, `#ffe600` highlight, `#ff2e63` stamp.
    - **How to Draw**: Everything inside middle **80%** safe zone. Chunky 1–4 word captions with thick outline popping on each spoken beat with a 6-frame scale overshoot; 1 highlighted word per caption. First second must hook sound-off.
    - **Avoid**: Long sentences, text in bottom 15%, small type.
