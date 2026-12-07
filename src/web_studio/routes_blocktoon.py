"""
BLOCKTOON STORYTIME 3D — Full 3D Studio FastAPI Router.
Exposes Character DNA CRUD, Environment/Clip/Camera catalogs, AI Command/Story Generator,
and 9:16 (1080x1920 @ 30fps) episode rendering endpoints.
"""

from __future__ import annotations

import json
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.animation_studio import ANIMATION_WORKSPACE_DIR
from src.animation_studio.asset_importer import extract_zip_assets, list_imported_assets
from src.animation_studio.blocktoon_dna import (
    load_character_dna_library,
    save_character_dna,
)
from src.animation_studio.blocktoon_story_gen import (
    EPISODES_DIR,
    STORY_CATEGORIES,
    generate_storytime_episode,
    render_blocktoon_episode,
)
from src.animation_studio.published_records import (
    load_published_records,
    record_and_cleanup_published_video,
)
from src.animation_studio.script_tracker import list_script_history
from src.animation_studio.upload_scheduler import (
    enqueue_stuck_episodes,
    load_scheduled_uploads,
    process_due_scheduled_uploads,
)
from src.animation_studio.what_if_pipeline import (
    HINGLISH_TECH_PRESETS,
    WHAT_IF_PRESETS,
    apply_lufs_mastering,
    generate_hinglish_tech_episode,
    generate_what_if_episode,
)
from src.youtube_auth import TOKEN_FILE, get_authenticated_service
from src.youtube_quota_manager import can_upload_today, check_rate_limit_cooldown, get_daily_quota_tracker, record_successful_upload

blocktoon_router = APIRouter(prefix="/api/blocktoon", tags=["blocktoon"])
BLOCKTOON_STATUS_FILE = ANIMATION_WORKSPACE_DIR / "blocktoon_render_status.json"

ENVIRONMENTS = [
    "suburban_street", "classroom", "playground", "house_interior", "bedroom",
    "kitchen", "park", "city_street", "restaurant", "office",
]

CLIPS = [
    "idle", "walk", "run", "jump", "stop", "turn", "sit", "stand", "fall",
    "walk_toward", "walk_away", "point", "wave", "gesture", "arms_crossed",
    "shrug", "head_tilt", "look_around", "nod", "shake_head", "hands_on_hips",
    "face_cover", "think", "happy", "sad", "angry", "surprised", "confused", "scared",
]

CAMERA_PRESETS = [
    "extreme_close_up", "close_up", "medium_close_up", "medium", "full_body",
    "wide", "establishing", "over_shoulder", "two_shot", "low_angle",
    "high_angle", "side_profile", "pov",
]


VEHICLES = ["car", "truck", "plane", "tank", "boat", "ship"]
BIOMES = ["suburbs", "city", "forest", "ocean_coast", "desert", "snowy_peaks"]
HAIR_STYLES = ["short", "spiky", "curly", "long", "bun", "mohawk", "pigtails", "pompadour", "bob", "afro"]
ACCESSORIES = ["none", "glasses", "sunglasses", "cap", "beanie", "headphones", "crown", "backpack", "bowtie"]
SHOE_STYLES = ["sneakers", "boots", "loafers", "hi_tops"]
EYE_STYLES = ["round", "large", "wide", "determined"]
MOUTH_STYLES = ["smile", "grin", "smirk", "tiny", "frown"]


class CharacterDNAPayload(BaseModel):
    id: str
    name: str
    entity_type: Optional[str] = "human"
    role: Optional[str] = "Custom Character"
    head_shape: str = "rounded_square"
    eye_style: str = "large"
    mouth_style: Optional[str] = "smile"
    hair_style: str = "short"
    clothing: str = "hoodie"
    shoe_style: Optional[str] = "sneakers"
    accessory: Optional[str] = "none"
    proportions: Dict[str, float] = {"height": 1.0, "width": 1.0}
    palette: Dict[str, str]
    voice: Dict[str, str] = {"id": "en-US-AndrewNeural", "pitch": "+0Hz", "rate": "+0%"}


class StoryGenRequest(BaseModel):
    category: str = "Mystery"
    topic: str = ""
    command: str = ""


class EpisodeRenderRequest(BaseModel):
    episode: Dict[str, Any]
    width: int = 1080
    height: int = 1920
    fps: int = 30


@blocktoon_router.get("/dna")
async def api_list_dna():
    return {"cast": load_character_dna_library()}


@blocktoon_router.post("/dna")
async def api_save_dna(payload: CharacterDNAPayload):
    saved = save_character_dna(payload.model_dump())
    return {"status": "saved", "character": saved}


@blocktoon_router.get("/catalog")
async def api_get_catalog():
    return {
        "environments": ENVIRONMENTS,
        "biomes": BIOMES,
        "vehicles": VEHICLES,
        "hair_styles": HAIR_STYLES,
        "accessories": ACCESSORIES,
        "shoe_styles": SHOE_STYLES,
        "eye_styles": EYE_STYLES,
        "mouth_styles": MOUTH_STYLES,
        "clips": CLIPS,
        "camera_presets": CAMERA_PRESETS,
        "visemes": ["Neutral", "A", "E", "I", "O", "U", "MBP", "FV", "L"],
        "emotions": ["neutral", "happy", "sad", "angry", "surprised", "confused", "scared"],
        "categories": STORY_CATEGORIES,
    }


@blocktoon_router.post("/generate-story")
async def api_generate_story(req: StoryGenRequest):
    ep = generate_storytime_episode(category=req.category, custom_topic=req.command or req.topic)
    # Apply natural-language command hints if supplied
    cmd = (req.command or "").lower()
    if cmd:
        for env in ENVIRONMENTS:
            if env.replace("_", " ") in cmd or env in cmd:
                for sc in ep["scenes"]:
                    sc["env"] = env
                break
        for clip in CLIPS:
            if clip.replace("_", " ") in cmd:
                ep["scenes"][0]["actors"][0]["clip"] = clip
                break
    return ep


@blocktoon_router.get("/status")
async def api_render_status():
    st = {}
    if BLOCKTOON_STATUS_FILE.exists():
        try:
            st = json.loads(BLOCKTOON_STATUS_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    episodes = [
        {"name": p.name, "url": f"/api/media/{p.name}", "size_mb": round(p.stat().st_size / (1024 * 1024), 2)}
        for p in sorted(EPISODES_DIR.glob("*.mp4"), key=lambda x: x.stat().st_mtime, reverse=True)
    ]
    return {"render": st, "episodes": episodes}


@blocktoon_router.post("/render")
async def api_render_episode(req: EpisodeRenderRequest):
    ep = req.episode
    ep_id = ep.get("episode_id", "ep_custom")

    def _worker():
        BLOCKTOON_STATUS_FILE.write_text(json.dumps({"episode_id": ep_id, "status": "rendering"}), encoding="utf-8")
        try:
            out = render_blocktoon_episode(ep, width=req.width, height=req.height, fps=req.fps)
            BLOCKTOON_STATUS_FILE.write_text(json.dumps({
                "episode_id": ep_id,
                "status": "completed",
                "output_url": f"/api/media/{out.name}",
            }), encoding="utf-8")
        except Exception as exc:
            BLOCKTOON_STATUS_FILE.write_text(json.dumps({"episode_id": ep_id, "status": "failed", "error": str(exc)}), encoding="utf-8")

    threading.Thread(target=_worker, daemon=True).start()
    return {"status": "started", "episode_id": ep_id}


class PublishEpisodeRequest(BaseModel):
    filename: str
    title: str
    description: str = ""
    is_short: bool = True


class WhatIfRequest(BaseModel):
    topic: str = "rewind_10s"
    mode: str = "what_if"


@blocktoon_router.post("/what-if")
async def api_generate_what_if(req: WhatIfRequest):
    """Deterministic 7-Beat What-If or @techsimplifiedbykt Hinglish Tech Explainer generator."""
    if req.mode == "tech_hinglish":
        return generate_hinglish_tech_episode(req.topic)
    return generate_what_if_episode(req.topic)


@blocktoon_router.get("/what-if/presets")
async def api_what_if_presets():
    return {
        "presets": [{"id": k, "title": v["title"], "mode": "what_if"} for k, v in WHAT_IF_PRESETS.items()]
        + [{"id": k, "title": v["title"], "mode": "tech_hinglish"} for k, v in HINGLISH_TECH_PRESETS.items()]
    }


@blocktoon_router.get("/published")
async def api_get_published_records():
    """Returns published YouTube URLs/embeds for preview & DB records."""
    return {"records": load_published_records()}


@blocktoon_router.get("/script-history")
async def api_get_script_history():
    """Returns tracked scripts & topics from SQLite deduplication DB."""
    return {"history": list_script_history()}


@blocktoon_router.get("/schedule")
async def api_get_upload_schedule():
    """Lists quota-deferred & scheduled uploads (and auto-queues any stuck MP4s)."""
    enqueue_stuck_episodes()
    return {"scheduled": load_scheduled_uploads()}


@blocktoon_router.post("/schedule/run-due")
async def api_run_due_uploads():
    """Publishes due scheduled videos if quota & anti-ban cooldown allow."""
    return process_due_scheduled_uploads()


@blocktoon_router.get("/assets/glb")
async def api_list_glb_assets():
    """Lists imported 3D (.glb/.gltf) and 2D (.png/.svg) assets + free disk space."""
    return list_imported_assets()


class ZipImportRequest(BaseModel):
    zip_path: str
    subfolder: str = ""


@blocktoon_router.post("/assets/import-zip")
async def api_import_zip_assets(req: ZipImportRequest):
    """Safely extracts 3D/2D assets from a .zip archive into the studio asset library."""
    return extract_zip_assets(Path(req.zip_path), subfolder=req.subfolder)


@blocktoon_router.get("/youtube-quota")
async def api_youtube_quota_status(live: bool = False):
    """Live YouTube Data API v3 token & daily upload quota checker."""
    tracker = get_daily_quota_tracker()
    token_status = "missing"
    token_expiry = None
    live_channel: Optional[Dict[str, Any]] = None
    if TOKEN_FILE.exists():
        try:
            tdata = json.loads(TOKEN_FILE.read_text(encoding="utf-8"))
            token_expiry = tdata.get("expiry")
            token_status = "valid" if tdata.get("refresh_token") or tdata.get("token") else "invalid"
        except Exception:
            token_status = "invalid"

    if live and token_status == "valid":
        try:
            yt = get_authenticated_service()
            ch_res = yt.channels().list(part="snippet,statistics", mine=True).execute()
            items = ch_res.get("items") or []
            if items:
                sn = items[0].get("snippet", {})
                st = items[0].get("statistics", {})
                live_channel = {
                    "title": sn.get("title"),
                    "custom_url": sn.get("customUrl"),
                    "subscribers": st.get("subscriberCount"),
                    "videos": st.get("videoCount"),
                }
        except Exception as exc:
            live_channel = {"error": str(exc)}

    return {
        "channel": (live_channel or {}).get("custom_url") or "@unoptimiseai",
        "token_status": token_status,
        "token_expiry": token_expiry,
        "live_channel": live_channel,
        "cycle_date": tracker["cycle_date"],
        "daily_limit_units": tracker["daily_limit_units"],
        "units_used": tracker["units_used"],
        "units_remaining": tracker["units_remaining"],
        "percent_used": tracker.get("percent_used", 0.0),
        "percent_remaining": tracker.get("percent_remaining", 100.0),
        "cost_per_upload": tracker["cost_per_upload"],
        "uploads_today": tracker["uploads_today"],
        "max_daily_uploads": tracker["max_daily_uploads"],
        "uploads_remaining": tracker["uploads_remaining"],
        "safe_daily_cap": tracker.get("safe_daily_cap", 30),
        "cooldown_remaining_sec": tracker.get("cooldown_remaining_sec", 0),
        "can_upload": tracker["can_upload"] and token_status == "valid",
        "next_reset_at": tracker["next_reset_at"],
    }


@blocktoon_router.post("/publish")
async def api_publish_and_cleanup(req: PublishEpisodeRequest):
    """Publishes rendered MP4 to @unoptimiseai, auto-cleans local file, saves YouTube URL record."""
    from googleapiclient.http import MediaFileUpload

    allowed, reason, _ = can_upload_today()
    if not allowed:
        raise HTTPException(status_code=429, detail=reason)
    ready, wait_sec, cd_reason = check_rate_limit_cooldown(req.title)
    if not ready:
        raise HTTPException(status_code=429, detail=cd_reason)

    mp4 = (EPISODES_DIR / Path(req.filename).name).resolve()
    if not mp4.exists():
        raise HTTPException(status_code=404, detail=f"Episode '{req.filename}' not found")

    apply_lufs_mastering(mp4)
    yt = get_authenticated_service()
    title = req.title if ("#Shorts" in req.title or not req.is_short) else f"{req.title} #Shorts"
    body = {
        "snippet": {
            "title": title,
            "description": req.description or f"{title}\n\n#Shorts #WhatIfAnimation #3DAnimation",
            "tags": ["Shorts", "WhatIfAnimation", "Animation", "Storytime"],
            "categoryId": "1",
        },
        "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False},
    }
    media = MediaFileUpload(str(mp4), chunksize=4 * 1024 * 1024, resumable=True, mimetype="video/mp4")
    upload_req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp = None
    while resp is None:
        _, resp = upload_req.next_chunk()
    vid = resp["id"]
    record_successful_upload(vid, title, str(mp4))
    rec = record_and_cleanup_published_video(vid, title, local_path=mp4, is_short=req.is_short)
    return {"status": "published", "record": rec}
