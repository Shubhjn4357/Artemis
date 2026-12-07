# 03. Keyframe Animation, Motion Templates & After Effects Compositing

## Keyframe Interpolation Engine (`web/lib/editor/keyframe-engine.ts`)
- **Animatable Properties**: `x`, `y`, `scale`, `rotation`, `opacity`, `blur`.
- **Easing Curves**: `linear`, `easeIn`, `easeOut`, `easeInOut`, `cubicBezier(0.22, 1, 0.36, 1)`, `spring`.
- **Evaluation**: `evaluateTrack(keyframes, timeSec, defaultValue)` performs binary/linear segment lookup and eased interpolation at 60fps.

## Motion Templates (MOGRT-Style Presets)
1. **Kinetic Hook Title**: Scale pop-in (`0.8 -> 1.05 -> 1.0`) + opacity fade at top safe-zone.
2. **Creator Lower Third**: Slide-in from left with accent pill & subtitle.
3. **Beat Punch Zoom**: Subtle `1.0 -> 1.08 -> 1.0` scale pulse synced to shot cuts.
4. **Word-Pop Caption Card**: High-contrast pill overlay with animated active highlight.
