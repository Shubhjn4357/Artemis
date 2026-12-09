# Artemis Studio — Repository & Infrastructure Audit

## 1. Deployment Topology & Connectivity Root Causes Fixed
- **Frontend**: Next.js 16 (App Router) deployed via OpenNext on Cloudflare Workers (`web/wrangler.jsonc`) with Drizzle LibSQL/D1 (`web/lib/db/client.ts`).
- **Backend**: Python FastAPI (`src/web_studio/server.py`) mounted under Gradio `/hf-ui` (`app.py`, port `7860`) for Hugging Face ZeroGPU + `/data/hf_cache` storage.
- **Root Causes Uncovered**:
  1. `web/app/api/[...path]/route.ts` lacked request timeouts (`maxDuration = 300`), forwarded hop-by-hop/Cloudflare `cf-*` headers (triggering Worker->HF loop/522 failures), and retried consumed `req.body` streams.
  2. `web/lib/backend-url.ts` cached DB backend URL (`_cachedDbBackendUrl`) without invalidation on `POST`/`DELETE /api/settings/backend-url`, while `web/app/settings/page.tsx` blocked behind `<PageSkeleton />` on `/api/preferences` and `cloud-gpu-models.tsx` swallowed `/api/gpu/status` errors silently.
  3. `src/web_studio/routes_gpu.py` ran synchronous HF downloads and torch diffusion calls directly inside `async def` handlers instead of `asyncio.to_thread(...)`, stalling the Uvicorn event loop.
  4. `web/app/api/queue/status/route.ts` and `web/app/api/automation/[...action]/route.ts` polled without short timeouts, blocking initial page navigation.

## 2. Filmmaking Pipeline Root Causes Uncovered
  1. **Hardcoded Templates & Concept Confusion**: `src/web_studio/llm_script_writer.py` (`_synthesize_from_research`) and `src/reference_engine/natural_narration.py` contained static templates and uncleaned RSS headlines (`"Recent coverage: ... - BBC"`), causing prompts like *"invisibility"* to drift or echo raw prompt text.
  2. **Unconnected Character & Visual Generation**: `src/autopilot/video_producer.py` routed un-cached jobs to stock `"abstract neon"` B-roll (`src/autopilot/asset_manager.py`) or skipped Playwright Chromium (uninstalled in `Dockerfile`), producing particle loops instead of a consistent protagonist.
  3. **Timing Contract Desync & Fragmented Captions**: Inspected `media_1796798887491_13c26804.mp4` (`60.0s` video vs `52.22s` audio) showed audio and video streams were assembled without a single shared master timeline, while captions split blindly by `max_words_per_beat = 3`.
