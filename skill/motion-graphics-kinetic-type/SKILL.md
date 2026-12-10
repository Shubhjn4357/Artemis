---
name: motion-graphics-kinetic-type
description: Kinetic Typography, 3-Tier Editorial Morph Lockups ('how to / MORPH / text effect'), and Depth-Behind-Subject Hollow Outline ('TEXT BEHIND' + editorial frame) using foreground segmentation.
---

# Motion Graphics: Kinetic Typography & Depth Masking

## Patterns
1. **3-Tier Editorial Morph Lockup**:
   - Tier 1 (kicker): bold accent crimson above.
   - Tier 2 (hero): huge condensed white Impact/display word behind the subject's head/shoulders.
   - Tier 3 (sub): bold accent crimson below + subtle hollow white `stroke` pass on top of the foreground mask.
2. **Tilted Frame + Hollow Outline Depth**:
   - Crisp white rectangular frame behind the subject (`width=6`).
   - Tilted (`-7 deg`) solid white display text behind the subject + hollow white outline (`stroke_width=3`) composited over the foreground mask.
3. **Easing**: Spring overshoot (`1 - 2^(-10t) * cos(...)`) for entry; zero sudden 1-frame pops.
