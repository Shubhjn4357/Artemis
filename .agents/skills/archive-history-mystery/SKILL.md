---
name: archive-history-mystery
description: Archived Viral Niche #2 — Animated History, Dark Mystery & Mythological Lore ("OverSimplified × Sam O'Nella" style) with bold ink + vintage parchment brush, 3-frame line boil, animated map routes, breadcrumb retention, and cinematic/comedic sound design. Activate when the user says "use the archive skill".
---

# Archive Skill: Animated History, Dark Mystery & Mythological Lore

> **Status:** Archived by user request (`2026-12-04`) to activate when the user says **"use the archive skill"**.

## 1. Niche Profile & Monetization Target
- **Format:** High-stakes historical breakdowns, dark mysteries, and mythological lore framed as fast-paced storytelling with deadpan comedic relief.
- **Reference Styles:** *OverSimplified* (dramatic geopolitical stakes, recurring visual gags, map transitions, "To be continued..." cliffhangers) × *Sam O'Nella Academy* (dry deadpan shock humor, crude expressive stick/sketch figures).
- **Estimated Long-Form RPM:** **$4.00 – $9.00+** (Education/Documentary bracket, high advertiser trust, strong sponsor fit: VPNs, Audible, strategy games).

## 2. Visual & Brush Specification
- **Palette:** Vintage parchment (`#F4ECD8` / `#E8D8B8`), deep charcoal ink (`#18181B`), crimson highlight (`#B91C1C`), muted gouache accents (`#1D4ED8`, `#D97706`, `#15803D`), dark dossier mode (`#0F172A`) for mystery beats.
- **Brush & Line Boil:**
  - Bold variable-width ink outlines + subtle paper grain overlay.
  - **3-frame Line Boil** (step `seededRand` outline jitter every 3–4 frames at 24–30fps) on callout text, arrows, and character shock reactions.
- **2.5D & Map Assets:**
  - Hand-drawn animated map routes (`sketchArrow`, dotted invasion/travel paths, pulsing pins).
  - Multi-layer 2.5D character cutouts with separate hair, expression, mouth, and historical prop sheets.

## 3. Storytelling & Retention Structure
- **0–3s Cold Open (*In Media Res*):** Start mid-crisis or with an unbelievable historical fact—never a channel intro.
- **2–4s Visual Reset Rule:** Every 2–4 seconds, shift framing (map zoom, character reaction cut, parchment stamp, or kinetic callout).
- **Audio-Visual Contrast:** Visuals show the *ironic/absurd* subtext while the narrator delivers the deadpan fact.
- **Breadcrumb Cliffhangers:** Every 45–60s, tease the next escalation (*"Which would have been fine... except for ONE tiny detail."*).

## 4. Sound Design & Voice
- **Voices:** Dramatic Indian/Global English (`en-IN-PrabhatNeural`, `en-IN-NeerjaNeural`) or Hinglish (`hi-IN-MadhurNeural`, `hi-IN-SwaraNeural`) depending on target audience.
- **Foley & Mix:** Paper-flip/whoosh transitions, wax-seal stamp thud, dry comedic record-scratch/pop on punchlines, subtle orchestral/tension underscore ducked `-18 dB` under speech.

## 5. Mandatory 4-Gate Self-Rating Loop (`>= 9.0 / 10` Required)
Before advancing to the next stage, **honestly score** each deliverable out of 10 and iterate until **every pillar scores `>= 9.0 / 10`**:
1. **Script Viral Score (`>= 9.0/10`):** Pattern-interrupt 0–3s hook, open curiosity loops, conversational Devanagari Hindi, binary comment trigger.
2. **Character & Connected Style Score (`>= 9.0/10`):** Period-accurate, high-detail character sheets matching the 2.5D/3D background world (never simple toy blobs).
3. **Voiceover & Sound Design Score (`>= 9.0/10`):** Zero synthetic buzz/static, natural breathing pauses, dynamic pitch/emotion shifts, clean contextual foley.
4. **Storyboard & Frame QA Score (`>= 9.0/10`):** Action-driven multi-pose scenes (running, climbing, writing, digging, teaching — never static talking heads), clean GrabCut alpha mattes, multi-angle Blender-style camera paths, cast shadows, scene-matched rim lighting, background-free kinetic captions. Always render & inspect before publishing.

## 6. Repo Execution Checklist (When Activated)
1. Check `src/animation_studio/script_tracker.py` (`is_repetitive` + `seed_from_published_records`) before writing the script.
2. Render 16:9 full episode + 9:16 vertical Shorts via `oversimplified_canvas.html` / `handdrawn_comedy_canvas.html` + `src/universal_studio/effects_renderer.py`.
3. Inspect keyframe contact sheets before full render.
4. Upload to Google Drive folder `the stickman` (`src/drive_uploader.py`) and enqueue `public` YouTube upload (`src/animation_studio/upload_scheduler.py`).
