# 04. NLE Timeline, Filters, Transitions & Audio

## Multi-Track Timeline Architecture
1. **Track 1 — Video / Shots**: Shot filmstrips with cut/split, trim In/Out, speed (`0.5x..2.0x`), `"Editing"` badge for targeted AI shot regeneration.
2. **Track 2 — B-Roll & Motion Overlays**: Picture-in-picture or full-frame cutaways & motion templates.
3. **Track 3 — Narration & Voice**: AI-synthesized or recorded voiceover pills per shot.
4. **Track 4 — Audio & Music**: Waveform display, volume gain, mute, ducking under narration.
5. **Track 5 — Captions**: Editable word/phrase caption blocks.

## Transitions & Filters
- **Transitions**: `Cut`, `Cross Dissolve`, `Whip Pan`, `Zoom Punch`, `Flash` (`xfade` in FFmpeg).
- **Filters**: `Film Grain`, `Glow`, `Sharpen`, `Gaussian Blur`, `Vignette`, `Chromatic`.
