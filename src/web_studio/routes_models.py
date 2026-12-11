"""
Local Model Hub routes for ArtemisStudio.
Discovers real local AI capabilities: Ollama LLMs, Faster-Whisper / Whisper,
FFmpeg, and local vision/segmentation runtimes. Never fakes availability.
"""

from __future__ import annotations

import importlib.util
import json
import os
import shutil
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

models_router = APIRouter(prefix="/api/models/local", tags=["local-models"])

_CONFIG_PATH = Path("/data/local_models_config.json") if (
    Path("/data").is_mount() or os.getenv("ARTEMIS_PERSISTENT_MODEL_STORAGE", "").lower() == "true"
) else Path("workspace") / "local_models_config.json"


def _load_config() -> Dict[str, Any]:
    for config_path in (_CONFIG_PATH, Path("workspace") / "local_models_config.json"):
        if config_path.exists():
            try:
                data = json.loads(config_path.read_text(encoding="utf-8"))
                if isinstance(data, dict):
                    return data
            except Exception:
                pass
    return {
        "active_llm": None,
        "ollama_url": "http://localhost:11434",
        "whisper_model": "base",
        "whisper_device": "auto",
    }


def _save_config(cfg: Dict[str, Any]) -> None:
    _CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    _CONFIG_PATH.write_text(json.dumps(cfg, indent=2), encoding="utf-8")


def _probe_ollama(base_url: str) -> Dict[str, Any]:
    url = f"{base_url.rstrip('/')}/api/tags"
    try:
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=2.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            models = [
                {
                    "name": m.get("name", ""),
                    "size_gb": round((m.get("size", 0) or 0) / (1024**3), 2),
                    "modified_at": m.get("modified_at"),
                }
                for m in data.get("models", [])
                if m.get("name")
            ]
            return {"available": True, "url": base_url, "models": models, "error": None}
    except Exception as exc:
        return {"available": False, "url": base_url, "models": [], "error": str(exc)}


def _has_module(name: str) -> bool:
    return importlib.util.find_spec(name) is not None


@models_router.get("/status")
async def get_local_models_status() -> Dict[str, Any]:
    """Return real availability of local AI models and media engines without blocking event loop."""
    import asyncio
    from src.config import get_ffmpeg_paths
    from utils.hw_accel import fast_cuda_probe

    def _collect_status() -> Dict[str, Any]:
        cfg = _load_config()
        ollama = _probe_ollama(cfg.get("ollama_url", "http://localhost:11434"))
        ffmpeg_cmd, ffprobe_cmd = get_ffmpeg_paths()
        ffmpeg_ok = bool(ffmpeg_cmd and (shutil.which(ffmpeg_cmd) or Path(ffmpeg_cmd).exists()))
        ffprobe_ok = bool(ffprobe_cmd and (shutil.which(ffprobe_cmd) or Path(ffprobe_cmd).exists()))

        has_faster_whisper = _has_module("faster_whisper")
        has_whisper = _has_module("whisper")
        cuda_available, _ = fast_cuda_probe()
        try:
            from src.web_studio.hf_gpu_service import get_configured_local_model
            whisper_id = get_configured_local_model("speech") or f"Systran/faster-whisper-{cfg.get('whisper_model', 'base')}"
        except Exception:
            whisper_id = f"Systran/faster-whisper-{cfg.get('whisper_model', 'base')}"
        try:
            from src.web_studio.hf_gpu_service import inspect_cached_model
            whisper_integrity = inspect_cached_model(whisper_id)
        except Exception as exc:
            whisper_integrity = {"model_id": whisper_id, "complete": False, "missing": [str(exc)]}

        return {
            "config": cfg,
            "ollama": ollama,
            "whisper": {
                "available": has_faster_whisper or has_whisper,
                "backend": "faster-whisper" if has_faster_whisper else ("openai-whisper" if has_whisper else None),
                "cuda_available": cuda_available,
                "selected_model_id": whisper_id,
                "model_cached_and_complete": bool(whisper_integrity.get("complete")),
                "model_cache_integrity": whisper_integrity,
                "supported_sizes": ["tiny", "base", "small", "medium", "large-v3"],
            },
            "vision": {
                "mediapipe": _has_module("mediapipe"),
                "rembg": _has_module("rembg"),
                "opencv": _has_module("cv2"),
            },
            "media_engine": {
                "ffmpeg": ffmpeg_ok,
                "ffmpeg_path": ffmpeg_cmd,
                "ffprobe": ffprobe_ok,
            },
        }

    return await asyncio.to_thread(_collect_status)


@models_router.get("/registry")
async def get_language_model_registry() -> Dict[str, Any]:
    """Expose live hosted text-model options separately from installed local weights."""
    import asyncio
    from src.video_engine.llm_model_registry import list_openuncensored_models

    return await asyncio.to_thread(list_openuncensored_models)


class UpdateLocalModelConfig(BaseModel):
    active_llm: Optional[str] = None
    ollama_url: Optional[str] = None
    whisper_model: Optional[str] = None
    whisper_device: Optional[str] = None
    category_models: Optional[Dict[str, str]] = None


@models_router.post("/config")
async def update_local_models_config(payload: UpdateLocalModelConfig) -> Dict[str, Any]:
    """Persist active local model preferences."""
    cfg = _load_config()
    if payload.active_llm is not None:
        cfg["active_llm"] = payload.active_llm
    if payload.ollama_url is not None:
        cfg["ollama_url"] = payload.ollama_url
    if payload.whisper_model is not None:
        if payload.whisper_model not in {"tiny", "base", "small", "medium", "large-v3"}:
            raise HTTPException(status_code=400, detail="Unsupported Whisper model size")
        cfg["whisper_model"] = payload.whisper_model
    if payload.whisper_device is not None:
        if payload.whisper_device not in {"auto", "cpu", "cuda"}:
            raise HTTPException(status_code=400, detail="Unsupported Whisper device")
        cfg["whisper_device"] = payload.whisper_device
    if payload.category_models is not None:
        from src.web_studio.hf_gpu_service import RECOMMENDED_MODELS
        allowed = {
            str(model["role"]): {item["id"] for item in RECOMMENDED_MODELS
                                 if item.get("role") == model.get("role")
                                 and item.get("runtime_supported", True)
                                 and item.get("download_supported", True)}
            for model in RECOMMENDED_MODELS
            if model.get("runtime_supported", True) and model.get("download_supported", True)
        }
        chosen = dict(cfg.get("category_models") or {})
        for role, model_id in payload.category_models.items():
            if model_id not in allowed.get(role, set()):
                raise HTTPException(status_code=400, detail=f"{model_id} is not a runnable model in category {role}")
            chosen[role] = model_id
        cfg["category_models"] = chosen
    _save_config(cfg)
    return {"ok": True, "config": cfg}


class LocalChatRequest(BaseModel):
    prompt: str
    model: Optional[str] = None
    system: Optional[str] = None


@models_router.post("/chat")
async def run_local_llm_chat(payload: LocalChatRequest) -> Dict[str, Any]:
    """Run a real completion against the local Ollama instance."""
    cfg = _load_config()
    model = payload.model or cfg.get("active_llm")
    if not model:
        raise HTTPException(status_code=400, detail="No active local LLM selected")

    base_url = cfg.get("ollama_url", "http://localhost:11434").rstrip("/")
    body: Dict[str, Any] = {
        "model": model,
        "prompt": payload.prompt,
        "stream": False,
    }
    if payload.system:
        body["system"] = payload.system

    req = urllib.request.Request(
        f"{base_url}/api/generate",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return {
                "model": model,
                "response": data.get("response", ""),
                "done": bool(data.get("done", True)),
            }
    except urllib.error.URLError as exc:
        raise HTTPException(status_code=503, detail=f"Ollama unreachable: {exc}") from exc
