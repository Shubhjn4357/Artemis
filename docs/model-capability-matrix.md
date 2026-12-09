# Model Capability Matrix (Truthful Runtime Audit)

> Capabilities are governed dynamically by `src/video_engine/providers.py` (`get_full_capability_matrix()`). Models requiring paid credentials or CUDA GPUs report `api_available = false` honestly until configured.

| Provider ID | Model / Space | T2V | I2V / First-Frame | First+Last Frame | Draft Mode | Native Audio | Max Shot | Activation Condition |
|---|---|---|---|---|---|---|---|---|
| `seedance_2_5` | BytePlus `seedance-2.5` | Yes | Yes | Yes | Yes (`480p`) | Yes | 30s | `ARK_API_KEY` or `SEEDANCE_API_KEY` env var |
| `minimax_h3` | `multimodalart/minimax-h3` | Yes | Yes | No | No | Yes | 6s | HF ZeroGPU Space (public quota ~1-2 clips/day) or `MINIMAX_API_KEY` |
| `pi_h3` | `Lakonik/pi-H3` | Yes | No | No | Yes (2-4 steps) | No | 5s | HF ZeroGPU Space (fast distilled preview) |
| `kling_4_0` | `kling-v4-omni` | Yes | Yes | Yes | No | Yes | 30s | `KLING_ACCESS_KEY` + `KLING_SECRET_KEY` env vars |
| `wan_2_2` | `Wan2.2-I2V-A14B-GGUF` / `TI2V-5B` | Yes | Yes | With Comfy FLF2V | No | No | 5s (`4n+1 <= 81`) | ComfyUI (`COMFYUI_URL`) or CUDA GPU + `/data/hf_cache` |
| `ltx_25` | `Lightricks/LTX-2.5` | Yes | Yes | No | No | Yes | 5s | HF ZeroGPU Space |
| `ltx_distilled` | `Lightricks/ltx-video-distilled` | Yes | No | No | Yes (<60s) | No | 5s | HF ZeroGPU Space |
| `character_keyframe_animator` | `artemis/character-keyframe-animator-v2` | Yes | Yes | Yes | Yes | Via `AudioDirector` | 60s | Local CPU / HF Docker (`FFmpeg` + `PIL`) — always available fallback |
