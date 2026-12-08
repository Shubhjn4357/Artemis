"""
Agentic Studio & Autonomous Content Generation Router.
Exposes endpoints for multi-agent topic research, viral script generation,
SEO title variant ranking, and thumbnail prompt ideation.
"""

from __future__ import annotations

from typing import Any, Dict, Optional
from fastapi import APIRouter
from pydantic import BaseModel

from src.web_studio.agentic_studio import (
    generate_seo_titles,
    research_topic_and_script,
)

agentic_router = APIRouter(prefix="/api/agentic", tags=["agentic"])


class ScriptGenerateRequest(BaseModel):
    topic: str
    video_type: Optional[str] = "short"
    tone: Optional[str] = "high_energy"
    provider: Optional[str] = "gemini"


class TitlesRequest(BaseModel):
    topic: str
    count: Optional[int] = 6


@agentic_router.post("/generate-script")
async def api_generate_script(req: ScriptGenerateRequest):
    """Executes 7-agent pipeline to generate research, viral script, titles, and thumbnail ideas."""
    return research_topic_and_script(
        topic=req.topic,
        video_type=req.video_type or "short",
        tone=req.tone or "high_energy",
        provider=req.provider or "gemini",
    )


@agentic_router.post("/seo-titles")
async def api_get_seo_titles(req: TitlesRequest):
    """Predicts high-CTR curiosity title variants with heuristic CTR & curiosity scores."""
    titles = generate_seo_titles(topic=req.topic, count=req.count or 6)
    return {"topic": req.topic, "titles": titles}


@agentic_router.get("/status")
async def api_agentic_status():
    """Returns autonomous agent capabilities and configured model providers."""
    return {
        "enabled": True,
        "agents": [
            "ResearchAgent",
            "FactCheckAgent",
            "ScriptWriterAgent",
            "VisualsAgent",
            "VoiceoverAgent",
            "TitleTagOptimizerAgent",
            "ThumbnailAgent",
        ],
        "supported_providers": ["gemini", "deepseek", "claude", "ollama"],
    }
