---
name: universal-video-studio
description: Master Skill (UAVS-001) for autonomous video research, storytelling, art direction, animation, tool selection, and multi-engine production across 2D, 3D, motion graphics, AI-assisted, and hybrid video.
---

# UNIVERSAL AGENTIC VIDEO STUDIO (UAVS-001)

## Core Principle
Understand the story first. Design the visual language second. Select the production technology third. Create and verify the final video last. Never force every project into the same visual template.

## Three-Layer Architecture
1. **Layer 1 — Creative Intelligence** (`src/universal_studio/planner.py`): Story, research, narrative structure, genre, dynamic `visual_identity.json`, color tokens, typography, and art direction.
2. **Layer 2 — Production Intelligence** (`src/universal_studio/engines/`): `VideoEngine` adapter interface (`initialize`, `create_scene`, `generate_assets`, `animate`, `render`, `validate`) implemented by `RemotionEngine`, `BlenderEngine`, `ThreeJsEngine`, `CanvasEngine`, `AIVideoEngine`, and `HybridEngine`.
3. **Layer 3 — Quality Intelligence** (`src/universal_studio/qa_gates.py`): Frame inspection, continuity, audio loudness/clipping checks, storytelling validation, FFprobe verification, and 10-point scoring (Gates A–E).
