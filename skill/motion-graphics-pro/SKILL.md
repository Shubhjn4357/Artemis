---
name: motion-graphics-pro
description: Unified Professional Motion Graphics & Instagram/After Effects-Style Compositing Skill. Implements frame-shrink PiP orbits, 3D perspective timeline stacks, curved arrow callouts, letter-by-letter/word-by-word/reveal/fade/bounce/slide/shader animations, and clean light-studio & dark-editorial aesthetics with zero AI slop.
---

# Motion Graphics Pro (Unified Master Skill)

## Supported Animation Styles (`animation_style`)
1. `reveal` — Smooth directional clip-mask wipe (`ctx.clip()`).
2. `fade` — Cubic-eased opacity ramp (`0 -> 1`).
3. `bounce` — Spring overshoot (`1 - 2^(-10t) * cos(...)`).
4. `slide` — Eased horizontal/vertical glide (`easeOutCubic`).
5. `word_by_word` — Words pop/highlight in sync with Whisper word timestamps.
6. `letter_by_letter` — Staggered character-by-character reveal with optional typing cursor bar.
7. `frame_shrink` — Smoothly shrinks full-screen video (`1.0 -> 0.30`) into a circular/rounded floating PiP frame over a light studio grid while icon pills orbit around it.
8. `shader_glow` — Cached GLSL / metallic light sweep accent.

## Placement & Composition Rules (Learned from `DfeqVDfRVSu`)
- **Never hide headlines behind the speaker's head**: Place kinetic headlines cleanly **above** the subject with a curved arrow, or use `frame_shrink` to shrink the speaker into a floating circular avatar.
- **No boxy text rectangles**: Render crisp typography with subtle drop shadow or clean studio contrast—never wrap captions/titles in heavy opaque boxes.
- **3D Perspective Track Stacks**: Use perspective-tilted (`transform(1, -0.14, 0.35, 0.9, ...)`) dark pill bars on light studio grids for feature/timeline breakdowns.
- **Strict CFR & Audio**: Constant `30fps` CFR and `-14 LUFS` vocal mastering on every export.
