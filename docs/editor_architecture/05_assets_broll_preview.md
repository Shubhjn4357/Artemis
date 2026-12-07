# 05. Assets Library, B-Roll & Preview Engine

## Assets & B-Roll Library
- Searchable stock/local B-Roll clips via `/api/broll/search` and `/api/library/videos`.
- Custom local drag-and-drop video/audio/image upload (`URL.createObjectURL` for instant zero-latency editing + `/api/upload` for server FFmpeg render).
- Audio SFX & Music moods (`Upbeat Cinematic`, `Suspense`, `Lo-Fi Chill`, `Phonk Energy`).

## Dual Export & Preview
- **Instant Client Preview & WebM Export**: HTML5 Canvas 2D + `MediaRecorder` renders color filters, keyframed transforms, and motion overlays in real time.
- **Server FFmpeg Export (`/api/pro-editor/render`)**: Sends timeline JSON + uploaded/source path to Python FFmpeg for broadcast H.264 `.mp4` output.
