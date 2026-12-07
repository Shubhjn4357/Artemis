# 02. Color Grading & DaVinci Resolve Tools

## Color Controls
1. **Primary Wheels (Lift / Gamma / Gain)**:
   - `lift` (Shadows RGB offset `-0.5..0.5`) -> FFmpeg `colorbalance=rs:gs:bs`
   - `gamma` (Midtones RGB offset `-0.5..0.5`) -> FFmpeg `colorbalance=rm:gm:bm`
   - `gain` (Highlights RGB offset `-0.5..0.5`) -> FFmpeg `colorbalance=rh:gh:bh`
2. **Primary Sliders**:
   - `exposure` (`-1.0..1.0`) -> FFmpeg `eq=brightness`
   - `contrast` (`0.5..2.0`) -> FFmpeg `eq=contrast`
   - `saturation` (`0.0..2.0`) -> FFmpeg `eq=saturation`
   - `temperature` (`-100..100`) & `tint` (`-100..100`) -> FFmpeg `colortemperature` / RGB balance
   - `vignette` (`0..1`), `blur` (`0..10`), `sharpen` (`0..2`) -> FFmpeg `vignette`, `gblur`, `unsharp`
3. **Built-In LUT & Film Presets**:
   - `Rec.709 Clean`, `Teal & Orange Cinema`, `Moody Noir`, `Warm Kodak`, `Hyper Pop Shorts`, `PS1 Retro`
4. **Live Scopes**: Real-time Luma Waveform / RGB Parade histogram sampled from the active preview frame.
