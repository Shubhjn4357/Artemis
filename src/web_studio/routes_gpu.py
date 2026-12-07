"""
FastAPI Router for Hugging Face ZeroGPU, Storage Bucket (/data),
Runtime Model Downloads, Edit Planning LLM, and Video Generation.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.web_studio.hf_gpu_service import (
    RECOMMENDED_MODELS,
    download_model_runtime,
    get_storage_bucket_info,
    run_gpu_edit_plan,
    run_gpu_video_generate,
)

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
    return {
        "storage": get_storage_bucket_info(),
        "models": RECOMMENDED_MODELS,
    }


@gpu_router.post("/download")
async def api_gpu_download(req: DownloadModelRequest):
    try:
        return download_model_runtime(req.model_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@gpu_router.post("/edit-plan")
async def api_gpu_edit_plan(req: EditPlanRequest):
    if not req.prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt is required")
    try:
        return run_gpu_edit_plan(req.prompt.strip(), req.model_id)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@gpu_router.post("/generate-video")
async def api_gpu_generate_video(req: VideoGenRequest):
    if not req.prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt is required")
    try:
        return run_gpu_video_generate(req.prompt.strip(), req.num_frames)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
