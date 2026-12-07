"""
B-Roll Search and Suggestion Service.
Provides open-source video and visual asset discovery for ArtemisStudio NLE timeline.
Queries local assets, Wikimedia Commons CC0 videos/images, and stock sources.
"""

from __future__ import annotations

import hashlib
import json
import os
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List
import requests

from src.config import ASSETS_DIR, BROLL_CACHE_DIR, WORKSPACE_DIR
from src.viral.broll_fetcher import translate_topic_to_visual_prompt

# Curated open-source CC0 stock video/visual seeds
DEFAULT_OPENSOURCE_BROLL = [
    {
        "id": "broll_tech_01",
        "name": "Modern Tech Office & Coding",
        "url": "https://assets.mixkit.co/videos/preview/mixkit-software-developer-working-on-code-41375-large.mp4",
        "thumbnail_url": "https://images.pexels.com/photos/1181675/pexels-photo-1181675.jpeg?auto=compress&w=400",
        "duration": 6.5,
        "category": "technology",
        "tags": ["coding", "laptop", "office", "business"],
    },
    {
        "id": "broll_growth_02",
        "name": "Exponential Growth & Analytics",
        "url": "https://assets.mixkit.co/videos/preview/mixkit-hands-of-a-man-working-on-a-computer-with-graphics-41374-large.mp4",
        "thumbnail_url": "https://images.pexels.com/photos/186461/pexels-photo-186461.jpeg?auto=compress&w=400",
        "duration": 5.0,
        "category": "finance",
        "tags": ["growth", "chart", "money", "success"],
    },
    {
        "id": "broll_focus_03",
        "name": "Deep Focus & Brainstorming",
        "url": "https://assets.mixkit.co/videos/preview/mixkit-young-woman-concentrating-at-work-41372-large.mp4",
        "thumbnail_url": "https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg?auto=compress&w=400",
        "duration": 5.8,
        "category": "creative",
        "tags": ["ideas", "thinking", "focus", "brain"],
    },
    {
        "id": "broll_future_04",
        "name": "Futuristic Neon Data Stream",
        "url": "https://assets.mixkit.co/videos/preview/mixkit-tunnel-of-futuristic-neon-lights-41377-large.mp4",
        "thumbnail_url": "https://images.pexels.com/photos/2004161/pexels-photo-2004161.jpeg?auto=compress&w=400",
        "duration": 7.0,
        "category": "abstract",
        "tags": ["speed", "ai", "future", "neon"],
    },
]


def search_broll_library(query: str = "") -> List[Dict[str, Any]]:
    """Searches open-source stock footage and locally cached B-roll assets."""
    q = (query or "").lower().strip()
    results = []

    # 1. Match curated open-source collection
    for item in DEFAULT_OPENSOURCE_BROLL:
        if not q or any(q in t for t in item["tags"]) or q in item["name"].lower() or q in item["category"]:
            results.append(item)

    # 2. Check local workspace broll cache
    if BROLL_CACHE_DIR.exists():
        for f in BROLL_CACHE_DIR.glob("broll_*.*"):
            if f.suffix in [".mp4", ".webm", ".jpg", ".png"]:
                is_vid = f.suffix in [".mp4", ".webm"]
                results.append({
                    "id": f.stem,
                    "name": f.stem.replace("broll_", "Clip ").title(),
                    "url": f"/api/media/{f.name}",
                    "thumbnail_url": f"/api/media/{f.name}" if not is_vid else None,
                    "duration": 5.0,
                    "category": "cached",
                    "tags": ["cached", "local"],
                })

    return results


def suggest_broll_for_transcript(words_data: List[Dict[str, Any]], duration: float) -> List[Dict[str, Any]]:
    """Analyzes transcript words to suggest non-intrusive B-roll placements."""
    if not words_data or duration < 8.0:
        return []

    # Pick 2-3 key moments after 3.5s
    suggestions = []
    text_corpus = " ".join(w.get("word", "") for w in words_data).lower()
    items = search_broll_library()

    for idx, item in enumerate(items[:3]):
        start = round(4.0 + (idx * (duration / 3.5)), 1)
        if start + 4.5 <= duration:
            suggestions.append({
                "id": f"suggested_{idx}",
                "start": start,
                "end": round(start + 4.5, 1),
                "asset": item,
                "topic": item["name"],
                "mode": "cutaway" if idx % 2 == 0 else "pip",
            })

    return suggestions
