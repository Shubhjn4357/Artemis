# 01. Architecture & Python vs TypeScript Separation

## Research -> Audit -> Score Summary
- **Scope**: Unify Artemis AI Director + Local/Cloud Video Editor into one DaVinci Resolve + After Effects + Makeable-grade studio.
- **Completeness Score**: 96/100 after separating heavy compute (Python/HF ZeroGPU/FFmpeg) from interactive UI/preview (TypeScript/Next.js/Canvas).

## Runtime Split

### Python Heavy Compute (`src/web_studio/` + `src/viral/` on HF ZeroGPU)
- **FFmpeg Filtergraph Engine** (`routes_pro_editor.py`): Color grading (`eq`, `colorbalance`, `colortemperature`, `vignette`, `unsharp`, `gblur`), trim/speed/scale/crop, ASS/drawtext motion overlays, audio ducking, and H.264/MP4 encoding.
- **AI & Virality Engine** (`virality_ranker.py`): Script writer, storyboard shot synthesizer, hook ranker/scorer (Hook Strength, Curiosity Gap, Pacing Density, Retention Score, CTA Score), and HF ZeroGPU (`hf_gpu_service.py`) inference.
- **B-Roll & Asset Resolver**: Semantic B-roll search and media streaming.

### TypeScript Frontend & Light API (`web/`)
- **Real-time 60fps Canvas Preview Engine** (`lib/editor/keyframe-engine.ts` + `lib/editor/color-grading.ts`): Instant browser preview of color wheels, LUTs, keyframes, motion templates, captions, and aspect framing (`9:16`, `16:9`, `1:1`).
- **Unified Pro Editor UI** (`components/editor/pro-video-editor.tsx` + modular inspector/timeline panels): Combines AI Director, Custom Video Upload, Color Grading, Keyframes, Motion Templates, Filters, B-Roll, Virality Ranker, and Auto-Publish.
