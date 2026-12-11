"""
FastAPI Router for Hugging Face ZeroGPU, Storage Bucket (/data),
Runtime Model Downloads, Edit Planning LLM, and Video Generation.
"""

from __future__ import annotations

import asyncio
import logging
import threading
import time
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.web_studio.api_responses import api_success
from src.web_studio.hf_gpu_service import (
    RECOMMENDED_MODELS,
    download_model_runtime,
    get_storage_bucket_info,
    run_gpu_edit_plan,
    run_gpu_video_generate,
)

logger = logging.getLogger("artemis.gpu")
gpu_router = APIRouter(prefix="/api/gpu", tags=["gpu"])
_download_jobs: dict[str, dict] = {}
_download_lock = threading.Lock()


class DownloadModelRequest(BaseModel):
    model_id: str


class EditPlanRequest(BaseModel):
    prompt: str
    model_id: str = "Qwen/Qwen2.5-1.5B-Instruct"


class VideoGenRequest(BaseModel):
    prompt: str
    num_frames: int = 25


@gpu_router.get("/status")
async def api_gpu_status():
    """Returns storage bucket metrics and recommended runtime models without blocking event loop."""
    try:
        storage = await asyncio.to_thread(get_storage_bucket_info)
    except Exception as exc:
        logger.warning("Failed to inspect GPU storage bucket: %s", exc)
        storage = {"bucket_mounted": False, "error": str(exc), "cached_models": []}
    inventory = {entry["model_id"]: entry for entry in storage.get("model_inventory", [])}
    cached = set(storage.get("cached_models", []))
    models = [
        {
            **model,
            "cached": model["id"] in cached,
            "complete": bool(inventory.get(model["id"], {}).get("complete")),
            "usable": bool(inventory.get(model["id"], {}).get("complete")) and bool(model.get("runtime_supported", True)),
            "integrity": inventory.get(model["id"], {}),
        }
        for model in RECOMMENDED_MODELS
    ]
    return api_success(storage=storage, models=models)


@gpu_router.post("/download")
async def api_gpu_download(req: DownloadModelRequest):
    """Start a durable-volume model download without holding a browser proxy open."""
    if not req.model_id.strip():
        raise HTTPException(status_code=400, detail="model_id is required")
    model_id = req.model_id.strip()
    # Validate synchronously so unsupported models get an immediate, useful response.
    from src.web_studio.hf_gpu_service import RECOMMENDED_MODELS, is_persistent_model_storage_mounted
    if not is_persistent_model_storage_mounted():
        raise HTTPException(status_code=400, detail="Persistent /data model storage is not mounted.")
    selected = next((m for m in RECOMMENDED_MODELS if m["id"] == model_id), None)
    if selected is None or not selected.get("download_supported", True) or not selected.get("runtime_supported", True):
        reason = (selected or {}).get("unsupported_reason") or "No compatible downloader and runtime are registered for this model."
        raise HTTPException(status_code=400, detail=f"{model_id} cannot be downloaded for use by this app: {reason}")

    with _download_lock:
        for job in _download_jobs.values():
            if job["status"] in {"queued", "downloading"}:
                if job["model_id"] == model_id:
                    return api_success(job_id=job["job_id"], model_id=model_id, status=job["status"], category=selected.get("category"))
                raise HTTPException(status_code=409, detail=f"Another model download is already {job['status']} ({job['model_id']}). Wait for it to finish.")
        job_id = f"mdl-{uuid.uuid4().hex[:10]}"
        now = datetime.now(timezone.utc).isoformat()
        _download_jobs[job_id] = {
            "job_id": job_id,
            "model_id": model_id,
            "category": selected.get("category"),
            "status": "queued",
            "progress": None,
            "started_at": now,
            "updated_at": now,
            "error": None,
            "integrity": None,
            "elapsed_sec": None,
        }

    def _run_download() -> None:
        started = time.monotonic()
        with _download_lock:
            _download_jobs[job_id]["status"] = "downloading"
            _download_jobs[job_id]["updated_at"] = datetime.now(timezone.utc).isoformat()
        try:
            result = download_model_runtime(model_id)
            with _download_lock:
                _download_jobs[job_id].update(
                    status="completed",
                    progress=100,
                    integrity=result.get("integrity"),
                    elapsed_sec=result.get("elapsed_sec") or round(time.monotonic() - started, 1),
                    updated_at=datetime.now(timezone.utc).isoformat(),
                )
        except Exception as exc:
            logger.exception("Model download failed for %s", model_id)
            with _download_lock:
                _download_jobs[job_id].update(
                    status="failed",
                    error=str(exc)[:1000],
                    elapsed_sec=round(time.monotonic() - started, 1),
                    updated_at=datetime.now(timezone.utc).isoformat(),
                )

    threading.Thread(target=_run_download, name=f"model-download-{job_id}", daemon=True).start()
    return api_success(job_id=job_id, model_id=model_id, status="queued", category=selected.get("category"))


@gpu_router.get("/download/{job_id}")
async def api_gpu_download_status(job_id: str):
    """Return live state for a background model download."""
    with _download_lock:
        job = _download_jobs.get(job_id)
        if job is None:
            raise HTTPException(status_code=404, detail="Model download job not found (the backend may have restarted).")
        return api_success(**dict(job))


@gpu_router.post("/edit-plan")
async def api_gpu_edit_plan(req: EditPlanRequest):
    """Generates a GPU-accelerated edit plan from a prompt off the main event loop."""
    if not req.prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt is required")
    try:
        result = await asyncio.to_thread(run_gpu_edit_plan, req.prompt.strip(), req.model_id)
        return api_success(result) if isinstance(result, dict) else api_success(result=result)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        logger.exception("GPU edit-plan failed")
        raise HTTPException(status_code=500, detail=str(exc))


@gpu_router.post("/generate-video")
async def api_gpu_generate_video(req: VideoGenRequest):
    """Generates video frames from a text prompt using ZeroGPU off the main event loop."""
    if not req.prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt is required")
    if req.num_frames < 1 or req.num_frames > 250:
        raise HTTPException(status_code=400, detail="num_frames must be between 1 and 250")
    try:
        result = await asyncio.to_thread(run_gpu_video_generate, req.prompt.strip(), req.num_frames)
        return api_success(result) if isinstance(result, dict) else api_success(result=result)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        logger.exception("GPU video generation failed")
        raise HTTPException(status_code=500, detail=str(exc))
