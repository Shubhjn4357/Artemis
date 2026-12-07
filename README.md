# ArtemisStudio 🎬⚡

> **ArtemisStudio — Local-First AI Viral Video Production & NLE Engine** optimized for Windows 11 CPU/iGPU (Intel 11th Gen i5, 8GB RAM, Intel Iris Xe).
> Combines Next.js 16 App Router, FastAPI, FFmpeg Quick Sync Video (QSV), CTranslate2 Whisper, and MediaPipe BlazeFace for 100% free, local viral video production with zero cloud subscription fees.

---

## ⚡ Quick Start & Setup on Any PC

### 1. Prerequisites
- **Python 3.10 to 3.12** (or 3.14)
- **Node.js 18+ or 20+** (with `npm`)
- **FFmpeg** installed and accessible in system PATH (`ffmpeg -version`)

### 2. Python Virtual Environment
```bash
# Create virtual environment
python -m venv .venv

# Activate on Windows:
.\.venv\Scripts\activate
# (On macOS/Linux: source .venv/bin/activate)

# Install Python dependencies
pip install -r requirements.txt
```

### 3. Node.js Dependencies
```bash
# Install root, web frontend, and Remotion packages
npm install
cd web && npm install && cd ..
cd remotion-studio && npm install && cd ..
```

### 4. Run Studio (Frontend + Backend)
```bash
npm run dev
# Or for the complete dashboard & editor:
npm run full:dev
```

- **Next.js Studio Frontend:** [http://localhost:3000](http://localhost:3000)
- **FastAPI Backend & Swagger Docs:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

---

## 🛠️ CLI Script Commands

| Command | Action |
| :--- | :--- |
| `npm run dev` | Boots FastAPI (`:8000`) and Next.js (`:3000`) concurrently via `cli.js` |
| `npm run full:dev` | Boots the full pipeline studio (CLI args optional; operate all pipelines via App UI) |
| `npm run dev:backend` | Starts only the Python FastAPI server on `http://127.0.0.1:8000` |
| `npm run dev:frontend` | Starts only the Next.js dev server on `http://localhost:3000` |
| `npm test` | Executes the complete 71-test Pytest suite inside `.venv` |
| `npm run build` | Compiles the Next.js production build (`web/`) |

---

## 🏗️ Architecture & Tech Stack

```
┌────────────────────────────────────────────────────────┐
│             Next.js 16+ Full-Stack UI (web/)           │
│   Tailwind CSS • TypeScript • Lucide Icons • Turbopack │
├────────────────────────────────────────────────────────┤
│           Next.js API Rewrite Proxy (/api/backend)      │
└───────────────────────────┬────────────────────────────┘
                            │ HTTP & WebSockets
┌───────────────────────────▼────────────────────────────┐
│            FastAPI Server (src/web_studio/)            │
│   Lifespan Loops • Chunked File Upload • REST APIs     │
├────────────────────────────────────────────────────────┤
│             Local Video Pipeline Engine                │
│ ├─ QSV Hardware Acceleration (h264_qsv, 140+ FPS)      │
│ ├─ BlazeFace 9:16 Smooth Auto-Reframe (MediaPipe)      │
│ ├─ Multi-Track NLE Timeline Engine (timeline_engine.py)│
│ ├─ CTranslate2 INT8 Whisper Speech Transcription       │
│ ├─ Master Vocal Warmth & Auto-Ducking (-14dB)          │
│ ├─ Word-Level ASS Animated Captions (Hormozi, Neon)    │
│ └─ Memory Pressure Guard (utils/resource_guard.py)     │
└────────────────────────────────────────────────────────┘
```

---

## 📱 Page & Feature Guide

### 1. Ingest & Videos Dashboard (`/dashboard`)
- **Omni-Link Input**: Paste video URLs from YouTube, Twitch, Google Drive, Dropbox, Loom, or direct `.mp4`/`.mov` files.
- **YouTube 1-Click Connect**: Link your YouTube channel with auto-fetch and chapter marker recognition.
- **Local File Picker**: Drag-and-drop or select local video files with chunked streaming directly to workspace.
- **Retention Strategy Selector**: Choose between **Viral Shorts (AI Hook)**, **Gameplay Split-Screen**, or **Podcast Two-Speaker**.
- **Videos Catalog**: Displays project history, source badges, status pills, and direct navigation into extracted shorts.

### 2. All Clips Review Feed (`/clips`)
- **9:16 Portrait Video Player**: High-definition preview player with custom scrubbing and duration chips.
- **Virality Scoring**: Each clip receives a calculated virality score (e.g. `🔥 96`), hook velocity score, and pacing rating.
- **Dual Tab Inspector**:
  - **Why This Goes Viral**: AI breakdown detailing curiosity hook strength, auditory momentum, and emotional resolution.
  - **Synchronized Transcript**: Word-by-word dialogue transcript where clicking any word seeks the video directly to that timestamp.
- **Export Actions**: Edit in Studio Timeline or download 9:16 MP4 directly.

### 3. Pro NLE Multi-Track Timeline Editor (`/editor/[id]`)
- **Visual Effects Rail**: Categorized library of trending effects (**Sharpen Edges**, **Retro Shake**, **Diamond**, **Betamax**, **Dizzy Zoom**) with filter tags (`blur`, `zoom`, `retro`, `shake`, `rainbow`).
- **Layered Multi-Track Timeline**:
  - Track 1: **FX Layer** (Active visual effect filters and punch-ins).
  - Track 2: **Captions & Pill Subtitles** (Dynamic word-synced subtitles).
  - Track 3: **Master 9:16 Video Track** (Primary video sequence with time ruler and scrubber).
  - Track 4: **Audio & Ducking Track** (Master vocal warmth + background music ducking).
- **Transport Controls**: Play/pause, 5-second rewind/forward, zoom slider `[-] ── [+]`, and `[ IN ]` / `[ OUT ]` trim handles.
- **Canvas Viewport**: 60 FPS HTML5 `<canvas>` rendering upper-third hook headlines and spoken-word pill-box anchors.
- **Intel QSV Hardware Export**: One-click render compiling the entire timeline into deliverable video via hardware acceleration.

### 4. Brand Templates & Subtitle Styler (`/templates`)
- **Live 60 FPS ASS Preview**: Simulates animated word-level highlighting with customizable font sizes ($32\text{px} - 64\text{px}$).
- **6 Built-in Styles**: Hormozi Viral, MrBeast Pop, Neon Cyber, TikTok Pink, Minimal Modern, and Cinema Classic.

### 5. Social Scheduler & Auto-Publisher (`/scheduler`)
- **Multi-Platform Release Queue**: Schedule clips to TikTok, YouTube Shorts, and Instagram Reels.
- **AI Tag Generator**: Generates optimal hashtag bundles based on topic and hook keywords.
- **Peak Retention Scheduling**: Recommends release time slots based on platform engagement curves.

### 6. Hardware & Minutes Center (`/usage`)
- **Real-Time Telemetry**: Live monitor for Intel Quick Sync Video encoder, DirectML, and available system RAM.
- **Resource Guard**: OOM protection dynamically adjusting Remotion workers to stay comfortably within 8GB boundaries.
- **Cost Calculator**: Tracks \$0 local computing expenses compared to standard cloud services (\$120+/mo).

### 7. Studio Settings (`/settings`)
- Configurable output directory, target framerates (30/60 FPS), Whisper model scale (`tiny.en`, `base`, `small`), and Gemini API keys.

---

## 🧪 Verification & Testing

Run all 71 unit and integration tests across the video engine:

```bash
npm test
```

Test coverage includes:
- `test_projects_and_timeline.py`: Project catalog lifecycle & multi-track filter graphs
- `test_hw_accel.py`: Intel Quick Sync (`h264_qsv`) and DirectML detection
- `test_reframe.py`: MediaPipe BlazeFace tracking and split gameplay dispatch
- `test_subtitle_styler.py`: Word-level ASS subtitle formatting and hook headline cards
- `test_long_to_shorts.py`: Virality scoring, hook energy detection, and NMS non-overlap
- `test_resource_guard.py`: Memory pressure tiers and thermal throttling safeguards
- `test_web_studio_api.py`: FastAPI endpoints, chunked file upload, and timeline compilation

---

## 🔒 Resource Guard & Hardware Constraints

Designed specifically for Windows 11 machines with **Intel Iris Xe graphics and 8GB RAM**:
- **Zero OOM Crashes**: `utils/resource_guard.py` continuously monitors available memory and frees Whisper caches if memory drops below critical thresholds.
- **Intel QSV Hardware Encoding**: Video rendering uses `h264_qsv` (with automatic `libx264` fallback), keeping CPU consumption low and rendering at 140+ FPS.
- **Chunked File Transfers**: Large video uploads are written to disk in 1MB chunks, consuming less than 50MB RAM during ingestion.

---

## 📄 License

MIT License. Designed and built with Google Antigravity.
