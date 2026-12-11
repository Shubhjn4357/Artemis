"""Live OpenUncensored text-model catalogue and task-aware story model choice."""

from __future__ import annotations

import os
import time
from typing import Any, Dict, List

import requests

API_BASE = "https://api.openuncensored.com/v1"
_CATALOG_CACHE: Dict[str, Any] = {"at": 0.0, "models": []}

# IDs and display names from the provider catalogue. The live API remains the
# source of truth for availability, pricing, and newly added models.
_KNOWN_MODELS = [
    {"id": "deepseek-v4.1-flash-1017-uncensored", "name": "DeepSeek V4.1 Flash 1017 Uncensored", "use": "fact-grounded writing", "tier": "quality"},
    {"id": "kimi-k3.1-pro-uncensored", "name": "Kimi K3.1 Pro Uncensored", "use": "fiction and long-form story", "tier": "creative"},
    {"id": "ergo-uncensored", "name": "Ergo Uncensored", "use": "narrative and structured planning", "tier": "quality"},
    {"id": "glm-5.3-flash-uncensored", "name": "GLM 5.3 Flash Uncensored", "use": "fast, lower-cost drafts", "tier": "fast"},
]
_DISPLAY_NAMES = {row["id"]: row["name"] for row in _KNOWN_MODELS}
_MODEL_PRIORITY = {row["id"]: index for index, row in enumerate(_KNOWN_MODELS)}


def _as_model_rows(payload: Any) -> List[Dict[str, Any]]:
    rows = payload.get("data", payload.get("models", [])) if isinstance(payload, dict) else payload
    if isinstance(rows, dict):
        rows = list(rows.values())
    if not isinstance(rows, list):
        return []
    result = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        model_id = str(row.get("id") or "").strip()
        if not model_id:
            continue
        modalities = row.get("input_modalities") or ["text"]
        category = "vision-language" if "image" in modalities else "story and writing"
        result.append({
            **row,
            "id": model_id,
            "name": str(row.get("name") or _DISPLAY_NAMES.get(model_id) or model_id),
            "category": category,
            "is_local": False,
            "recommended_for": _DISPLAY_NAMES.get(model_id, ""),
            "available_now": row.get("available") is True,
        })
    result.sort(key=lambda row: (_MODEL_PRIORITY.get(row["id"], 1000), row["id"]))
    return result


def list_openuncensored_models(force_refresh: bool = False) -> Dict[str, Any]:
    """Fetches the live hosted model catalogue; never represents these as local weights."""
    now = time.time()
    if not force_refresh and _CATALOG_CACHE["models"] and now - float(_CATALOG_CACHE["at"]) < 300:
        rows = _CATALOG_CACHE["models"]
        return {"provider": "openuncensored", "models": rows, "source": "live_cache", "configured": bool(os.getenv("OPENUNCENSORED_API_KEY"))}
    try:
        response = requests.get(f"{API_BASE}/models", timeout=8)
        response.raise_for_status()
        rows = _as_model_rows(response.json())
        _CATALOG_CACHE.update(at=now, models=rows)
        return {"provider": "openuncensored", "models": rows, "source": "live", "configured": bool(os.getenv("OPENUNCENSORED_API_KEY"))}
    except Exception as exc:
        return {
            "provider": "openuncensored",
            "models": [{**row, "availability": "unknown"} for row in _KNOWN_MODELS],
            "source": "known_catalog_fallback",
            "configured": bool(os.getenv("OPENUNCENSORED_API_KEY")),
            "error": str(exc)[:240],
        }


def choose_openuncensored_story_model(story_mode: str = "auto") -> str:
    """Task-aware routing that only selects a model reported as live/available."""
    catalog = list_openuncensored_models()
    rows = catalog["models"]
    available = {str(r["id"]) for r in rows if r.get("available", True) is not False}
    if catalog["source"] == "known_catalog_fallback":
        available = {str(r["id"]) for r in rows}
    requested = os.getenv("OPENUNCENSORED_MODEL", "").strip()
    if requested and requested in available:
        return requested
    mode = (story_mode or "auto").strip().lower()
    if mode in {"fantasy", "original_fiction"}:
        ranked = ("kimi-k3.1-pro-uncensored", "deepseek-v4.1-flash-1017-uncensored", "glm-5.3-flash-uncensored")
    elif mode == "real_story":
        ranked = ("deepseek-v4.1-flash-1017-uncensored", "ergo-uncensored", "glm-5.3-flash-uncensored")
    else:
        ranked = ("deepseek-v4.1-flash-1017-uncensored", "glm-5.3-flash-uncensored", "ergo-uncensored", "kimi-k3.1-pro-uncensored")
    return next((model_id for model_id in ranked if model_id in available), "")

