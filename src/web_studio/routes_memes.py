"""
Meme Studio API Router for ArtemisStudio.
Provides endpoints for Memegen template listings, custom meme rendering,
Reddit trending meme retrieval, and speech-driven meme insert planning.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from src.viral.meme_fetcher import MEMEGEN_TEMPLATES, MemeFetcher

memes_router = APIRouter(prefix="/api/memes", tags=["memes"])
fetcher = MemeFetcher()


class GenerateMemeRequest(BaseModel):
    """Payload for custom Memegen meme generation."""
    template: str = Field("rollsafe", description="Template id (e.g. drake, rollsafe, fine)")
    top_text: str = Field("", description="Top caption text")
    bottom_text: str = Field("", description="Bottom caption text")


class PlanMemeRequest(BaseModel):
    """Payload for planning meme insertion from video transcript."""
    transcript: Dict[str, Any]
    target_count: int = 2


@memes_router.get("/templates")
async def get_meme_templates():
    """Returns curated Memegen templates with keywords."""
    return {"templates": MEMEGEN_TEMPLATES}


@memes_router.post("/generate")
async def api_generate_meme(req: GenerateMemeRequest):
    """Generates a custom Memegen template meme or creates local fallback."""
    try:
        path = fetcher.fetch_memegen_meme(
            template=req.template,
            top=req.top_text,
            bottom=req.bottom_text,
        )
        return {
            "status": "success",
            "filename": path.name,
            "url": f"/api/memes/file/{path.name}",
            "template": req.template,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Meme generation failed: {e}")


@memes_router.get("/random")
async def api_get_random_meme(subreddit: str = "memes"):
    """Fetches a trending SFW meme from Reddit via Meme-API (D3vd)."""
    try:
        path, title = fetcher.fetch_reddit_meme(subreddit=subreddit)
        return {
            "status": "success",
            "title": title,
            "filename": path.name,
            "url": f"/api/memes/file/{path.name}",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Reddit meme fetch failed: {e}")


@memes_router.post("/plan")
async def api_plan_memes(req: PlanMemeRequest):
    """Detects punchlines in transcript and plans meme insertion timecodes."""
    try:
        plan = fetcher.plan_meme_insertion(
            transcript_data=req.transcript,
            target_count=req.target_count,
        )
        return {"memes_plan": plan}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Meme planning failed: {e}")


@memes_router.get("/file/{filename}")
async def api_get_meme_file(filename: str):
    """Streams a cached meme image to the browser."""
    path = fetcher.cache_dir / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="Meme image not found")
    media_type = "image/png" if path.suffix.lower() == ".png" else "image/jpeg"
    return FileResponse(path, media_type=media_type)
