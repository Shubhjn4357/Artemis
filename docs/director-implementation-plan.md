# Director Orchestrator & Evaluation Implementation Plan

## Multi-Agent State Machine (`src/video_engine/director_state.py`)
States persisted in SQLite (`WORKSPACE_DIR/director_state.db`):
`CREATED` -> `RESEARCHING` -> `CHARACTER_DESIGN` -> `CREATIVE_DEVELOPMENT` -> `SCRIPT_REVIEW` -> `STORYBOARD_CREATION` -> `MODEL_SELECTION` -> `PRODUCTION_REVIEW` -> (`DRAFT_GENERATION` / `FINAL_GENERATION`) -> `AUDIO_PRODUCTION` -> `EDITING` -> `FINAL_RENDER` -> `EXPORT_QA` -> `COMPLETED` (or `REVISION_REQUIRED` / `FAILED`).

## Targeted Revision Loop
- `story_failure` -> Creative Director + Scriptwriter
- `character_inconsistency` -> Character Director + Model Supervisor (regenerate affected shot only)
- `wrong_visual` / `weak_camera` -> Storyboard Director + Cinematographer + Model Supervisor (preserve approved & locked shots via `director_shots.locked`)
- `audio_sync` / `caption_failure` -> Audio Director + Film Editor (preserve approved video shots)

## Audience Analysis vs Technical Quality (`src/video_engine/audience_analyst.py`)
Separates `production_quality_score` from `predicted_performance_score` (5s hook ECR proxy + duration-normalized retention curves) and stores real publishing metrics in `audience_outcomes` (`POST /api/director/analytics`, `GET /api/director/analytics`) for empirical calibration.
