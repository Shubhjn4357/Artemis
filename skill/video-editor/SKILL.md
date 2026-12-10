---
name: video-editor
description: Local-first AI Video Editing & Subtitle Pipeline for Windows 11 CPU. Automatically downloads URLs or ingests local videos, denoises audio with 80/20 warmth blend, cuts dead air (>0.65s) with punch-in zooms, transcribes multilingual/Hinglish speech, and burns animated ASS subtitles (Hormozi, Minimal, Cinema, Karaoke).
---

# AI Video Editing & Subtitle Pipeline

This skill enables one-click or CLI-driven local AI video editing on Windows 11 (optimized for Intel i5 11th Gen, 8GB RAM, CPU-only).

## When to Activate
Trigger this skill whenever the user:
- Pastes a video URL (YouTube, Instagram, Google Drive, direct MP4) or local file path asking to edit, trim pauses, transcribe, or add subtitles.
- Asks to apply **Hormozi**, **Minimal**, **Cinema**, or **Karaoke** subtitle styles.
- Asks for **Hinglish** (Roman script) or Hindi (Devanagari) transcription and auto-cut.

## Execution Command Reference

Run the pipeline from the workspace root using either the Python virtual environment or the Node.js runner:

### Python Command
```powershell
.\.venv\Scripts\python edit_pipeline.py --input "<URL_OR_PATH>" --lang <auto|en|hi|hinglish> --style <hormozi|minimal|cinema|karaoke> --denoise --cut-silence
```

### Node.js Command
```powershell
node cli.js --input "<URL_OR_PATH>" --lang <auto|en|hi|hinglish> --style <hormozi|minimal|cinema|karaoke> --denoise --cut-silence
```

## Available Parameters

| Flag | Values | Default | Description |
|---|---|---|---|
| `--input`, `-i` | URL or Windows path | *(Required)* | YouTube, Instagram, Google Drive, direct link, or `C:\path\to\video.mp4` |
| `--lang`, `-l` | `auto`, `en`, `hi`, `hinglish` | `auto` | `en`: English; `hi`: Devanagari Hindi; `hinglish`: Code-switched Roman script; `auto`: Auto-detect |
| `--style`, `-s` | `hormozi`, `minimal`, `cinema`, `karaoke` | `hormozi` | Subtitle visual animation template |
| `--denoise` / `--no-denoise` | boolean | `true` | Blends 80% denoised + 20% dry audio signal for warmth + broadcast vocal chain |
| `--cut-silence` / `--no-cut-silence` | boolean | `true` | Trims dead air (>0.65s) with 0.08s audio padding & 1.0x -> 1.06x punch-in zoom cuts |
| `--cinema-crop` | flag | `false` | Crops to 2.35:1 widescreen cinematic aspect ratio |
| `--model-size` | string | `small` | Whisper model size (`tiny`, `base`, `small`, `medium`) |

## Subtitle Templates

1. **Hormozi (`--style hormozi`)**:
   - Bold uppercase Montserrat/Impact font.
   - 2–3 words per pop.
   - Active word highlighted in bright yellow (`&H0000FFFF`) with dynamic scale pop animation.
   - Thick black outline + drop shadow.

2. **Minimal (`--style minimal`)**:
   - Clean sans-serif (Poppins/Inter).
   - Sentence-case.
   - Semi-translucent dark pill background box (`BorderStyle=3`).
   - Bottom-center placement.

3. **Cinema (`--style cinema`)**:
   - Wide letter-spacing serif/humanist font (Georgia).
   - Crisp off-white / cream text with soft shadow.
   - Lower-third placement with optional `--cinema-crop` (2.35:1).

4. **Karaoke (`--style karaoke`)**:
   - Word-by-word progressive color sweep fill across full phrases (`\kf` timing tags).
   - Dual-color active/inactive state.

## Output Locations
- Final ready-to-post video: `output/<name>_final.mp4`
- Standalone SubStation Alpha file: `output/<name>.ass`
- Standalone SubRip subtitle file: `output/<name>.srt`
- Word-level timing JSON: `workspace/transcription.json`
- Intermediate clean cut video: `workspace/temp_cut.mp4`
