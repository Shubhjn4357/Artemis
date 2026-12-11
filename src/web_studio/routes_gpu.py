"""
FastAPI Router for Hugging Face ZeroGPU, Storage Bucket (/data),
Runtime Model Downloads, Edit Planning LLM, and Video Generation.
"""

from __future__ import annotations

import asyncio
import logging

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
    """Downloads a Hugging Face model into the /data runtime cache off the main event loop."""
    if not req.model_id.strip():
        raise HTTPException(status_code=400, detail="model_id is required")
    try:
        result = await asyncio.to_thread(download_model_runtime, req.model_id.strip())
        return api_success(result) if isinstance(result, dict) else api_success(result=result)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.exception("Model download failed for %s", req.model_id)
        raise HTTPException(status_code=500, detail=str(exc))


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
