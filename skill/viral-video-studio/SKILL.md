---
name: viral-video-studio
description: Local-first AI Viral Video Production & Editing Studio in Python + Node.js (Remotion + FFmpeg) optimized for Windows 11 CPU (Intel i5 11th Gen, 8GB RAM, Intel Iris Xe). Ingests URLs/local files, masters vocals with 80/20 warmth blend, auto-trims dead air, restructures viral hook cold-opens, applies MediaPipe bokeh/studio matting, renders transparent Remotion animated overlays, auto-ducks multi-track SFX and lo-fi music beds, applies 3D .cube LUTs, burns animated ASS subtitles, and exports high-CTR viral thumbnails.
---

# AI Viral Video Production & Editing Studio

A complete, production-grade video production pipeline built for Windows 11 machines running on Intel i5 CPUs with 8GB RAM and Intel Iris Xe graphics (no dedicated NVIDIA GPU required).

## Hardware Acceleration (Intel Iris Xe & DirectX 12)

The studio automatically detects and utilizes the Intel Iris Xe integrated GPU with zero manual configuration, backed by automated fallback to CPU:

- **Intel Quick Sync Video (`h264_qsv`):** Uses `-c:v h264_qsv -preset faster -global_quality 21 -look_ahead 0` for high-throughput hardware encoding across ingest, auto-reframe, background FX, B-roll composites, and final subtitle burns. If any complex filter chain requires software mode, it falls back to CPU `libx264` automatically.
- **DirectX 12 DirectML (`DmlExecutionProvider`):** Powered by `onnxruntime-directml` for instant `u2netp` thumbnail subject segmentation on GPU.
- **Remotion Hardware WebGL:** Motion graphics and kinetic badges render via Chromium ANGLE (`--gl=angle --concurrency=2`) to maximize speed while capping memory within 8GB RAM.
- **CPU Whisper Isolation:** Transcription (`faster-whisper` `int8`, `cpu_threads=4`) and audio processing stay strictly on CPU to leave shared Iris Xe memory dedicated to video pipelines.
- **Diagnostic Tool:** Verify active acceleration anytime with:
  ```powershell
  .\.venv\Scripts\python.exe utils/hw_accel.py
  ```

## Windows 11 Memory & Thermal Guard (`utils/resource_guard.py`)

Tailored for 8GB RAM laptops running Windows 11 on Intel i5-1135G7:
- **3 Dynamic Memory Pressure Tiers:**
  - `NORMAL` (`>= 2200 MB` free): Remotion `--concurrency=2`, Whisper `cpu_threads=4`, `beam_size=3`.
  - `TIGHT` (`1300 MB – 2200 MB` free): Auto-flushes caches, Remotion `--concurrency=1`, Whisper `cpu_threads=3`, `beam_size=2`.
  - `CRITICAL` (`< 1300 MB` free): Triggers aggressive reclamation, pauses for recovery up to 15s in 3s increments until RAM recovers >1400 MB, drops Remotion to `--concurrency=1` and Whisper to `cpu_threads=2`, `beam_size=1`.
- **Automated Win32 Working-Set Reclamation:** Calls Win32 `psapi.EmptyWorkingSet` via `ctypes` on Python and child workers (`node.exe`, `chrome.exe`) and runs multi-generation `gc.collect()` upon stage exit.
- **Thermal Load Watchdog:** Monitors CPU clock throttling (`psutil.cpu_freq()`) and runs a background watchdog thread every 5s during heavy visual renders.
- **Diagnostic Tool:** Inspect live memory & thermal status anytime:
  ```powershell
  .\.venv\Scripts\python.exe utils/resource_guard.py
  ```

## Interactive Web Studio (`studio.py`)

Launch the local interactive Web Studio in your browser:
```powershell
.\.venv\Scripts\python.exe studio.py
```
- **Real-Time Canvas 2D + Video Preview:** Zero-latency 60 FPS in-browser preview of subtitle presets and top-third hook headlines without waiting for FFmpeg.
- **7 SupoClip Caption Presets:** `default`, `hormozi` (green pill-box highlight), `mrbeast` (yellow + red pop), `minimal` (translucent dark box + fade), `tiktok` (pink highlights), `neon` (cyan + magenta glow), `podcast` (gold + charcoal).
- **Contextual Emoji Engine (`src/emoji_captions.py`):** Deterministic 0-RAM keyword-to-emoji mapping supporting English and Romanized Hinglish (`bhai`, `crore`, `dhamaka`, `kamaal`, `sach`).
- **Interactive Timeline Trimming:** Set In/Out cut points (`[ IN ]` / `[ OUT ]`) visually on the playhead.
- **One-Click Intel QSV Re-render:** Exports custom clips directly using Intel Iris Xe Quick Sync (`h264_qsv`).
- **New Ingest Modal:** Ingest YouTube URLs or local files directly from the UI.

## Quick Start

Run the full 8-stage studio pipeline directly from PowerShell:

```powershell
.\.venv\Scripts\python.exe studio_pipeline.py --input "<URL_OR_LOCAL_PATH>" --lang auto --style hormozi --grade vibrant --bg-mode bokeh --hook-mode --thumbnail
```

Or via Node.js wrapper:

```powershell
node cli.js --input "<URL_OR_LOCAL_PATH>" --style hormozi
```

---

## Command-Line Arguments

| Flag | Options / Default | Description |
|---|---|---|
| `--input`, `-i` | Required (URL or local path) | YouTube, Instagram, Google Drive, direct MP4 link, or local Windows file path. |
| `--lang`, `-l` | `auto`, `en`, `hi`, `hinglish` (default: `auto`) | Spoken language mode. `hi` outputs Devanagari script; `hinglish` outputs clean Roman/Latin script. |
| `--style`, `-s` | `hormozi`, `minimal`, `cinema`, `karaoke` (default: `hormozi`) | Animated `.ass` subtitle template. |
| `--grade`, `-g` | `vibrant`, `teal_orange`, `moody`, `studio` (default: `vibrant`) | 3D `.cube` LUT color grading. |
| `--bg-mode` | `keep`, `bokeh`, `cyber_studio`, `scene_dynamic` (default: `keep`) | MediaPipe SelfieSegmentation AI matting (Gaussian f/1.4 depth blur + rim glow). |
| `--broll` | `off`, `stock`, `ai`, `hybrid` (default: `hybrid`) | Semantic B-roll insertion mode (Pexels/Pixabay stock, Pollinations AI, or procedural fallback). |
| `--broll-interval` | Number (default: `5.0`) | Target interval between B-roll cut points in seconds (snapped to sentence boundaries). |
| `--hook-mode` | Flag (default: `False`) | Restructures viral cold-open teaser at 00:00 with riser + 808 bass drop + glitch cut. |
| `--aspect` | `auto`, `16:9`, `9:16` (default: `auto`) | Target aspect ratio. In `auto`, keeps 9:16 if already vertical, or triggers auto-reframe if 16:9 and `--reframe` is set. |
| `--reframe` | Flag (default: `False`) | Force smart auto-reframe from 16:9 landscape to 9:16 vertical using MediaPipe face tracking. |
| `--reframe-mode` | `face_track`, `split_two`, `blur_pad` (default: `face_track`) | Reframe strategy: dynamic face tracking with gimbal smoothing, 2-speaker vertical stack, or blurred padding. |
| `--thumbnail` | `--thumbnail` / `--no-thumbnail` (default: `True`) | Exports both 16:9 YouTube (1280x720) and 9:16 Shorts/Reels (1080x1920) thumbnails with `rembg` cutout. |
| `--music` | Path to audio file (optional) | Custom background music bed (defaults to procedural 75 BPM lo-fi chord bed). |
| `--extract-shorts` | Flag (default: `False`) | Orchestrates long-to-shorts extraction (15-30min horizontal video -> top K vertical 9:16 shorts pack). |
| `--top-k` | Number (3-5, default: `4`) | Number of distinct high-retention viral moments to extract and produce. |
| `--clip-duration` | Number (45-60, default: `58.0`) | Target duration per extracted vertical short in seconds (snapped strictly to sentence boundaries). |

---

## 11 Sequential Processing Stages

0. **Long-to-Shorts Pack Orchestrator (`00_long_to_shorts.py`):**
   - Memory-safe audio-first scan (`ffmpeg -vn -ar 16000 -ac 1`) extracting mono 16kHz WAV (~55MB for 30min) using `<300MB` RAM.
   - VAD-chunked CTranslate2 `int8` transcription across full timeline with immediate `del model; gc.collect()`.
   - Multi-signal scoring across 4 signals: Opening Hook Strength (35%), Vocal Energy & Pacing Delta (25%), Narrative Completeness / Payoff (25%), and Topic Novelty & Non-Overlap (15%). Optional Gemini semantic re-ranking if `GEMINI_API_KEY` present.
   - Non-Maximum Suppression (NMS) enforcing >=60-second minimum spacing between chosen moments.
   - Fast keyframe-aligned cut with FFmpeg (`-ss` before `-i`, `-preset ultrafast`) slicing candidate clips into `./workspace/shorts_candidates/clip_0X_raw.mp4`.
   - Sequentially renders each candidate through vertical 9:16 auto-reframe, vocal mastering, B-roll, motion graphics, and subtitles.
   - Frees SSD space and triggers `gc.collect()` between clips to protect 8GB RAM.
   - Exports complete `./output/<video_name>_shorts_pack/` containing `short_0X_viral.mp4`, `short_0X_cover.jpg`, `shorts_manifest.json`, and multi-platform `UPLOAD_PLAN.md`.
1. **Smart Ingest & Normalization (`src/viral/v01_ingest.py`):**
   - Ingests URL via `yt-dlp` or normalizes local video into `./workspace/` with CFR 30fps H.264 and 48kHz stereo WAV.
2. **Broadcast Vocal Mastering & Denoise (`src/viral/v02_audio_master.py`):**
   - Applies spectral noise reduction blended 80% wet / 20% dry for voice warmth.
   - FFmpeg vocal chain: `highpass=f=80`, presence boost `equalizer=f=3200:t=q:w=1.5:g=3.5`, dynamic vocal compressor `acompressor`, and EBU R128 loudness normalization (`loudnorm=I=-16:TP=-1.5:LRA=11`).
3. **Dead-Air Trim & Viral Hook Restructure (`src/viral/v03_viral_director.py`):**
   - Trims pauses >0.55s with 0.06s smooth crossfades.
   - Native CTranslate2 `int8` transcription (`cpu_threads=4`, `num_workers=1`, zero transformers overhead):
     - `hinglish`: `MSpider3/whisper-hindi2hinglish-swift-ct2` (explicitly `language="en"` for clean Roman script)
     - `en`: `Systran/faster-whisper-small.en`
     - `hi`: `collabora/faster-whisper-small-hindi` (Devanagari)
     - `auto`: `Systran/faster-whisper-small`
   - Inference flags: `beam_size=3`, `temperature=0.0`, `condition_on_previous_text=False`, `vad_filter=True`.
   - Immediate RAM release: `del model; gc.collect()` runs right after exporting word JSON/SRT.
   - Viral engine scores curiosity, bold claims, questions, and numbers (1–100 Hook Score & WPM). Prepend cold-open teaser if `--hook-mode`.
4. **Smart Auto-Reframe 16:9 -> 9:16 (`src/viral/v03b_auto_reframe.py`):**
   - Intelligently converts landscape footage into vertical Shorts/Reels (1080x1920) for downstream layers.
   - CPU-optimized face detection with MediaPipe BlazeFace short-range TFLite model on downscaled 480p proxy every 3rd frame.
   - Dead-zone threshold (<4% width) to eliminate camera micro-jitter from head wobbles.
   - Zero-phase two-pass forward-backward EMA filter (`alpha=0.12`) producing smooth, natural gimbal tracking.
   - Hard scene cut detection (color histogram correlation < 0.50) with instant buffer reset.
   - High-throughput direct piping of raw BGR frames to FFmpeg `stdin` with mastered audio remuxing.
   - Fallback modes: `split_two` (stacked podcast shots) and `blur_pad` (centered video over zoomed blurred backdrop).
5. **Scene-Aware Background Blur & Lighting (`src/viral/v04_background_fx.py`):**
   - MediaPipe SelfieSegmentation with temporal EMA smoothing (`alpha=0.85`).
   - `bokeh`: Gaussian blur `sigma=18` + rim-light glow + soft radial vignette.
   - `cyber_studio`: Animated color-tinted studio backdrops.
6. **Semantic B-Roll Engine & Visual Query Planner (`src/viral/v04b_broll_engine.py`):**
   - Segments transcript into ~5s topic windows snapped to sentence boundaries between 4.5s and 6.5s.
   - Translates Hinglish/Hindi keywords into clean visual English prompts.
   - Acquires stock footage (Pexels, Pixabay) or cloud AI imagery (Pollinations.ai / Gemini) with SHA256 caching in `./workspace/broll_cache/`.
   - Offline fallback: Generates sleek, high-contrast abstract editorial cards via Pillow.
   - Applies randomized non-repeating Ken Burns motion (`zoom_in_center`, `zoom_out_reveal`, `pan_left_to_right`, `pan_right_to_left`) and Picture-in-Picture floating cards.
   - Outputs `broll_edl.json` and composites cutaways onto timeline.
7. **Automated Animated Assets & Motion Graphics (`src/viral/v05_motion_graphics.py`):**
   - Generates `timeline_manifest.json` from speech triggers.
   - Renders transparent overlays (`yuva420p` WebM VP8) via Remotion (`./remotion-studio`) with `--concurrency=2` and `--gl=angle`.
   - Includes Lower-Third badges, kinetic callout stat cards, highlight badges, and retention progress bar.
8. **Dynamic SFX & Adaptive Music Ducking (`src/viral/v06_sound_design.py`):**
   - Synchronizes procedural SFX (`whoosh.wav`, `pop.wav`, `riser.wav`, `bass_drop.wav`).
   - Triggers subtle `whoosh.wav` on B-roll cutaways and `pop.wav` on PiP cards.
   - Smart audio ducking via `sidechaincompress`: background music ducks to `-26 LUFS` during dialogue, swells to `-14 LUFS` during pauses/hooks, with 150ms anticipatory dips.
9. **Scene-Based Color Grading & Subtitles (`src/viral/v07_grade_and_subs.py`):**
   - Applies 33x33x33 3D `.cube` LUT (`assets/luts/*.cube`) via FFmpeg `lut3d`.
   - Burns animated `.ass` subtitles with safe-zone margin rules for vertical 9:16 and FFmpeg `libx264 -preset fast -crf 20`.
10. **High-CTR Viral Thumbnail Generator (`src/viral/v08_thumbnail.py`):**
   - Scans keyframes via Laplacian edge sharpness and facial energy.
   - Cuts out speaker silhouette with `rembg` (`u2netp` CPU model).
   - Composites outer rim-glow, drop shadow, blurred backdrop, and high-contrast bold curiosity headline.
   - Exports both 16:9 (1280x720) and 9:16 (1080x1920) JPEGs.

---

## JSON Schemas

### `workspace/timeline_manifest.json`
```json
{
  "events": [
    {
      "id": "intro-topic-badge",
      "type": "lower_third",
      "startFrame": 15,
      "durationInFrames": 75,
      "title": "PRO TIP",
      "subtitle": "WHY THIS CHANGES EVERYTHING",
      "color": "#3B82F6"
    },
    {
      "id": "callout-stat-1",
      "type": "callout",
      "startFrame": 120,
      "durationInFrames": 60,
      "title": "KEY STAT",
      "value": "+250%",
      "color": "#10B981"
    }
  ],
  "videoDurationSec": 15.0,
  "width": 1080,
  "height": 1920,
  "accentColor": "#FFDD00"
}
```

### `workspace/broll_edl.json`
```json
[
  {
    "start": 4.5,
    "end": 9.2,
    "duration": 4.7,
    "topic_text": "exponential stock chart growth rising",
    "mode": "cutaway",
    "transition": "crossfade",
    "file_path": "D:/Video-genartor/workspace/broll_rendered_0_cutaway.mp4"
  },
  {
    "start": 14.8,
    "end": 19.5,
    "duration": 4.7,
    "topic_text": "working on laptop office modern",
    "mode": "pip",
    "transition": "pop",
    "file_path": "D:/Video-genartor/workspace/broll_rendered_1_pip.mp4"
  }
]
```

### `workspace/viral_report.json`
```json
{
  "hook_strength_score": 85,
  "pacing_wpm": 152.0,
  "pacing_rating": "Optimal (140-175 WPM)",
  "retention_risks": [
    "Strong pacing and high viewer retention probability"
  ],
  "suggested_titles": [
    "The Real Secret Behind 10x Results",
    "Stop Doing This: 3 Mistakes Ruining You",
    "Why Nobody Talks About This Trick"
  ],
  "suggested_hashtags": ["#viral", "#shorts", "#trending", "#fyp", "#contentcreator"]
}
```

---

## Asset Catalog

- **SFX (`assets/sfx/`):**
  - `whoosh.wav`: Dynamic scene transition sweep (0.35s)
  - `pop.wav`: Snappy kinetic sticker/stat pop (0.08s)
  - `riser.wav`: Tension-building cold-open riser (1.8s)
  - `bass_drop.wav`: Deep 808 sub-impact on teaser drops (1.2s)
  - `ding.wav`: Accent bell chime (1.0s)
  - `camera_shutter.wav`: Snapshot click for thumbnail keyframes (0.18s)
- **Music (`assets/music/`):**
  - `lofi_beat.wav`: Warm 75 BPM loopable lo-fi chord bed (48kHz stereo)
- **3D LUTs (`assets/luts/`):**
  - `teal_orange.cube`: Blockbuster cool shadows & warm skin tones
  - `moody_dark.cube`: High contrast, lifted blacks, dramatic film noir
  - `vibrant_creator.cube`: Punchy YouTube/Reels pop (+25% saturation)
  - `clean_studio.cube`: Balanced neutral commercial contrast
