# AGENTS.md — Universal Agentic Video Studio

When a user requests video creation, animation, storytelling, or rendering:
1. Activate the **Universal Agentic Video Studio** master skill at `skills/universal-video-studio/SKILL.md` (and `.agents/skills/universal-video-studio/SKILL.md`).
2. Follow the three-layer architecture in `src/universal_studio/`:
   - **Creative Intelligence**: `classify_and_plan()` -> `creative_brief.md` + `visual_identity.json` + `storyboard.json`
   - **Production Intelligence**: Select the best `VideoEngine` adapter (`remotion`, `blender`, `threejs`, `canvas`, `ai_video`, `hybrid`)
   - **Quality Intelligence**: Run `run_quality_gates()` (Gates A–E + numeric score) and inspect rendered frames before final delivery.
3. Never repeat scripts: always check and record via `src/animation_studio/script_tracker.py`.
