---
name: tech-hinglish-hybrid
description: Create @techsimplifiedbykt-style Hinglish Tech & Engineering Explainer Shorts (9:16) combining 3D story scenes (Three.js + rigged GLB characters) with 2D hand-drawn dark-grid technical schematics (handdrawn_2d.html), Hinglish narration (hi-IN-MadhurNeural), upper-third white + lime-green (#A3E635) kinetic captions, micro-HUD tags, -14 LUFS mastering, and SQLite script deduplication. Use when asked to create a Hinglish tech reel/short or TechSimplified-style explainer.
---

# Tech Hinglish Hybrid Explainer

Produces **1080×1920 @ 24 FPS** vertical Shorts alternating between **3D story scenes** (hook/context) and **2D hand-drawn dark-grid technical schematics** (mechanism breakdown).

## Rules
1. **Never repeat scripts**: Always check `src/animation_studio/script_tracker.py` (`is_repetitive` / `pick_unique_topic`) before generating so `workspace/script_tracker.db` blocks duplicate topics or `>= 78%` similar scripts.
2. **Hinglish Hooked Script Formula**:
   - **Beat 1 (Hook / Bet)**: Relatable Indian everyday scenario or `₹1000` bet (`"Dhoop full hai, phir bhi power cut me light gayab!"`).
   - **Beats 2–4 (Mechanism)**: Fast 2.0–2.5s cuts on `#0A0D12` dark blueprint grid with hand-drawn diagrams (`rooftop_solar`, `sos_112`, `tech_flow`).
   - **Beat 5 (Engineering Payoff)**: Clear takeaway + practical solution.
   - **Beat 6 (CTA)**: Comment-bait question in Hinglish.
3. **Visuals & Typography**:
   - Upper-third (`yRatio: 0.24`) bold white kinetic captions with `#A3E635` lime-green active keyword highlights.
   - Top-left `• LOCATION • TIME` pill + top-right `TAG` pill (no countdown timer, no boxed banner slop).
   - Voice: `hi-IN-MadhurNeural` (`+2Hz`, `+8%` rate) mastered to `-14 LUFS`.

## Quick Run
```python
from src.animation_studio.what_if_pipeline import render_hinglish_tech_master
res = render_hinglish_tech_master("rooftop_solar", width=1080, height=1920, fps=24)
```

## Key Files
- `src/animation_studio/what_if_pipeline.py` (`HINGLISH_TECH_PRESETS`, `generate_hinglish_tech_episode`, `render_hinglish_tech_master`)
- `src/animation_studio/handdrawn_renderer.py` (`render_handdrawn_hinglish_episode` — unified 3D + 2D FFmpeg pipe)
- `src/animation_studio/hybrid_renderer/handdrawn_2d.html` (2D hand-drawn sketch & diagram engine)
- `src/animation_studio/script_tracker.py` (SQLite deduplication DB)
