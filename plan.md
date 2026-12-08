# NEXUS Viral Autopilot: System Upgrade Plan

The right approach is to build an autonomous research-to-video-to-publishing engine, not another video editor. Once enabled, it should discover opportunities, compare niches, select a winner, create videos, run quality checks, generate metadata, and publish to connected accounts automatically.

## Four Technical Realities
1. Vertical video is `9:16` (`1080 × 1920`), `16:9` is landscape. YouTube categorizes square or vertical videos up to three minutes as Shorts.
2. Cloudflare Workers Free has a `10 ms` CPU limit per request and `128 MB` memory — it handles the frontend, Zod-validated API gateway, auth, and lightweight D1/cron scheduling, never FFmpeg or Python inference.
3. Hugging Face ZeroGPU's free tier provides five minutes of GPU usage per day, and free Spaces sleep when inactive — jobs must persist with checkpoints and resume automatically without duplicating published outputs.
4. YouTube's API developer policies prohibit downloading/storing YouTube audiovisual copies via the API, and minimal edits fail reused-content monetization — the pipeline uses licensed source assets (Pexels, Freesound, CC0, creator-authorized media) and original storytelling.

## Phase 0 Discovery Audit (Existing Repository)
- **Frontend & Gateway (`web/`)**: Next.js 16 App Router + Cloudflare Workers (`web/wrangler.jsonc`, `crons: ["*/5 * * * *"]`), Cloudflare D1 (`artemis-db`, `web/lib/db/schema.ts`, Drizzle migrations `0000` & `0001`), existing auth (`web/lib/auth-client.ts`, `/api/auth/*`), Cron Dispatcher (`web/app/api/cron/dispatch/route.ts`), and `StudioSurface` UI components (`web/components/studio/studio-surface.tsx`).
- **Python Backend (`src/`)**: FastAPI (`src/web_studio/server.py`) deployed on Hugging Face Spaces (`app.py`), `/data` persistent mount (`src/config.py`: `HF_HOME=/data/hf_cache`, `WORKSPACE_DIR=/data/workspace`, `OUTPUT_DIR=/data/output`), existing ZeroGPU model manager (`src/web_studio/hf_gpu_service.py`: Qwen 2.5 1.5B, Qwen 2.5 VL 3B, Wan 2.1 T2V 1.3B, Faster Whisper Small), B-Roll (`src/web_studio/broll_service.py`), OAuth & Publishing (`src/social_hub/publisher.py`, `src/youtube_uploader.py`, `src/youtube_quota_manager.py`).

## Target Architecture
- **Cloudflare Workers / Next.js (`web/`)**:
  - New `/autopilot` tab (`Autopilot` in sidebar + `⌘K`), preserving all existing routes and auth.
  - Zod-validated `/api/automation/*` proxy routes + Drizzle D1 persistence & cron trigger hook.
  - Animated SVG research pipeline driven strictly by live backend state (zero fake animation when paused/idle).
- **Python Backend (`src/autopilot/` + `src/web_studio/routes_automation.py`)**:
  - `research_connectors.py`: YouTube Data API (`search.list`, `videos.list`), Podcast RSS feeds, Reddit public JSON/API, Public News RSS, optional Google Trends.
  - `discovery.py`: 15-candidate discovery across Batch A (Tech & Knowledge), Batch B (Human Interest & Conversations), Batch C (Entertainment & Animated Stories), plus emerging out-of-seed candidates.
  - `tournament.py`: 3-Stage Ranking Tournament (`3x5 -> 9 -> 3 -> 1 winner + 2 alternatives`) with 100-point scoring matrix, copyright eligibility gate, penalties, and 3-angle concept generation.
  - `store.py`: Durable SQLite state store in `WORKSPACE_DIR / "nexus_autopilot.db"` (persisting `AutomationConfig`, `ResearchCycle`, `ResearchCandidate`, `TrendEvidence`, `RankingSnapshot`, `ContentOpportunity`, `StoryPlan`, `MediaAsset`, `AssetLicense`, `VideoJob`, `VideoArtifact`, `PublishingJob`, `PlatformConnection`, `PerformanceSnapshot`, `AutomationEvent`, `ModelBenchmark`).
  - `models_orchestrator.py`: Lazy-load, GPU quota-aware orchestrator + benchmark runner for the 4 installed `/data` models (Qwen 2.5 1.5B, Qwen 2.5 VL 3B, Wan 2.1 T2V 1.3B optional, Faster Whisper Small) with CPU fallback and checkpoint reuse.
  - `story_engine.py`: High-retention storytelling (`0-2s`, `2-6s`, `6-15s`, `15-30s`, `30-45s`, loop), multi-hook scoring (clickbait rejection), and selective meme/SFX cues.
  - `asset_manager.py`: Licensed asset & SFX registry (`asset_id`, `source_url`, `creator`, `license_type`, `commercial_usage`, `modification_permission`, `attribution_text`, `download_date`, `file_hash`) + procedural FFmpeg SFX/motion generators for offline/fallback safety.
  - `video_producer.py`: Python FFmpeg `1080x1920` `9:16` 30fps H.264/AAC `yuv420p` `faststart` production engine with animated ASS subtitles, zoom/Ken Burns, B-roll, and SFX mix.
  - `qa_and_metadata.py`: Automated FFprobe technical QA, content/rights QA, and platform-independent YouTube & Instagram metadata generation.
  - `publisher.py`: Idempotent YouTube Data API (`videos.insert`) & Instagram Graph API Reels (`media` + `media_publish`) coordinator with per-platform status & retry isolation.
  - `learning.py`: Performance feedback tracker adjusting niche/format/hook priority weights from real metrics.
  - `coordinator.py`: Persistent 16-state machine (`IDLE -> DISCOVER -> RESEARCH -> RANK -> SELECT -> PLAN -> SOURCE -> TRANSCRIBE -> GENERATE -> RENDER -> QUALITY_CHECK -> METADATA -> PUBLISH -> VERIFY -> LEARN -> NEXT_CYCLE`) with idempotency, exponential backoff, kill switch, and checkpoint resume.

## Implementation Phases
- [x] **Phase 0**: Existing architecture, DB, `/data` mount, and integration audit + `plan.md`
- [x] **Phase 1**: Research connectors (`YouTube`, `Podcast RSS`, `Reddit`, `News RSS`, optional `Google Trends`) and 15-candidate discovery
- [x] **Phase 2**: Three-stage ranking tournament and topic/concept selection
- [x] **Phase 3**: Persistent automation coordinator, SQLite store, idempotency, and kill switch
- [x] **Phase 4**: Installed model orchestration & benchmarking (`/data` cache reuse, ZeroGPU quota guard)
- [x] **Phase 5**: High-retention storytelling & hook-generation engine
- [x] **Phase 6**: Asset licensing, SFX & B-roll manager
- [x] **Phase 7**: Python FFmpeg 9:16 video production engine
- [x] **Phase 8**: Automated FFprobe QA & platform-independent metadata generation
- [x] **Phase 9**: Official YouTube & Instagram publishing coordinator with duplicate prevention
- [x] **Phase 10**: Continuous learning engine from published performance metrics
- [x] **Phase 11**: `/api/automation/*` Python + Next.js Zod routes & minimal Autopilot UI (`/autopilot`)
- [x] **Phase 12**: Real unit/integration/failure/FFprobe tests, TypeScript check, Next.js build, and deploy
