# Current Unified Generation Pipeline (`src/video_engine/`)

Both **Chat-to-Video Studio** (`src/video_studio/generation_and_export.py`) and **Viral Autopilot** (`src/autopilot/story_engine.py`, `src/autopilot/video_producer.py`) now execute through `src/video_engine/orchestrator.py`:

1. **Intent & Concept Validation (`concept_validator.py`)**: Extracts clean narrative premise (`StoryIntent`), sets explicit `hypothetical_rules` & `forbidden_confusions` (`ConceptTruth` — e.g., invisibility vs X-ray vision), and sanitizes live web research facts.
2. **Character Bible & Reference Pack (`characters.py`)**: Builds one canonical protagonist (`CharacterBible`), renders persistent multi-view PNGs (`front_portrait`, `three_quarter`, `side_profile`, `full_body_front`, `expression_sheet`), and validates inter-frame continuity across clips.
3. **Story Intelligence & Shot Direction (`story_intelligence.py`, `direction.py`)**: Produces causal premise-grounded scripts, converts each scene into `StructuredShotPlan` (camera framing/lens/movement/start->end states, visibility state, continuity graph), and paints bespoke per-scene keyframe PNGs.
4. **Per-Shot Model Router (`providers.py`, `model_router.py`)**: Selects provider per shot (`Seedance 2.5` -> `Kling 4.0` -> `MiniMax H3` / `pi-H3` -> `Wan 2.2` -> `CharacterKeyframeAnimator`) with classified fallback logging (`auth`, `quota`, `timeout`, `unsupported`, etc.).
5. **Audio-First Master Timeline (`audio_timeline.py`)**: Synthesizes per-scene Edge-TTS speech with `WordBoundary` alignment, groups words at natural phrase boundaries, constructs ONE authoritative `MasterTimeline`, normalizes each shot video to exact spoken duration at 30fps, muxes ducked BGM + burned ASS captions, and enforces FFprobe + visual checks (`quality.py`).
