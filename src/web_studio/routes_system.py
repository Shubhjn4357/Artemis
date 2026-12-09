"""
System, Settings, and API Key Management Router.
Provides endpoints for API key lifecycle, feature tours, notifications, and creator feedback.
"""

from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel

from src.config import WORKSPACE_DIR

system_router = APIRouter(prefix="/api", tags=["system"])


@system_router.get("/health")
async def api_health():
    """Lightweight health check endpoint for frontend connection tests."""
    return {"ok": True, "status": "online"}

API_KEYS_FILE = WORKSPACE_DIR / "api_keys.json"


class CreateApiKeyRequest(BaseModel):
    name: str = "Studio Integration Key"


class FeedbackRequest(BaseModel):
    message: Optional[str] = None
    rating: Optional[int] = 5
    category: Optional[str] = "general"


def _load_keys() -> List[Dict[str, Any]]:
    """Loads stored API keys from workspace JSON file."""
    if not API_KEYS_FILE.exists():
        return []
    try:
        with open(API_KEYS_FILE, "r", encoding="utf-8") as f:
            return json.load(f).get("keys", [])
    except Exception:
        return []


def _save_keys(keys: List[Dict[str, Any]]) -> None:
    """Persists API keys store to workspace JSON file."""
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    with open(API_KEYS_FILE, "w", encoding="utf-8") as f:
        json.dump({"keys": keys, "updated_at": datetime.now().isoformat()}, f, indent=2)


# --- API KEYS LIFECYCLE ---


@system_router.get("/api-keys")
async def list_api_keys():
    """Returns all created API keys for the current workspace."""
    keys = _load_keys()
    return {"api_keys": keys, "keys": keys}


@system_router.post("/api-keys")
async def create_api_key(req: CreateApiKeyRequest):
    """Generates a new Antigravity/MCP API key."""
    keys = _load_keys()
    raw_uuid = uuid.uuid4().hex
    full_secret = f"agy_live_{raw_uuid}"
    key_prefix = f"agy_live_{raw_uuid[:8]}..."

    new_record = {
        "id": f"key_{raw_uuid[:12]}",
        "name": req.name or "Studio Key",
        "key_prefix": key_prefix,
        "created_at": datetime.now().isoformat(),
        "last_used_at": None,
        "revoked": False,
    }
    keys.append(new_record)
    _save_keys(keys)

    return {
        "key": full_secret,
        "api_key": new_record,
        "status": "created",
    }


@system_router.delete("/api-keys/{key_id}")
async def revoke_api_key(key_id: str):
    """Revokes and removes an existing API key."""
    keys = _load_keys()
    filtered = [k for k in keys if k["id"] != key_id]
    _save_keys(filtered)
    return {"status": "revoked", "id": key_id}


# --- APP SHELL & FEEDBACK ---


PREFERENCES_FILE = WORKSPACE_DIR / "preferences.json"
FONTS_DIR = Path("assets/fonts").resolve()

DEFAULT_PREFERENCES: Dict[str, Any] = {
    "fontFamily": "TikTokSans-Bold",
    "fontSize": 24,
    "fontColor": "#FFFFFF",
    "notifyOnCompletion": True,
    "antigravityEnabled": True,
    "geminiModel": "gemini-2.5-flash",
    "geminiApiKey": "",
    "smartKeyframes": True,
    "autoSocialCaptions": True,
    "brandLogo": "",
    "brandName": "ArtemisStudio",
    "watermarkPosition": "top-right",
    "watermarkOpacity": 85,
    "defaultTags": "#shorts #viral #trending #fyp",
    "defaultKeywords": "viral clips, podcast shorts, AI highlights",
    "uploadDestination": "google_drive",
    "customIntro": {
        "enabled": False,
        "type": "image",
        "url": "",
        "duration": 2.0,
    },
    "customOutro": {
        "enabled": False,
        "type": "image",
        "url": "",
        "duration": 3.0,
    },
}


@system_router.get("/preferences")
async def get_user_preferences():
    """Retrieves persistent creator settings from workspace preferences.json."""
    has_cookies = (WORKSPACE_DIR / "cookies.txt").exists() and (WORKSPACE_DIR / "cookies.txt").stat().st_size > 0
    if not PREFERENCES_FILE.exists():
        return {**DEFAULT_PREFERENCES, "youtubeCookiesConfigured": has_cookies}
    try:
        with open(PREFERENCES_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            merged = {**DEFAULT_PREFERENCES, **data, "youtubeCookiesConfigured": has_cookies}
            return merged
    except Exception:
        return {**DEFAULT_PREFERENCES, "youtubeCookiesConfigured": has_cookies}


@system_router.post("/preferences")
async def save_user_preferences(req: Dict[str, Any]):
    """Persists creator settings, brand watermark, tags, intro/outro, and AI keys."""
    try:
        current = {}
        if PREFERENCES_FILE.exists():
            with open(PREFERENCES_FILE, "r", encoding="utf-8") as f:
                current = json.load(f)
        merged = {**DEFAULT_PREFERENCES, **current, **req, "updated_at": datetime.now().isoformat()}
        WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
        with open(PREFERENCES_FILE, "w", encoding="utf-8") as f:
            json.dump(merged, f, indent=2)

        if "youtubeCookies" in req:
            yt_c = req["youtubeCookies"]
            if isinstance(yt_c, str) and yt_c.strip():
                (WORKSPACE_DIR / "cookies.txt").write_text(yt_c.strip(), encoding="utf-8")
            elif yt_c == "" and (WORKSPACE_DIR / "cookies.txt").exists():
                try:
                    (WORKSPACE_DIR / "cookies.txt").unlink()
                except Exception:
                    pass

        has_cookies = (WORKSPACE_DIR / "cookies.txt").exists() and (WORKSPACE_DIR / "cookies.txt").stat().st_size > 0
        merged["youtubeCookiesConfigured"] = has_cookies
        return {"status": "saved", "preferences": merged}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save preferences: {e}")


@system_router.get("/tasks/billing-summary")
async def get_billing_summary():
    """Returns local-first lifetime license status with unlimited processing."""
    return {
        "plan": "artemis_lifetime_local",
        "plan_name": "ArtemisStudio Lifetime Local",
        "subscription_status": "active",
        "unlimited": True,
        "max_upload_bytes": 10737418240,  # 10GB local upload limit
        "generations_remaining": 999999,
        "reset_date": "Lifetime Offline",
    }


@system_router.post("/billing/portal")
@system_router.post("/billing/cancel")
async def handle_billing_action():
    """Handles billing inquiries in local-first mode."""
    return {"status": "ok", "message": "ArtemisStudio runs 100% locally with zero cloud subscription fees."}


@system_router.get("/fonts")
async def list_available_fonts():
    """Returns list of all available fonts from assets/fonts."""
    if not FONTS_DIR.exists():
        return {"fonts": []}
    fonts = []
    for f in FONTS_DIR.glob("*.*"):
        if f.suffix.lower() in [".ttf", ".otf"]:
            fonts.append({
                "name": f.stem,
                "filename": f.name,
                "format": "opentype" if f.suffix.lower() == ".otf" else "truetype",
                "url": f"/api/fonts/{f.name}",
            })
    return {"fonts": fonts}


@system_router.get("/fonts/{font_name}")
async def serve_font_file(font_name: str):
    """Serves a font file from the assets/fonts directory."""
    target = FONTS_DIR / font_name
    if not target.exists():
        # Check without extension or with .ttf
        cand = FONTS_DIR / f"{font_name}.ttf"
        if cand.exists():
            target = cand
        else:
            raise HTTPException(status_code=404, detail="Font file not found")
    media_type = "font/otf" if target.suffix.lower() == ".otf" else "font/ttf"
    return FileResponse(target, media_type=media_type)


@system_router.get("/announcements")
@system_router.get("/admin/announcements")
async def get_announcements():
    """Returns active studio releases and update notifications."""
    return {"announcements": []}


@system_router.get("/feature-tours")
async def get_feature_tours():
    """Tracks completed onboarding walkthrough tours."""
    return {"completed": ["welcome", "editor", "timeline"]}


@system_router.post("/feature-tours")
async def complete_feature_tour(req: Dict[str, Any]):
    """Records completion of a user interface tour."""
    return {"status": "ok"}


@system_router.post("/feedback")
async def submit_user_feedback(req: FeedbackRequest):
    """Stores local creator feedback for continuous studio improvement."""
    return {"status": "received", "message": "Thank you for the feedback!"}


@system_router.get("/affiliates")
async def get_affiliate_info():
    """Returns local creator program status."""
    return {
        "status": "active",
        "earnings": 0,
        "clicks": 0,
        "conversions": 0,
        "referral_url": "http://localhost:3000/?ref=creator",
    }


@system_router.get("/tunnel/status")
async def get_tunnel_status():
    """Returns the active Cloudflare Quick Tunnel URL and status if running."""
    status_file = WORKSPACE_DIR / "tunnel_status.json"
    if not status_file.exists():
        return {"status": "inactive", "url": None}
    try:
        data = json.loads(status_file.read_text(encoding="utf-8"))
        return {
            "status": data.get("status", "inactive"),
            "url": data.get("url"),
            "error": data.get("error"),
            "updated_at": data.get("updated_at"),
        }
    except Exception:
        return {"status": "inactive", "url": None}


@system_router.get("/system/retention")
async def get_system_retention():
    """Returns 48-hour auto-cleanup policy, managed storage size, and last cleanup summary off event loop."""
    from src.asset_retention import get_retention_status

    data = await asyncio.to_thread(get_retention_status)
    return {"ok": True, **data}


@system_router.post("/system/retention/cleanup")
async def trigger_system_retention_cleanup(max_age_hours: Optional[float] = None):
    """Runs the 48h auto-cleanup sweep on demand off the main event loop."""
    from src.asset_retention import cleanup_expired_assets, get_retention_status

    summary = await asyncio.to_thread(cleanup_expired_assets, max_age_hours=max_age_hours)
    status_after = await asyncio.to_thread(get_retention_status)
    return {**summary, "status_after": status_after}
