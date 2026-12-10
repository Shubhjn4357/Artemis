---
name: motion-graphics-remotion
description: Remotion React/TypeScript motion graphics skill for programmatic intros, UI motion, data charts, and audio-synced compositions inside `remotion-studio/`.
---

# Motion Graphics: Remotion React Engine

## Workflow
1. Write typed props (`remotion_props.json`) via `RemotionEngine.prepare_project()`.
2. Use `useCurrentFrame()` and `spring()` / `interpolate()` inside `remotion-studio/src/` React components.
3. Render deterministically via `npx remotion render src/index.ts <CompositionId> <out.mp4> --props=...`.
