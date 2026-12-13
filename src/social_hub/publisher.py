"""
ArtemisStudio Multi-Platform Publisher & Live Analytics Engine.
Executes real API calls for Twitch Helix, Instagram Graph v20, Facebook Graph v20, and YouTube.
"""

from __future__ import annotations

import time
from typing import Any, Dict, List

import requests

from src.animation_studio.published_records import load_published_records
from src.social_hub.oauth_registry import (
    CONNECTIONS_FILE,
    _read_json,
    _write_json,
    get_app_credentials,
    list_connections,
)
from src.youtube_auth import TOKEN_FILE as YT_TOKEN_FILE, get_authenticated_service
from src.youtube_quota_manager import get_daily_quota_tracker


def publish_to_platform(provider: str, message: str, video_url: str = "", title: str = "") -> Dict[str, Any]:
    conns = _read_json(CONNECTIONS_FILE, {})
    conn = conns.get(provider)
    if not conn and provider == "instagram":
        conn = conns.get("instagram-standalone")
        if conn:
            provider = "instagram-standalone"

    if provider == "youtube":
        return {
            "provider": "youtube",
            "status": "linked",
            "note": "Use /api/blocktoon/publish for full MP4 upload with -14 LUFS & auto-cleanup",
            "recent_uploads": len(load_published_records()),
        }

    if not conn or not conn.get("access_token"):
        return {"provider": provider, "status": "not_connected", "error": f"{provider} is not connected via OAuth yet."}

    token = conn["access_token"]
    uid = conn.get("id", "")
    cid, _ = get_app_credentials(provider)

    if provider == "twitch":
        _, csec = get_app_credentials(provider)
        text = f"{title or message} {video_url}".strip()[:500]
        r = requests.post(
            "https://api.twitch.tv/helix/chat/announcements",
            params={"broadcaster_id": uid, "moderator_id": uid},
            headers={"Authorization": f"Bearer {token}", "Client-Id": cid, "Content-Type": "application/json"},
            json={"message": text, "color": "purple"},
            timeout=15,
        )
        if r.status_code == 401 and conn.get("refresh_token") and csec:
            ref = requests.post(
                "https://id.twitch.tv/oauth2/token",
                data={
                    "grant_type": "refresh_token",
                    "refresh_token": conn["refresh_token"],
                    "client_id": cid,
                    "client_secret": csec,
                },
                timeout=15,
            )
            if ref.ok:
                tok_data = ref.json()
                token = tok_data.get("access_token", token)
                conn["access_token"] = token
                if tok_data.get("refresh_token"):
                    conn["refresh_token"] = tok_data["refresh_token"]
                conns[provider] = conn
                _write_json(CONNECTIONS_FILE, conns)
                r = requests.post(
                    "https://api.twitch.tv/helix/chat/announcements",
                    params={"broadcaster_id": uid, "moderator_id": uid},
                    headers={"Authorization": f"Bearer {token}", "Client-Id": cid, "Content-Type": "application/json"},
                    json={"message": text, "color": "purple"},
                    timeout=15,
                )
        return {"provider": "twitch", "status": "published" if r.ok else "error", "http_status": r.status_code, "response": r.text[:250]}

    if provider in ("instagram-standalone", "instagram"):
        base = conn.get("api_base") or (
            "https://graph.facebook.com/v20.0" if token.startswith("EAA") or provider == "instagram" else "https://graph.instagram.com/v20.0"
        )
        if not uid:
            return {"provider": provider, "status": "error", "error": "Missing Instagram Account ID (id is empty). Reconnect with pages_show_list or Instagram Login."}
        if not video_url:
            return {"provider": provider, "status": "error", "error": "Instagram Reels requires a public HTTPS video_url."}
        c_res = requests.post(
            f"{base}/{uid}/media",
            params={"media_type": "REELS", "video_url": video_url, "caption": f"{title}\n\n{message}".strip()[:2200], "access_token": token},
            timeout=25,
        ).json()
        creation_id = c_res.get("id")
        if not creation_id:
            return {"provider": provider, "status": "error", "response": c_res}
        for _ in range(8):
            st = requests.get(f"{base}/{creation_id}", params={"fields": "status_code", "access_token": token}, timeout=15).json()
            if st.get("status_code") == "FINISHED":
                break
            time.sleep(2)
        pub = requests.post(f"{base}/{uid}/media_publish", params={"creation_id": creation_id, "access_token": token}, timeout=20).json()
        return {"provider": provider, "status": "published" if pub.get("id") else "error", "post_id": pub.get("id"), "response": pub}

    if provider == "facebook":
        endpoint = f"https://graph.facebook.com/v20.0/{uid}/feed"
        r = requests.post(endpoint, params={"message": f"{title}\n\n{message}".strip(), "link": video_url or None, "access_token": token}, timeout=20).json()
        return {"provider": "facebook", "status": "published" if r.get("id") else "error", "response": r}

    return {"provider": provider, "status": "unsupported_publish", "note": "OAuth token stored; add platform-specific publish handler."}


def fetch_cross_platform_analytics() -> Dict[str, Any]:
    conns = list_connections()
    raw_conns = _read_json(CONNECTIONS_FILE, {})
    metrics: List[Dict[str, Any]] = []

    # 1. Live YouTube Channel Analytics
    if YT_TOKEN_FILE.exists():
        try:
            yt = get_authenticated_service()
            ch = yt.channels().list(part="snippet,statistics", mine=True).execute()
            item = (ch.get("items") or [{}])[0]
            st = item.get("statistics", {})
            qt = get_daily_quota_tracker()
            metrics.append({
                "provider": "youtube",
                "connected": True,
                "handle": item.get("snippet", {}).get("customUrl") or "@unoptimiseai",
                "followers": int(st.get("subscriberCount", 0)),
                "views": int(st.get("viewCount", 0)),
                "posts": int(st.get("videoCount", 0)),
                "quota_remaining_pct": qt.get("percent_remaining", 100.0),
                "uploads_remaining": qt.get("uploads_remaining", 0),
            })
        except Exception as exc:
            metrics.append({"provider": "youtube", "connected": True, "error": str(exc)})

    # 2. Live Twitch Analytics
    if "twitch" in raw_conns and raw_conns["twitch"].get("access_token"):
        tc = raw_conns["twitch"]
        cid, _ = get_app_credentials("twitch")
        try:
            f_res = requests.get(
                "https://api.twitch.tv/helix/channels/followers",
                params={"broadcaster_id": tc["id"]},
                headers={"Authorization": f"Bearer {tc['access_token']}", "Client-Id": cid},
                timeout=15,
            ).json()
            metrics.append({
                "provider": "twitch",
                "connected": True,
                "handle": tc.get("username"),
                "followers": int(f_res.get("total", 0)),
                "views": 0,
                "posts": 0,
            })
        except Exception as exc:
            metrics.append({"provider": "twitch", "connected": True, "error": str(exc)})

    # 3. Live Instagram Insights
    for ig_key in ("instagram-standalone", "instagram"):
        if ig_key in raw_conns and raw_conns[ig_key].get("access_token"):
            ic = raw_conns[ig_key]
            base = "https://graph.instagram.com/v20.0" if ig_key == "instagram-standalone" else "https://graph.facebook.com/v20.0"
            try:
                ins = requests.get(
                    f"{base}/{ic['id']}/insights",
                    params={"metric": "impressions,reach,profile_views", "period": "day", "access_token": ic["access_token"]},
                    timeout=15,
                ).json()
                vals = {d.get("name"): (d.get("values") or [{}])[0].get("value", 0) for d in ins.get("data", [])}
                metrics.append({
                    "provider": ig_key,
                    "connected": True,
                    "handle": ic.get("username"),
                    "followers": 0,
                    "views": int(vals.get("reach", 0)),
                    "impressions": int(vals.get("impressions", 0)),
                    "posts": 0,
                })
            except Exception as exc:
                metrics.append({"provider": ig_key, "connected": True, "error": str(exc)})

    return {"connected_count": len(conns), "metrics": metrics, "published_records": len(load_published_records())}
