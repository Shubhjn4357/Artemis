---
name: mg-ui-morph
description: Dribbble-level 1-shape UI Morph & Beat-Grid Motion Skill for Antigravity/Gemini. One container morphing size, radius, and color across 8-12 UI states (button, loader, player, slider, toggle, tabs, chart, command palette, toast) driven by closed-form springs inside seek(t) and Playwright 4-subframe tmix motion blur.
---

# Motion Graphics Category: UI Morph & Interactive Systems

## Core Rules
- **Pure `seek(t)` / `window.renderAt(t)`**: Every style, position, radius, and opacity is a pure function of time `t`. Zero CSS transitions, zero `setTimeout`, zero per-frame state.
- **Closed-Form Springs**: Multi-target values sum closed-form step responses so scrubbing or seeking to any `t` is exact.
- **Edge-Split Liquid Indicators**: Toggle knobs and tab indicators ride separate springs on leading vs trailing edges so they stretch naturally during motion.
- **Direct-Manipulation Cursor**: Real cursor clicks and drags drive every state change on a 120 BPM beat grid.
- **Banned**: Bouncy easing, particle bursts, glows, gradients on UI chrome, mismatched icon strokes, `will-change` on scaled text.
- **Variants**: (A) Light warm-gray Geist monochrome, (B) Dark macOS automation window (`DfeqVDfRVSu` style), (C) 3D perspective-tilted timeline stack.
