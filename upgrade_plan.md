# BLOCKTOON STORYTIME 3D — STUDIO UPGRADE PLAN

**Target Preset:** `BLOCKTOON STORYTIME 3D` (9:16 Vertical `1080x1920 @ 30 FPS`, H.264 + AAC)  
**Core Engine:** Existing Three.js WebGL + Playwright + FFmpeg Intel Quick Sync (`h264_qsv`) pipeline (extended with Blocktoon parametric rigs, 10 low-poly environments, 28 reusable clips, viseme lip-sync, and word-highlighted yellow Storytime subtitles).

---

## Phase 1 — Character DNA Registry & Parametric Blocky 3D Character Builder
- **Backend (`src/animation_studio/blocktoon_dna.py`)**:
  - Permanent Character DNA store (`workspace/blocktoon_dna.json`) seeded with 6 reusable series cast members (`leo`, `maya`, `sam`, `chloe`, `coach_dan`, `ms_bell`).
  - Controlled proportion & customization schema: `head_shape` (`square`, `rounded_square`, `rectangular`, `oversized`), `eye_style` (`round`, `large`, `wide`), `iris_color`, `hair_style` (`short`, `spiky`, `curly`, `long`, `side_parted`, `bun`), `clothing_type` (`hoodie`, `jacket`, `shirt`, `shorts`, `trousers`), palette colors, and `voice` (`edge-tts` profile).
- **3D Engine (`src/animation_studio/hybrid_renderer/blocktoon_rig.js`)**:
  - Parametric rounded-cube / beveled geometric character builder (`buildBlocktoonRig`).
  - Separate 3D eyeball sockets, movable iris/pupil spheres, blinking eyelids, expressive eyebrows, and viseme mouth meshes.
  - Smooth slightly-matte `MeshStandardMaterial` bright solid colors with zero random proportion drift across episodes.

## Phase 2 — Reusable Low-Poly Suburban 3D Environment Library (10 Locations)
- **3D Engine (`src/animation_studio/hybrid_renderer/blocktoon_envs.js`)**:
  - 10 modular daylight 3D environments: `suburban_street`, `classroom`, `playground`, `house_interior`, `bedroom`, `kitchen`, `park`, `city_street`, `restaurant`, `office`.
  - Bright daylight sky dome, soft PCF ambient shadows, saturated low-poly trees, colorful houses, sidewalks, roads, desks, and props.

## Phase 3 — 28 Reusable Skeletal Clips, 9-Shape Viseme Lip-Sync & 9:16 Camera System
- **3D Engine (`src/animation_studio/hybrid_renderer/blocktoon_clips.js`)**:
  - 28 blendable clips covering Locomotion (`idle`, `walk`, `run`, `jump`, `stop`, `turn`, `sit`, `stand`, `fall`, `walk_toward`, `walk_away`), Gestures (`point`, `wave`, `gesture`, `arms_crossed`, `shrug`, `head_tilt`, `look_around`, `nod`, `shake_head`, `hands_on_hips`, `face_cover`, `think`), and Emotions (`happy`, `sad`, `angry`, `surprised`, `scared`).
  - 9-Viseme mouth shapes (`A`, `E`, `I`, `O`, `U`, `MBP`, `FV`, `L`, `Neutral`) synchronized to speech energy.
  - 13 native Vertical `9:16` camera presets (Extreme Close-Up, Close-Up, Medium Close-Up, Medium, Full-Body, Wide, Establishing, Over-the-Shoulder, Two-Shot, Low-Angle, High-Angle, Side Profile, POV) + smooth dolly/pan/tracking.

## Phase 4 — Storytime Subtitle Engine & Daily Storytime Episode Generator
- **Subtitle Engine (`src/animation_studio/hybrid_renderer/face_and_fx.js`)**:
  - Bold rounded sans-serif **yellow text with thick black outline**, soft drop shadow, word-by-word active highlighting, pop-in bounce, positioned in mobile-safe lower-middle zone.
- **Daily Story Generator (`src/animation_studio/blocktoon_story_gen.py`)**:
  - 12 story categories, 8-beat narrative arc, story premise deduplication (`workspace/blocktoon_history.json`), automatic scene/camera/clip/expression/SFX assignment using existing Character DNA and Environment IDs.

## Phase 5 — Full 3D Storytime Studio UI & FastAPI Endpoints
- **Backend (`src/web_studio/routes_blocktoon.py`)**:
  - CRUD for Character DNA, Environments, Animation Clips, Story Generation, Live 3D Preview state, and 9:16 `1080x1920 @ 30fps` Render Queue.
- **Frontend (`web/app/animation-studio/page.tsx` + `web/components/animation/`)**:
  - Live interactive 3D WebGL Viewport (`postMessage` real-time character/environment/clip/camera control), Character Creator & DNA Vault, Story Generator, Subtitle Customizer, Timeline/Scene Editor, and Render Panel.

## Phase 6 — Automated QA & 3-Episode Verification
- **Test Suite (`tests/test_blocktoon_studio.py`)**:
  - Validates Character DNA locking, all 28 animation clips, all 10 environments, 9-viseme lip-sync, 9:16 `1080x1920 @ 30fps` export, and generates & verifies 3 distinct storytime episodes.
