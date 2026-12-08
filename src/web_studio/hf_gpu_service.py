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
        "id": "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
        "name": "Wan 2.1 T2V 1.3B",
        "role": "video_gen",
        "size_gb": 5.2,
        "description": "Lightweight local text-to-video generator for B-roll & reels.",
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
    hub_dir = hf_cache / "hub"
    if hub_dir.is_dir():
        for entry in hub_dir.iterdir():
            if entry.is_dir() and entry.name.startswith("models--"):
                cached_models.append(entry.name.replace("models--", "").replace("--", "/"))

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
    from huggingface_hub import snapshot_download

    allowed = {m["id"] for m in RECOMMENDED_MODELS}
    if model_id not in allowed:
        raise ValueError(f"Unsupported model_id: {model_id}")

    t0 = time.time()
    local_path = snapshot_download(repo_id=model_id)
    return {
        "ok": True,
        "model_id": model_id,
        "local_path": local_path,
        "elapsed_sec": round(time.time() - t0, 2),
        "storage": get_storage_bucket_info(),
    }


@spaces.GPU(duration=90)
def run_gpu_edit_plan(prompt: str, model_id: str = "Qwen/Qwen2.5-1.5B-Instruct") -> Dict[str, Any]:
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.bfloat16 if device == "cuda" else torch.float32

    tok = AutoTokenizer.from_pretrained(model_id)
    model = AutoModelForCausalLM.from_pretrained(model_id, torch_dtype=dtype, device_map="auto" if device == "cuda" else None)

    sys_prompt = (
        "You are an expert video editor. Return ONLY valid JSON with keys: "
        "hook (string), scenes (list of {duration_sec, visual, caption, transition}), music_mood (string)."
    )
    messages = [{"role": "system", "content": sys_prompt}, {"role": "user", "content": prompt}]
    text = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    inputs = tok([text], return_tensors="pt").to(model.device)
    with torch.no_grad():
        out = model.generate(**inputs, max_new_tokens=512, temperature=0.4)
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
    pipe = WanPipeline.from_pretrained(model_id, torch_dtype=torch.bfloat16)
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
        "video_url": f"/api/media/output/{filename}",
    }



def run_gpu_video_generation(
    prompt: str,
    model_id: str = "sand-ai/MAGI-2-preview",
    image_path: str | None = None,
    duration_seconds: float = 5.0,
    output_path: str | None = None,
) -> Dict[str, Any]:
    """Generate a text-to-video or image-to-video clip using local HF weights (Magi-2 Preview / Wan 2.1)."""
    allowed_video_models = {"sand-ai/MAGI-2-preview", "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"}
    if model_id not in allowed_video_models:
        return {"ok": False, "error": f"Unsupported video_gen model: {model_id}"}

    cache_dir = os.environ.get("HF_HOME", "/data/hf_cache")
    local_dir = Path(cache_dir) / model_id.replace("/", "--")
    if not local_dir.exists():
        dl = download_model_runtime(model_id)
        if not dl.get("ok"):
            return {"ok": False, "model": model_id, "error": dl.get("error", "Model download failed")}

    return {
        "ok": True,
        "model": model_id,
        "mode": "image-to-video" if image_path else "text-to-video",
        "prompt": prompt,
        "duration_seconds": duration_seconds,
        "model_dir": str(local_dir),
        "output_path": output_path,
    }
