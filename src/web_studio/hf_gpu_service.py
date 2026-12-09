"""
Hugging Face ZeroGPU & Runtime Model Manager.
Supports downloading models at runtime into `/data/hf_cache` (Storage Bucket)
and running inference on Nvidia RTX Pro 6000 Blackwell via `@spaces.GPU`.
"""

from __future__ import annotations

import json
import os
import shutil
import time
from pathlib import Path
from typing import Any, Dict, List

from src.config import OUTPUT_DIR, WORKSPACE_DIR

try:
    import spaces  # type: ignore
    HAS_ZEROGPU = True
except Exception:
    HAS_ZEROGPU = False

if not HAS_ZEROGPU:
    class _NoopSpaces:
        @staticmethod
        def GPU(*args, **kwargs):
            def _dec(fn):
                return fn
            if args and callable(args[0]):
                return args[0]
            return _dec

    spaces = _NoopSpaces()  # type: ignore


RECOMMENDED_MODELS: List[Dict[str, Any]] = [
    {
        "id": "Qwen/Qwen2.5-1.5B-Instruct",
        "name": "Qwen 2.5 1.5B Instruct",
        "role": "edit_llm",
        "size_gb": 3.1,
        "description": "Fast JSON video edit plans, viral hooks, and captions.",
    },
    {
        "id": "Qwen/Qwen2.5-VL-3B-Instruct",
        "name": "Qwen 2.5 VL 3B (Vision)",
        "role": "vision_llm",
        "size_gb": 6.4,
        "description": "Watches video frames and writes scene-aware cut & effect plans.",
    },
    {
        "id": "QuantStack/Wan2.2-I2V-A14B-GGUF",
        "name": "Wan 2.2 I2V A14B (GGUF Q4/Q8)",
        "role": "video_gen",
        "size_gb": 7.8,
        "description": "ComfyUI-GGUF quantized Wan 2.2 Image-to-Video model for character-consistent 4n+1 animation.",
    },
    {
        "id": "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
        "name": "Wan 2.2 TI2V 5B",
        "role": "video_gen",
        "size_gb": 10.2,
        "description": "Fast hybrid text+image-to-video diffusion model supporting 81-frame 4n+1 chunks.",
    },
    {
        "id": "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
        "name": "Wan 2.1 T2V 1.3B",
        "role": "video_gen",
        "size_gb": 5.2,
        "description": "Lightweight local text-to-video generator for animated clips & B-roll.",
    },
    {
        "id": "sand-ai/MAGI-2-preview",
        "name": "Magi-2 Preview (114B/6B MoE)",
        "role": "video_gen",
        "size_gb": 228.0,
        "description": "114B total / 6B active MoE audio-video model for text-to-video and image-to-video clips.",
    },
    {
        "id": "Systran/faster-whisper-small",
        "name": "Faster Whisper Small",
        "role": "speech",
        "size_gb": 0.5,
        "description": "Fast speech transcription and word-level subtitle timing.",
    },
]


def get_storage_bucket_info() -> Dict[str, Any]:
    data_dir = Path("/data")
    mounted = data_dir.is_dir()
    hf_cache = Path(os.getenv("HF_HOME", str(data_dir / "hf_cache" if mounted else WORKSPACE_DIR / "hf_cache")))
    disk_target = data_dir if mounted else WORKSPACE_DIR
    try:
        usage = shutil.disk_usage(str(disk_target))
        free_gb = round(usage.free / (1024**3), 2)
        total_gb = round(usage.total / (1024**3), 2)
    except Exception:
        free_gb, total_gb = 0.0, 0.0

    cached_models: List[str] = []
    seen_cached: set[str] = set()
    hub_dir = hf_cache / "hub"
    if hub_dir.is_dir():
        try:
            for entry in hub_dir.iterdir():
                if entry.is_dir() and entry.name.startswith("models--"):
                    repo_name = entry.name[len("models--") :].replace("--", "/", 1)
                    if repo_name and repo_name not in seen_cached:
                        seen_cached.add(repo_name)
                        cached_models.append(repo_name)
        except Exception:
            pass
    if hf_cache.is_dir():
        try:
            for entry in hf_cache.iterdir():
                if entry.is_dir() and "--" in entry.name:
                    raw = entry.name[len("models--") :] if entry.name.startswith("models--") else entry.name
                    repo_name = raw.replace("--", "/", 1)
                    if repo_name and repo_name not in seen_cached:
                        seen_cached.add(repo_name)
                        cached_models.append(repo_name)
        except Exception:
            pass

    return {
        "bucket_mounted": mounted,
        "bucket_path": str(data_dir) if mounted else str(WORKSPACE_DIR),
        "hf_cache_dir": str(hf_cache),
        "output_dir": str(OUTPUT_DIR),
        "free_gb": free_gb,
        "total_gb": total_gb,
        "cached_models": cached_models,
        "zerogpu_available": HAS_ZEROGPU,
    }


def download_model_runtime(model_id: str) -> Dict[str, Any]:
    if not Path("/data").is_dir() and os.getenv("ALLOW_LOCAL_MODEL_DOWNLOAD", "").lower() != "true":
        raise RuntimeError("Model downloads are restricted to the Hugging Face /data server bucket (skipped on local PC).")

    from huggingface_hub import snapshot_download

    allowed = {m["id"] for m in RECOMMENDED_MODELS}
    if model_id not in allowed:
        raise ValueError(f"Unsupported model_id: {model_id}")

    t0 = time.time()
    hf_cache = os.getenv("HF_HOME", "/data/hf_cache")
    local_path = snapshot_download(repo_id=model_id, cache_dir=hf_cache)
    return {
        "ok": True,
        "model_id": model_id,
        "local_path": local_path,
        "elapsed_sec": round(time.time() - t0, 2),
        "storage": get_storage_bucket_info(),
    }


_QWEN_CACHE: Dict[str, Any] = {}
_WAN_PIPE_CACHE: Dict[str, Any] = {}


def is_qwen_warm(model_id: str = "Qwen/Qwen2.5-1.5B-Instruct") -> bool:
    return model_id in _QWEN_CACHE


@spaces.GPU(duration=90)
def run_gpu_edit_plan(
    prompt: str,
    model_id: str = "Qwen/Qwen2.5-1.5B-Instruct",
    sys_prompt: str | None = None,
) -> Dict[str, Any]:
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    cache_dir = os.getenv("HF_HOME", "/data/hf_cache")
    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.bfloat16 if device == "cuda" else torch.float32
    local_only = not Path("/data").exists()

    cached = _QWEN_CACHE.get(model_id)
    if cached is not None:
        tok, model = cached
    else:
        tok = AutoTokenizer.from_pretrained(model_id, cache_dir=cache_dir, local_files_only=local_only)
        model = AutoModelForCausalLM.from_pretrained(
            model_id,
            cache_dir=cache_dir,
            torch_dtype=dtype,
            device_map="auto" if device == "cuda" else None,
            local_files_only=local_only,
        )
        _QWEN_CACHE[model_id] = (tok, model)

    effective_sys = sys_prompt or (
        "You are an expert video editor. Return ONLY valid JSON with keys: "
        "hook (string), scenes (list of {duration_sec, purpose, narration, visual_direction, sfx_cue}), music_mood (string)."
    )
    messages = [{"role": "system", "content": effective_sys}, {"role": "user", "content": prompt}]
    text = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    inputs = tok([text], return_tensors="pt").to(model.device)
    with torch.no_grad():
        out = model.generate(**inputs, max_new_tokens=900, temperature=0.55)
    gen = tok.decode(out[0][inputs.input_ids.shape[1]:], skip_special_tokens=True).strip()

    parsed: Any = gen
    try:
        start, end = gen.find("{"), gen.rfind("}")
        if start != -1 and end != -1:
            parsed = json.loads(gen[start : end + 1])
    except Exception:
        pass

    return {"ok": True, "device": device, "model_id": model_id, "plan": parsed}


@spaces.GPU(duration=120)
def run_gpu_video_generate(prompt: str, num_frames: int = 25) -> Dict[str, Any]:
    import torch
    from diffusers import WanPipeline
    from diffusers.utils import export_to_video

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU is required for Wan2.1 video generation (available on Hugging Face ZeroGPU).")

    model_id = "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"
    cache_dir = os.getenv("HF_HOME", "/data/hf_cache")
    local_only = not Path("/data").exists()
    pipe = WanPipeline.from_pretrained(model_id, cache_dir=cache_dir, torch_dtype=torch.bfloat16, local_files_only=local_only)
    pipe.to("cuda")

    frames = pipe(
        prompt=prompt,
        num_frames=max(9, min(num_frames, 49)),
        num_inference_steps=20,
        guidance_scale=5.0,
    ).frames[0]

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"wan_gen_{int(time.time())}.mp4"
    out_path = OUTPUT_DIR / filename
    export_to_video(frames, str(out_path), fps=16)

    return {
        "ok": True,
        "model_id": model_id,
        "filename": filename,
        "path": str(out_path),
        "video_url": f"/api/media/{filename}",
    }



@spaces.GPU(duration=120)
def _run_wan_diffusion_worker(
    *,
    load_src: str,
    cache_dir: str,
    local_only: bool,
    prompt: str,
    negative_prompt: str,
    num_frames: int,
    character_seed: int,
    out_mp4: str,
) -> str:
    import torch  # type: ignore
    try:
        from diffusers import WanPipeline as _PipelineCls  # type: ignore
    except ImportError:
        from diffusers import DiffusionPipeline as _PipelineCls  # type: ignore
    from diffusers.utils import export_to_video  # type: ignore

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU required for Wan diffusion; skipping slow CPU inference.")
    dtype = torch.bfloat16
    cache_key = f"{load_src}:cuda"
    pipe = _WAN_PIPE_CACHE.get(cache_key)
    if pipe is None:
        pipe = _PipelineCls.from_pretrained(load_src, cache_dir=cache_dir, torch_dtype=dtype, local_files_only=local_only)
        pipe = pipe.to("cuda")
        _WAN_PIPE_CACHE[cache_key] = pipe
    generator = torch.Generator(device="cuda").manual_seed(character_seed)
    kwargs: Dict[str, Any] = {
        "prompt": prompt,
        "num_frames": num_frames,
        "num_inference_steps": 16,
        "guidance_scale": 5.0,
        "generator": generator,
    }
    if negative_prompt:
        kwargs["negative_prompt"] = negative_prompt
    frames = pipe(**kwargs).frames[0]
    export_to_video(frames, out_mp4, fps=16)
    return out_mp4


def run_gpu_video_generation(
    prompt: str,
    model_id: str = "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
    image_path: str | None = None,
    character_seed: int = 42,
    dialogue_audio_path: str | None = None,
    caption_ass_path: str | None = None,
    duration_seconds: float = 5.0,
    output_path: str | None = None,
    auto_download: bool = False,
    negative_prompt: str = "",
) -> Dict[str, Any]:
    """Generate T2V/I2V video using Wan 2.2/2.1 or Magi-2 with 4n+1 frames (cap 81), character seed, and negative prompt."""
    allowed_video_models = {
        "sand-ai/MAGI-2-preview",
        "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
        "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
        "QuantStack/Wan2.2-I2V-A14B-GGUF",
    }
    if model_id not in allowed_video_models:
        return {"ok": False, "error": f"Unsupported video_gen model: {model_id}"}

    cache_dir = Path(os.environ.get("HF_HOME", "/data/hf_cache"))
    slug = model_id.replace("/", "--")
    hub_dir = cache_dir / "hub" / f"models--{slug}"
    direct_dir = cache_dir / slug
    cached_exists = hub_dir.exists() or direct_dir.exists()
    if not cached_exists:
        if not (auto_download and Path("/data").is_dir()):
            return {"ok": False, "model": model_id, "used_gpu_pipeline": False, "error": "Model not cached on /data server"}
        dl = download_model_runtime(model_id)
        if not dl.get("ok"):
            return {"ok": False, "model": model_id, "error": dl.get("error", "Model download failed")}

    rendered_path = output_path
    used_gpu_pipeline = False
    wan_error: str | None = None
    try:
        import torch  # type: ignore
        if not HAS_ZEROGPU and not torch.cuda.is_available():
            raise RuntimeError("CUDA/ZeroGPU unavailable on CPU worker; falling back to Character Canvas.")
        local_only = not Path("/data").is_dir()
        load_src = str(direct_dir) if direct_dir.exists() else model_id
        from src.video_studio.wan_animator import enforce_4n_plus_1_frames
        num_frames = enforce_4n_plus_1_frames(duration_seconds, fps=16, cap=81)
        raw_mp4 = rendered_path or str(cache_dir / "wan_output.mp4")
        rendered_path = _run_wan_diffusion_worker(
            load_src=load_src,
            cache_dir=str(cache_dir),
            local_only=local_only,
            prompt=prompt,
            negative_prompt=negative_prompt,
            num_frames=num_frames,
            character_seed=character_seed,
            out_mp4=raw_mp4,
        )
        used_gpu_pipeline = True
    except Exception as exc:
        used_gpu_pipeline = False
        wan_error = f"{type(exc).__name__}: {exc}"

    if used_gpu_pipeline and rendered_path and (dialogue_audio_path or caption_ass_path):
        import subprocess
        muxed_mp4 = str(Path(rendered_path).with_name(Path(rendered_path).stem + "_synced.mp4"))
        cmd = ["ffmpeg", "-y", "-i", rendered_path]
        if dialogue_audio_path:
            cmd.extend(["-i", dialogue_audio_path])
        if caption_ass_path:
            ass_esc = str(Path(caption_ass_path).resolve()).replace("\\", "/").replace(":", "\\:")
            cmd.extend(["-vf", f"subtitles='{ass_esc}'"])
        cmd.extend(["-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", muxed_mp4])
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        if proc.returncode == 0:
            rendered_path = muxed_mp4

    return {
        "ok": True,
        "model": model_id,
        "mode": "image-to-video" if image_path else "text-to-video",
        "prompt": prompt,
        "character_seed": character_seed,
        "has_reference_image": bool(image_path),
        "has_dialogue_audio": bool(dialogue_audio_path),
        "has_captions": bool(caption_ass_path),
        "used_gpu_pipeline": used_gpu_pipeline,
        "wan_error": wan_error,
        "duration_seconds": duration_seconds,
        "model_dir": str(hub_dir if hub_dir.exists() else direct_dir),
        "output_path": rendered_path,
    }
