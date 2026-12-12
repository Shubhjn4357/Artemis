"""
Hugging Face ZeroGPU & Runtime Model Manager.
Supports downloading models at runtime into `/data/hf_cache` (Storage Bucket)
and running inference on Nvidia RTX Pro 6000 Blackwell via `@spaces.GPU`.
"""

from __future__ import annotations

import json
import os
import shutil
import threading
import time
from pathlib import Path
from typing import Any, Dict, List

from src.config import OUTPUT_DIR, WORKSPACE_DIR

try:
    import spaces  # type: ignore
    _SPACES_INSTALLED = True
except Exception:
    _SPACES_INSTALLED = False

HAS_ZEROGPU = bool(_SPACES_INSTALLED and os.getenv("SPACE_ID"))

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
        "id": "Qwen/Qwen2.5-7B-Instruct",
        "name": "Qwen 2.5 7B Instruct (Story Writer)",
        "role": "story_llm",
        "category": "Story writing",
        "size_gb": 15.2,
        "description": "Higher quality local story and research-to-script model; optional download, needs GPU memory.",
        "runtime_supported": True,
    },
    {
        "id": "Qwen/Qwen2.5-1.5B-Instruct",
        "name": "Qwen 2.5 1.5B Instruct",
        "role": "edit_llm",
        "category": "Editing & planning",
        "size_gb": 3.1,
        "description": "Fast JSON video edit plans, viral hooks, and captions.",
        "runtime_supported": True,
    },
    {
        "id": "Qwen/Qwen2.5-Coder-1.5B-Instruct",
        "name": "Qwen 2.5 Coder 1.5B Instruct (Local Render Debugger)",
        "role": "code_repair_llm",
        "category": "Code repair & debugging",
        "size_gb": 3.1,
        "description": "Optional cache-only Coder reviewer for the five-agent QA team. Runs on first failed review when this snapshot is complete; it diagnoses generated scene/render output and never downloads weights or edits application source files. ZeroGPU use consumes your available quota.",
        "runtime_supported": True,
    },
    {
        "id": "Qwen/Qwen2.5-Coder-7B-Instruct",
        "name": "Qwen 2.5 Coder 7B Instruct (Local Agent API)",
        "role": "code_repair_llm",
        "category": "Code repair & debugging",
        "size_gb": 15.2,
        "description": "Higher-capability local coder for DeepSeek Harness and OpenAI-compatible coding agents. Download to the persistent model cache first; inference uses these local weights only and does not call a paid model API.",
        "runtime_supported": True,
    },
    {
        "id": "Qwen/Qwen2.5-VL-3B-Instruct",
        "name": "Qwen 2.5 VL 3B (Vision)",
        "role": "vision_llm",
        "category": "Vision analysis",
        "size_gb": 6.4,
        "description": "Watches video frames and writes scene-aware cut & effect plans.",
        "runtime_supported": True,
    },
    {
        "id": "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
        "name": "Wan 2.2 TI2V 5B",
        "role": "video_gen",
        "category": "Video generation",
        "size_gb": 34.2,
        "description": "Internal Wan 2.2 Diffusers text-to-video checkpoint. Uses CPU offload on supported CUDA/ZeroGPU workers; no ComfyUI or paid API key. About 34.2 GB on disk.",
        "runtime_supported": True,
    },
    {
        "id": "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
        "name": "Wan 2.1 T2V 1.3B",
        "role": "video_gen",
        "category": "Video generation",
        "size_gb": 5.2,
        "description": "Lightweight local text-to-video generator for animated clips & B-roll.",
        "runtime_supported": True,
    },
    {
        "id": "sand-ai/MAGI-2-preview",
        "name": "Magi-2 Preview (114B/6B MoE)",
        "role": "video_gen",
        "category": "Video generation",
        "size_gb": 307.0,
        "description": "Large experimental audio-video checkpoint; this app has no compatible local loader, so do not download it here.",
        "runtime_supported": False,
        "download_supported": False,
        "execution_mode": "unsupported",
        "unsupported_reason": "Magi-2 is not runnable by this app yet: there is no local inference adapter or configured MAGI2_API_URL remote adapter. Its model card requires eight NVIDIA Hopper GPUs; this Space does not provide that setup. The full checkpoint is about 307 GB.",
    },
    {
        "id": "Systran/faster-whisper-small",
        "name": "Faster Whisper Small",
        "role": "speech",
        "category": "Speech recognition",
        "size_gb": 0.5,
        "description": "Fast speech transcription and word-level subtitle timing.",
        "runtime_supported": True,
    },
    {
        "id": "collabora/faster-whisper-small-hindi",
        "name": "Faster Whisper Small Hindi",
        "role": "speech",
        "category": "Speech recognition",
        "size_gb": 0.5,
        "description": "Hindi ASR used by the Hindi transcription route; optional download when that cache is missing.",
        "runtime_supported": True,
    },
]


def get_hf_cache_dir() -> Path:
    """Use the configured HF cache, the mounted Space volume, or the standard local cache."""
    if os.getenv("HF_HOME"):
        return Path(os.environ["HF_HOME"])
    return Path("/data/hf_cache") if Path("/data").is_dir() else Path.home() / ".cache" / "huggingface"


def is_persistent_model_storage_mounted() -> bool:
    """Do not allow downloads to a container's disposable /data directory."""
    return Path("/data").is_mount() or os.getenv("ARTEMIS_PERSISTENT_MODEL_STORAGE", "").lower() == "true"


def inspect_cached_model(
    model_id: str,
    cache_dir: str | Path | None = None,
    *,
    snapshot_path: str | Path | None = None,
) -> Dict[str, Any]:
    """Verify a cached HF snapshot has usable config, tokenizer, and complete weight shards."""
    root = Path(cache_dir) if cache_dir is not None else get_hf_cache_dir()
    slug = model_id.replace("/", "--")
    repo_name = f"models--{slug}"
    # Hugging Face accepts cache_dir as the direct hub cache directory, while
    # HF_HOME conventionally contains a nested hub/ folder. Support both.
    repo_dirs = [root / "hub" / repo_name, root / repo_name]
    durable_local_dir = root / "models" / slug
    direct_repo = root / slug
    snapshot: Path | None = Path(snapshot_path) if snapshot_path and Path(snapshot_path).is_dir() else None
    if snapshot is None:
        for repo_dir in repo_dirs:
            if not repo_dir.is_dir():
                continue
            ref = repo_dir / "refs" / "main"
            if ref.is_file():
                try:
                    candidate = repo_dir / "snapshots" / ref.read_text(encoding="utf-8").strip()
                    if candidate.is_dir():
                        snapshot = candidate
                        break
                except OSError:
                    pass
            snapshots = [p for p in (repo_dir / "snapshots").glob("*") if p.is_dir()]
            if snapshots:
                snapshot = max(snapshots, key=lambda p: p.stat().st_mtime)
                break
    if snapshot is None:
        if durable_local_dir.is_dir():
            snapshot = durable_local_dir
        elif direct_repo.is_dir():
            snapshot = direct_repo

    if snapshot is None:
        return {"model_id": model_id, "cached": False, "complete": False, "path": None, "file_count": 0, "size_bytes": 0, "missing": ["snapshot"]}

    files = [p for p in snapshot.rglob("*") if p.is_file()]
    names = {p.relative_to(snapshot).as_posix() for p in files}
    role = next((m.get("role") for m in RECOMMENDED_MODELS if m["id"] == model_id), "")
    if not role:
        low_id = model_id.lower()
        role = "speech" if "whisper" in low_id else "video_gen" if any(token in low_id for token in ("wan", "magi", "gguf")) else "edit_llm"
    weights = [n for n in names if n.endswith((".safetensors", ".bin", ".pt", ".gguf", "model.bin"))]
    alternative_requirements: List[tuple[str, ...]] = []
    if role == "video_gen" and model_id.endswith("GGUF"):
        required = []
        config_present = True
        weights = [n for n in names if n.endswith(".gguf")]
    elif role == "video_gen" and model_id.startswith("sand-ai/"):
        required = []
        config_present = any(n.endswith("config.json") for n in names)
        if not any(n.endswith(".safetensors.index.json") for n in names):
            required.append("safetensors weight index")
    elif role == "video_gen":
        required = []
        if not any(n.endswith("model_index.json") for n in names):
            required.append("model_index.json")
        config_present = any(n.endswith("config.json") for n in names)
    elif role == "speech":
        required = ["config.json", "tokenizer.json"]
        alternative_requirements.append(("vocabulary.json", "vocabulary.txt"))
        config_present = True
        weights = [n for n in names if n.endswith("model.bin")]
    else:
        required = ["config.json", "tokenizer_config.json"]
        if role == "vision_llm":
            required += ["tokenizer.json"]
            processor_present = any(n.endswith(("preprocessor_config.json", "processor_config.json")) for n in names)
            if not processor_present:
                required.append("preprocessor_config.json or processor_config.json")
        else:
            required.append("tokenizer.json")
        config_present = "config.json" in names

    missing = [name for name in required if name not in names and " or " not in name]
    for alternatives in alternative_requirements:
        if not any(name in names for name in alternatives):
            missing.append(" or ".join(alternatives))
    if not config_present and "config.json" not in missing:
        missing.append("config.json")
    if not weights:
        missing.append("model weights")

    # Safetensors/PyTorch indexes enumerate every shard. Require each shard before calling a model complete.
    for index_path in (p for p in files if p.name.endswith((".safetensors.index.json", ".bin.index.json"))):
        try:
            index_data = json.loads(index_path.read_text(encoding="utf-8"))
            shard_names = set((index_data.get("weight_map") or {}).values())
            for shard in shard_names:
                rel = (index_path.parent / shard).relative_to(snapshot).as_posix()
                if rel not in names:
                    missing.append(f"weight shard {rel}")
        except (OSError, ValueError, TypeError):
            missing.append(f"invalid weight index {index_path.name}")

    broken_links = [str(p.relative_to(snapshot)) for p in snapshot.rglob("*") if p.is_symlink() and not p.exists()]
    incomplete = [p for repo_dir in repo_dirs if repo_dir.is_dir() for p in repo_dir.glob("blobs/*.incomplete")]
    if durable_local_dir.is_dir():
        incomplete.extend(durable_local_dir.rglob("*.incomplete"))
    if broken_links:
        missing.append(f"{len(broken_links)} broken cache link(s)")
    unique_targets: set[str] = set()
    size_bytes = 0
    for p in files:
        try:
            resolved = str(p.resolve())
            if resolved not in unique_targets:
                unique_targets.add(resolved)
                size_bytes += p.stat().st_size
        except OSError:
            continue
    missing = list(dict.fromkeys(missing))
    return {
        "model_id": model_id,
        "cached": True,
        "complete": not missing,
        "path": str(snapshot),
        "file_count": len(files),
        "size_bytes": size_bytes,
        "missing": missing,
        "incomplete_download_count": len(incomplete),
    }


def get_storage_bucket_info() -> Dict[str, Any]:
    data_dir = Path("/data")
    mounted = is_persistent_model_storage_mounted()
    hf_cache = get_hf_cache_dir()
    disk_target = data_dir if mounted else WORKSPACE_DIR
    try:
        usage = shutil.disk_usage(str(disk_target))
        free_gb = round(usage.free / (1024**3), 2)
        total_gb = round(usage.total / (1024**3), 2)
    except Exception:
        free_gb, total_gb = 0.0, 0.0
    # Some container overlay filesystems report host capacity rather than the
    # mounted volume quota (for example, tens of millions of GB for /data).
    # Suppress those numbers instead of presenting them as usable model space.
    capacity_known = bool(0 < total_gb <= 1_000_000 and 0 <= free_gb <= total_gb)

    cached_models: List[str] = []
    incomplete_models: List[Dict[str, Any]] = []
    seen_cached: set[str] = set()
    discovered_ids: set[str] = set()
    hub_dir = hf_cache / "hub"
    if hub_dir.is_dir():
        try:
            for entry in hub_dir.iterdir():
                if entry.is_dir() and entry.name.startswith("models--"):
                    repo_name = entry.name[len("models--") :].replace("--", "/", 1)
                    if repo_name and repo_name not in seen_cached:
                        seen_cached.add(repo_name)
                        discovered_ids.add(repo_name)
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
                        discovered_ids.add(repo_name)
        except Exception:
            pass

    models_dir = hf_cache / "models"
    if models_dir.is_dir():
        for entry in models_dir.iterdir():
            if entry.is_dir() and "--" in entry.name:
                discovered_ids.add(entry.name.replace("--", "/", 1))

    inventory_by_id = {model["id"]: inspect_cached_model(model["id"], hf_cache) for model in RECOMMENDED_MODELS}
    installed_inventory = [
        inventory_by_id.get(model_id) or inspect_cached_model(model_id, hf_cache)
        for model_id in sorted(discovered_ids)
    ]
    inventory = list(inventory_by_id.values())
    # Registered models must remain detectable even when a cache uses the
    # direct-repository layout and has no separate discovery marker.
    cached_models = [item["model_id"] for item in inventory if item["complete"]]
    incomplete_models = [item for item in inventory if item["cached"] and not item["complete"]]

    return {
        "bucket_mounted": mounted,
        "bucket_persistent": mounted,
        "bucket_path": str(data_dir) if mounted else str(WORKSPACE_DIR),
        "hf_cache_dir": str(hf_cache),
        "output_dir": str(OUTPUT_DIR),
        "free_gb": free_gb,
        "total_gb": total_gb,
        "capacity_known": capacity_known,
        "cached_models": cached_models,
        "incomplete_models": incomplete_models,
        "model_inventory": inventory,
        "installed_model_inventory": installed_inventory,
        "zerogpu_available": HAS_ZEROGPU,
    }


def download_model_runtime(model_id: str) -> Dict[str, Any]:
    if not is_persistent_model_storage_mounted():
        raise RuntimeError("Persistent /data model storage is not mounted. Downloads are disabled so model files are not lost on the next backend restart.")

    from huggingface_hub import snapshot_download

    allowed = {m["id"] for m in RECOMMENDED_MODELS if m.get("download_supported", True)}
    if model_id not in allowed:
        raise ValueError(f"Unsupported model_id: {model_id}")

    t0 = time.time()
    hf_cache = get_hf_cache_dir()
    # Store ordinary files in the persistent volume. The Hub's shared blob
    # cache uses symlinks, which some mounted storage layers do not retain
    # reliably when a Space restarts.
    local_dir = hf_cache / "models" / model_id.replace("/", "--")
    local_dir.mkdir(parents=True, exist_ok=True)
    local_path = snapshot_download(repo_id=model_id, local_dir=str(local_dir))
    integrity = inspect_cached_model(model_id, hf_cache, snapshot_path=local_path)
    if not integrity["complete"]:
        returned_path = str(local_path)
        raise RuntimeError(
            f"Model download finished but its snapshot is not complete for {model_id}. "
            f"Missing: {', '.join(integrity['missing']) or 'unknown integrity requirement'}. "
            f"Cache: {hf_cache}; returned snapshot: {returned_path}"
        )
    return {
        "ok": True,
        "model_id": model_id,
        "local_path": local_path,
        "integrity": integrity,
        "elapsed_sec": round(time.time() - t0, 2),
        "storage": get_storage_bucket_info(),
    }


_QWEN_CACHE: Dict[str, Any] = {}
_CPU_STORY_CACHE: Dict[str, Any] = {}
_CPU_STORY_LOCK = threading.Lock()
_CODE_MODEL_CACHE: Dict[str, Any] = {}
_QWEN_VL_CACHE: Dict[str, Any] = {}
_WAN_PIPE_CACHE: Dict[str, Any] = {}


def get_configured_local_model(role: str) -> str | None:
    """Read an explicitly selected, runnable local model for a capability category."""
    config_paths = [Path("/data/local_models_config.json"), WORKSPACE_DIR / "local_models_config.json"]
    for config_path in config_paths:
        try:
            if not config_path.is_file():
                continue
            cfg = json.loads(config_path.read_text(encoding="utf-8"))
            model_id = str((cfg.get("category_models") or {}).get(role) or "").strip()
            if any(m["id"] == model_id and m["role"] == role and m.get("runtime_supported", True) for m in RECOMMENDED_MODELS):
                return model_id
        except Exception:
            continue
    return None


def select_cached_coder_model() -> Dict[str, Any] | None:
    """Pick only a complete, locally cached coder model; never download or call a hosted provider."""
    preferred = get_configured_local_model("code_repair_llm")
    candidates = [preferred, "Qwen/Qwen2.5-Coder-7B-Instruct", "Qwen/Qwen2.5-Coder-1.5B-Instruct"]
    seen: set[str] = set()
    for model_id in candidates:
        if not model_id or model_id in seen:
            continue
        seen.add(model_id)
        integrity = inspect_cached_model(model_id)
        if integrity.get("complete"):
            if model_id.endswith("Coder-7B-Instruct") and not HAS_ZEROGPU:
                from utils.hw_accel import fast_cuda_probe
                cuda_available, vram_gb = fast_cuda_probe()
                if not cuda_available or vram_gb < 18.0:
                    continue
            return {"model_id": model_id, "integrity": integrity, "selected_by": "configured" if model_id == preferred else "best_cached_fallback"}
    return None


def is_qwen_warm(model_id: str = "Qwen/Qwen2.5-1.5B-Instruct") -> bool:
    return model_id in _QWEN_CACHE


def select_cached_story_model() -> Dict[str, Any] | None:
    """Select the strongest story model that is fully present in the mounted HF cache."""
    storage = get_storage_bucket_info()
    complete = set(storage.get("cached_models", []))
    from utils.hw_accel import fast_cuda_probe
    cuda_available, vram_gb = fast_cuda_probe()
    preferred = get_configured_local_model("story_llm")
    if preferred == "Qwen/Qwen2.5-1.5B-Instruct" and preferred in complete:
        return {"model_id": preferred, "reason": "user_selected_verified_local_model", "device": "zerogpu" if HAS_ZEROGPU else ("cuda" if cuda_available else "cpu")}
    if preferred == "Qwen/Qwen2.5-7B-Instruct" and preferred in complete and not HAS_ZEROGPU and cuda_available and vram_gb >= 32.0:
        return {"model_id": preferred, "reason": "user_selected_verified_local_model_and_vram", "device": "cuda"}
    # ZeroGPU allocations are not visible to this preflight probe, and the
    # Space's A10G tier does not have enough headroom for the 7B model plus
    # generation buffers. Keep Spaces on the small verified model; reserve 7B
    # for local CUDA hosts with at least 32 GiB of VRAM.
    if "Qwen/Qwen2.5-7B-Instruct" in complete and not HAS_ZEROGPU and cuda_available and vram_gb >= 32.0:
        return {"model_id": "Qwen/Qwen2.5-7B-Instruct", "reason": "verified_cache_and_gpu_memory", "device": "zerogpu" if HAS_ZEROGPU else "cuda"}
    if "Qwen/Qwen2.5-1.5B-Instruct" in complete:
        return {"model_id": "Qwen/Qwen2.5-1.5B-Instruct", "reason": "verified_local_cache", "device": "zerogpu" if HAS_ZEROGPU else ("cuda" if cuda_available else "cpu")}
    return None


@spaces.GPU(duration=90)
def run_gpu_edit_plan(
    prompt: str,
    model_id: str = "Qwen/Qwen2.5-1.5B-Instruct",
    sys_prompt: str | None = None,
) -> Dict[str, Any]:
    integrity = inspect_cached_model(model_id)
    if not integrity["complete"]:
        return {"ok": False, "model_id": model_id, "error": "Model is not fully cached; download it explicitly before inference.", "integrity": integrity}
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    cache_dir = str(get_hf_cache_dir())
    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.bfloat16 if device == "cuda" else torch.float32

    cached = _QWEN_CACHE.get(model_id)
    load_started = time.perf_counter()
    if cached is not None:
        tok, model = cached
    else:
        local_model_path = integrity["path"]
        tok = AutoTokenizer.from_pretrained(local_model_path, local_files_only=True)
        model = AutoModelForCausalLM.from_pretrained(
            local_model_path,
            torch_dtype=dtype,
            device_map="auto" if device == "cuda" else None,
            local_files_only=True,
        )
        _QWEN_CACHE[model_id] = (tok, model)

    effective_sys = sys_prompt or (
        "You are an expert video editor. Return ONLY valid JSON with keys: "
        "hook (string), scenes (list of {duration_sec, purpose, narration, visual_direction, sfx_cue}), music_mood (string)."
    )
    messages = [{"role": "system", "content": effective_sys}, {"role": "user", "content": prompt}]
    text = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    inputs = tok([text], return_tensors="pt").to(model.device)
    load_sec = round(time.perf_counter() - load_started, 3) if cached is None else 0.0
    inference_started = time.perf_counter()
    if device == "cuda":
        torch.cuda.reset_peak_memory_stats()
    with torch.no_grad():
        out = model.generate(**inputs, max_new_tokens=900, temperature=0.55)
    inference_sec = round(time.perf_counter() - inference_started, 3)
    gen = tok.decode(out[0][inputs.input_ids.shape[1]:], skip_special_tokens=True).strip()

    parsed: Any = gen
    try:
        start, end = gen.find("{"), gen.rfind("}")
        if start != -1 and end != -1:
            parsed = json.loads(gen[start : end + 1])
    except Exception:
        pass

    peak_memory_mb = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1) if device == "cuda" else 0.0
    return {"ok": True, "device": device, "model_id": model_id, "plan": parsed, "load_sec": load_sec, "inference_sec": inference_sec, "peak_memory_mb": peak_memory_mb, "warm_model": cached is not None, "integrity": integrity}


def run_cpu_story_plan(
    prompt: str,
    model_id: str = "Qwen/Qwen2.5-1.5B-Instruct",
    sys_prompt: str | None = None,
    max_new_tokens: int = 600,
) -> Dict[str, Any]:
    """Run a short story generation against a verified local snapshot without ZeroGPU.

    This is the availability fallback for Spaces when the ZeroGPU queue has no
    allocation. It is intentionally limited to the 1.5B instruct model so that
    it does not try to load the 7B checkpoint into CPU memory.
    """
    if model_id != "Qwen/Qwen2.5-1.5B-Instruct":
        return {"ok": False, "model_id": model_id, "error": "CPU story fallback supports only Qwen2.5-1.5B-Instruct."}
    integrity = inspect_cached_model(model_id)
    if not integrity["complete"]:
        return {"ok": False, "model_id": model_id, "error": "Model is not fully cached; CPU fallback will not download weights.", "integrity": integrity}

    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    with _CPU_STORY_LOCK:
        load_started = time.perf_counter()
        cached = _CPU_STORY_CACHE.get(model_id)
        if cached is None:
            # Keep CPU use bounded on shared Space workers.
            torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
            tokenizer = AutoTokenizer.from_pretrained(integrity["path"], local_files_only=True)
            model = AutoModelForCausalLM.from_pretrained(
                integrity["path"],
                torch_dtype=torch.float32,
                low_cpu_mem_usage=True,
                local_files_only=True,
            )
            model.to("cpu")
            model.eval()
            cached = (tokenizer, model)
            _CPU_STORY_CACHE[model_id] = cached
        tokenizer, model = cached
        load_sec = round(time.perf_counter() - load_started, 3)
        messages = [
            {"role": "system", "content": sys_prompt or "Write an original, coherent short story. Return only valid JSON."},
            {"role": "user", "content": prompt},
        ]
        rendered = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        inputs = tokenizer(rendered, return_tensors="pt")
        inference_started = time.perf_counter()
        with torch.inference_mode():
            output = model.generate(
                **inputs,
                max_new_tokens=max(128, min(int(max_new_tokens), 700)),
                do_sample=True,
                temperature=0.55,
                top_p=0.9,
                pad_token_id=tokenizer.eos_token_id,
            )
        inference_sec = round(time.perf_counter() - inference_started, 3)
        generated = tokenizer.decode(output[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True).strip()
        parsed: Any = generated
        try:
            start, end = generated.find("{"), generated.rfind("}")
            if start >= 0 and end > start:
                parsed = json.loads(generated[start:end + 1])
        except (TypeError, ValueError):
            pass
        return {
            "ok": True,
            "device": "cpu",
            "model_id": model_id,
            "plan": parsed,
            "load_sec": load_sec,
            "inference_sec": inference_sec,
            "warm_model": load_sec < 0.1,
            "integrity": integrity,
        }


@spaces.GPU(duration=120)
def run_local_coder_completion(
    messages: List[Dict[str, Any]],
    tools: List[Dict[str, Any]] | None = None,
    max_new_tokens: int = 2048,
    temperature: float = 0.2,
    model_id: str | None = None,
) -> Dict[str, Any]:
    """Generate OpenAI-compatible chat content with a verified cached coder model only."""
    selected = select_cached_coder_model()
    model_id = str(model_id or (selected or {}).get("model_id") or "")
    if not model_id or not selected or model_id != selected.get("model_id"):
        return {"ok": False, "error": "No complete local coder model is selected or cached.", "model_id": model_id or None}
    integrity = selected["integrity"]
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    cached = _CODE_MODEL_CACHE.get(model_id)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    load_started = time.perf_counter()
    if cached:
        tok, model = cached
    else:
        tok = AutoTokenizer.from_pretrained(integrity["path"], local_files_only=True)
        model = AutoModelForCausalLM.from_pretrained(
            integrity["path"],
            torch_dtype=torch.bfloat16 if device == "cuda" else torch.float32,
            device_map="auto" if device == "cuda" else None,
            local_files_only=True,
        )
        if device == "cpu":
            model.to("cpu")
        model.eval()
        _CODE_MODEL_CACHE[model_id] = (tok, model)

    tool_specs = []
    for item in (tools or [])[:32]:
        if not isinstance(item, dict):
            continue
        function = item.get("function")
        if item.get("type") == "function" and isinstance(function, dict) and function.get("name"):
            tool_specs.append({
                "name": str(function["name"])[:120],
                "description": str(function.get("description") or "")[:1000],
                "parameters": function.get("parameters") if isinstance(function.get("parameters"), dict) else {"type": "object", "properties": {}},
            })
    system_extra = (
        "You are the local Artemis coding model. Follow the user's coding request directly. "
        "Use supplied tool schemas only when a tool is needed; never invent tool names. "
        "If calling a tool, output exactly one JSON object with key tool_calls; each item must have id, type='function', and function={name, arguments}, where arguments is a JSON string. Otherwise answer normally."
    )
    if tool_specs:
        system_extra += "\nAvailable tool schemas:\n" + json.dumps(tool_specs, ensure_ascii=False)[:16000]
    clean_messages: List[Dict[str, str]] = [{"role": "system", "content": system_extra}]
    for item in messages:
        if not isinstance(item, dict):
            continue
        role = str(item.get("role") or "").strip().lower()
        if role not in {"system", "developer", "user", "assistant", "tool"}:
            continue
        content = item.get("content")
        if content is None:
            content = ""
        if isinstance(content, list):
            text_parts = [str(part.get("text") or "") for part in content if isinstance(part, dict) and part.get("type") in {"text", "input_text"}]
            if len(text_parts) != len(content):
                return {"ok": False, "error": "The selected local coder model accepts text messages only; image or other multimodal content was supplied.", "model_id": model_id}
            content = "\n".join(text_parts)
        role = "system" if role == "developer" else ("user" if role == "tool" else role)
        if item.get("tool_calls") and role == "assistant":
            content = (str(content or "") + "\nPrevious tool calls: " + json.dumps(item["tool_calls"], ensure_ascii=False))
        if item.get("role") == "tool":
            content = f"Tool result ({item.get('name') or item.get('tool_call_id') or 'tool'}): {content}"
        clean_messages.append({"role": role, "content": str(content)[:120000]})

    prompt = tok.apply_chat_template(clean_messages, tokenize=False, add_generation_prompt=True)
    inputs = tok(prompt, return_tensors="pt")
    model_device = next(model.parameters()).device
    inputs = {key: value.to(model_device) for key, value in inputs.items()}
    context_limit = min(int(getattr(model.config, "max_position_embeddings", 32768) or 32768), 32768)
    if inputs["input_ids"].shape[-1] + int(max_new_tokens) > context_limit:
        return {
            "ok": False,
            "error": f"Request is too long for the selected local model context ({context_limit} tokens). Shorten the messages or reduce max_tokens.",
            "model_id": model_id,
            "context_limit": context_limit,
        }
    max_new_tokens = max(1, min(int(max_new_tokens), 4096))
    temperature = max(0.0, min(float(temperature), 1.5))
    do_sample = temperature > 0
    with torch.inference_mode():
        output = model.generate(
            **inputs,
            max_new_tokens=max_new_tokens,
            do_sample=do_sample,
            **({"temperature": max(0.01, temperature), "top_p": 0.9} if do_sample else {}),
            eos_token_id=tok.eos_token_id,
            pad_token_id=tok.pad_token_id or tok.eos_token_id,
        )
    generated_ids = output[0][inputs["input_ids"].shape[-1]:]
    text = tok.decode(generated_ids, skip_special_tokens=True).strip()
    load_sec = round(time.perf_counter() - load_started, 3) if not cached else 0.0
    return {
        "ok": True,
        "model_id": model_id,
        "content": text,
        "prompt_tokens": int(inputs["input_ids"].shape[-1]),
        "completion_tokens": int(generated_ids.shape[-1]),
        "load_sec": load_sec,
        "warm_model": bool(cached),
        "device": device,
    }


@spaces.GPU(duration=60)
def diagnose_render_failure(error: str, context: Dict[str, Any] | None = None) -> Dict[str, Any]:
    """Use a fully cached local code model to explain a render failure; never fetch weights."""
    model_id = get_configured_local_model("code_repair_llm") or "Qwen/Qwen2.5-Coder-1.5B-Instruct"
    integrity = inspect_cached_model(model_id)
    if not integrity.get("complete"):
        return {"ok": False, "model_id": model_id, "error": "Local code model is not completely cached.", "integrity": integrity}
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    cached = _CODE_MODEL_CACHE.get(model_id)
    if cached:
        tok, model = cached
    else:
        device = "cuda" if torch.cuda.is_available() else "cpu"
        tok = AutoTokenizer.from_pretrained(integrity["path"], local_files_only=True)
        model = AutoModelForCausalLM.from_pretrained(
            integrity["path"],
            torch_dtype=torch.bfloat16 if device == "cuda" else torch.float32,
            device_map="auto" if device == "cuda" else None,
            local_files_only=True,
        )
        _CODE_MODEL_CACHE[model_id] = (tok, model)
    messages = [
        {"role": "system", "content": "You are a local video-render pipeline debugger. Diagnose only the supplied failure. Return concise JSON with keys diagnosis, likely_cause, safe_next_action. Do not propose editing application source code or downloading dependencies."},
        {"role": "user", "content": json.dumps({"error": str(error)[:3000], "context": context or {}}, ensure_ascii=False)[:6000]},
    ]
    prompt = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    inputs = tok([prompt], return_tensors="pt").to(model.device)
    with torch.no_grad():
        output = model.generate(**inputs, max_new_tokens=220, do_sample=False)
    text = tok.decode(output[0][inputs.input_ids.shape[1]:], skip_special_tokens=True).strip()
    try:
        start, end = text.find("{"), text.rfind("}")
        parsed = json.loads(text[start:end + 1]) if start >= 0 and end > start else {"diagnosis": text}
    except (ValueError, TypeError):
        parsed = {"diagnosis": text}
    return {"ok": True, "model_id": model_id, "diagnostic": parsed, "integrity": integrity}


@spaces.GPU(duration=90)
def run_gpu_vision_analysis(frame_paths: List[str], prompt: str, model_id: str | None = None) -> Dict[str, Any]:
    """Run real local Qwen-VL inference on sampled frames, with cache-only loading."""
    model_id = model_id or get_configured_local_model("vision_llm") or "Qwen/Qwen2.5-VL-3B-Instruct"
    integrity = inspect_cached_model(model_id)
    if not integrity["complete"]:
        return {"ok": False, "model_id": model_id, "error": "Vision model is not fully cached.", "integrity": integrity}
    import torch
    from PIL import Image
    from transformers import AutoProcessor, Qwen2_5_VLForConditionalGeneration

    cache_dir = str(get_hf_cache_dir())
    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device != "cuda":
        return {"ok": False, "model_id": model_id, "error": "Vision inference requires an active CUDA/ZeroGPU allocation; verified weights remain cached.", "integrity": integrity}
    cached = _QWEN_VL_CACHE.get(model_id)
    load_started = time.perf_counter()
    if cached is None:
        local_model_path = integrity["path"]
        processor = AutoProcessor.from_pretrained(local_model_path, local_files_only=True)
        model = Qwen2_5_VLForConditionalGeneration.from_pretrained(
            local_model_path,
            torch_dtype=torch.bfloat16 if device == "cuda" else torch.float32,
            device_map="auto" if device == "cuda" else None,
            local_files_only=True,
        )
        _QWEN_VL_CACHE[model_id] = (processor, model)
    else:
        processor, model = cached
    load_sec = round(time.perf_counter() - load_started, 3) if cached is None else 0.0
    images = [Image.open(path).convert("RGB") for path in frame_paths[:4] if Path(path).is_file()]
    if not images:
        return {"ok": False, "model_id": model_id, "error": "No readable sampled frames were provided.", "integrity": integrity}
    content = [{"type": "image"} for _ in images]
    content.append({"type": "text", "text": prompt})
    messages = [{"role": "user", "content": content}]
    text = processor.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    inputs = processor(text=[text], images=images, padding=True, return_tensors="pt").to(model.device)
    started = time.perf_counter()
    with torch.no_grad():
        output_ids = model.generate(**inputs, max_new_tokens=400, do_sample=False)
    elapsed = round(time.perf_counter() - started, 3)
    trimmed = [out[len(inp):] for inp, out in zip(inputs.input_ids, output_ids)]
    answer = processor.batch_decode(trimmed, skip_special_tokens=True, clean_up_tokenization_spaces=False)[0].strip()
    for image in images:
        image.close()
    return {"ok": bool(answer), "model_id": model_id, "device": device, "analysis": answer, "load_sec": load_sec, "inference_sec": elapsed, "integrity": integrity}


@spaces.GPU(duration=120)
def run_gpu_video_generate(prompt: str, num_frames: int = 25) -> Dict[str, Any]:
    model_id = "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"
    integrity = inspect_cached_model(model_id)
    if not integrity["complete"]:
        return {"ok": False, "model_id": model_id, "error": "Wan model is not fully cached; no network download was attempted.", "integrity": integrity}
    import torch
    from diffusers import WanPipeline
    from diffusers.utils import export_to_video

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU is required for Wan2.1 video generation (available on Hugging Face ZeroGPU).")

    cache_dir = str(get_hf_cache_dir())
    pipe = WanPipeline.from_pretrained(model_id, cache_dir=cache_dir, torch_dtype=torch.bfloat16, local_files_only=True)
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
        "integrity": integrity,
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
    width: int,
    height: int,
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
        if hasattr(pipe, "enable_model_cpu_offload"):
            # Keeps the Diffusers path usable on shared ZeroGPU cards by moving
            # inactive components back to CPU instead of pinning all weights in VRAM.
            pipe.enable_model_cpu_offload()
        else:
            pipe = pipe.to("cuda")
        if hasattr(pipe, "enable_vae_tiling"):
            pipe.enable_vae_tiling()
        _WAN_PIPE_CACHE[cache_key] = pipe
    generator = torch.Generator(device="cuda").manual_seed(character_seed)
    kwargs: Dict[str, Any] = {
        "prompt": prompt,
        "num_frames": num_frames,
        "width": width,
        "height": height,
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
    model_id: str | None = None,
    image_path: str | None = None,
    character_seed: int = 42,
    dialogue_audio_path: str | None = None,
    caption_ass_path: str | None = None,
    duration_seconds: float = 5.0,
    width: int = 832,
    height: int = 480,
    output_path: str | None = None,
    auto_download: bool = False,
    negative_prompt: str = "",
) -> Dict[str, Any]:
    """Generate a local text-conditioned Wan video from a verified Diffusers checkpoint."""
    model_id = model_id or get_configured_local_model("video_gen") or "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"
    allowed_video_models = {
        "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
        "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
    }
    if model_id not in allowed_video_models:
        return {"ok": False, "error": f"Unsupported video_gen model: {model_id}"}

    cache_dir = get_hf_cache_dir()
    slug = model_id.replace("/", "--")
    hub_dir = cache_dir / "hub" / f"models--{slug}"
    direct_dir = cache_dir / slug
    integrity = inspect_cached_model(model_id, cache_dir)
    if not integrity["complete"]:
        if not (auto_download and is_persistent_model_storage_mounted()):
            return {"ok": False, "model": model_id, "used_gpu_pipeline": False, "error": "Model is not fully cached; download it explicitly before inference.", "integrity": integrity}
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
        local_only = True
        load_src = str(integrity["path"])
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
            width=max(256, min(832, int(width))),
            height=max(256, min(832, int(height))),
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
        "ok": bool(used_gpu_pipeline and rendered_path and Path(rendered_path).is_file()),
        "model": model_id,
        "mode": "text-to-video",
        "prompt": prompt,
        "character_seed": character_seed,
        "has_reference_image": False,
        "warning": "The selected local Wan Diffusers pipeline is text-to-video; the supplied reference image was not consumed." if image_path else None,
        "has_dialogue_audio": bool(dialogue_audio_path),
        "has_captions": bool(caption_ass_path),
        "used_gpu_pipeline": used_gpu_pipeline,
        "wan_error": wan_error,
        "error": None if used_gpu_pipeline else (wan_error or "Local Wan Diffusers generation did not produce a video."),
        "duration_seconds": duration_seconds,
        "model_dir": str(hub_dir if hub_dir.exists() else direct_dir),
        "integrity": integrity,
        "output_path": rendered_path,
    }
