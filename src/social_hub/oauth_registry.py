"""
ArtemisStudio OAuth2 Registry & Token Manager.
Supports Twitch, Instagram, Facebook, YouTube, TikTok, X, Threads, LinkedIn, Discord, and Reddit.
"""

from __future__ import annotations

import json
import os
import secrets
import urllib.parse
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests

from src.config import WORKSPACE_DIR
from src.youtube_auth import TOKEN_FILE as YT_TOKEN_FILE

PROVIDERS_DIR = Path(__file__).resolve().parent / "providers"
CREDENTIALS_FILE = WORKSPACE_DIR / "social_hub_credentials.json"
CONNECTIONS_FILE = WORKSPACE_DIR / "social_hub_connections.json"
OAUTH_STATES: Dict[str, Dict[str, str]] = {}

PROVIDER_SPECS: Dict[str, Dict[str, Any]] = {
    "twitch": {
        "name": "Twitch",
        "env_id": "TWITCH_CLIENT_ID",
        "env_secret": "TWITCH_CLIENT_SECRET",
        "auth_url": "https://id.twitch.tv/oauth2/authorize",
        "token_url": "https://id.twitch.tv/oauth2/token",
        "scopes": ["user:write:chat", "user:read:chat", "moderator:manage:announcements", "moderator:read:followers"],
        "max_length": 500,
    },
    "instagram-standalone": {
        "name": "Instagram",
        "env_id": "INSTAGRAM_APP_ID",
        "env_secret": "INSTAGRAM_APP_SECRET",
        "auth_url": "https://www.instagram.com/oauth/authorize",
        "token_url": "https://api.instagram.com/oauth/access_token",
        "scopes": [
            "instagram_business_basic",
            "instagram_business_content_publish",
            "instagram_business_manage_comments",
            "instagram_business_manage_insights",
            "instagram_business_manage_messages",
        ],
        "max_length": 2200,
    },
    "facebook": {
        "name": "Facebook Page",
        "env_id": "FACEBOOK_APP_ID",
        "env_secret": "FACEBOOK_APP_SECRET",
        "auth_url": "https://www.facebook.com/v20.0/dialog/oauth",
        "token_url": "https://graph.facebook.com/v20.0/oauth/access_token",
        "scopes": ["pages_show_list", "pages_manage_posts", "pages_read_engagement", "publish_video"],
        "max_length": 63206,
    },
    "youtube": {
        "name": "YouTube",
        "env_id": "GOOGLE_CLIENT_ID",
        "env_secret": "GOOGLE_CLIENT_SECRET",
        "auth_url": "https://accounts.google.com/o/oauth2/v2/auth",
        "token_url": "https://oauth2.googleapis.com/token",
        "scopes": ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"],
        "max_length": 5000,
    },
    "tiktok": {
        "name": "TikTok",
        "env_id": "TIKTOK_CLIENT_ID",
        "env_secret": "TIKTOK_CLIENT_SECRET",
        "auth_url": "https://www.tiktok.com/v2/auth/authorize/",
        "token_url": "https://open.tiktokapis.com/v2/oauth/token/",
        "scopes": ["user.info.basic", "video.upload", "video.publish"],
        "max_length": 2200,
    },
    "threads": {
        "name": "Threads",
        "env_id": "THREADS_APP_ID",
        "env_secret": "THREADS_APP_SECRET",
        "auth_url": "https://threads.net/oauth/authorize",
        "token_url": "https://graph.threads.net/oauth/access_token",
        "scopes": ["threads_basic", "threads_content_publish", "threads_manage_insights"],
        "max_length": 500,
    },
    "x": {
        "name": "X (Twitter)",
        "env_id": "X_CLIENT_ID",
        "env_secret": "X_CLIENT_SECRET",
        "auth_url": "https://twitter.com/i/oauth2/authorize",
        "token_url": "https://api.twitter.com/2/oauth2/token",
        "scopes": ["tweet.read", "tweet.write", "users.read", "offline.access"],
        "max_length": 280,
    },
    "linkedin": {
        "name": "LinkedIn",
        "env_id": "LINKEDIN_CLIENT_ID",
        "env_secret": "LINKEDIN_CLIENT_SECRET",
        "auth_url": "https://www.linkedin.com/oauth/v2/authorization",
        "token_url": "https://www.linkedin.com/oauth/v2/accessToken",
        "scopes": ["openid", "profile", "w_member_social"],
        "max_length": 3000,
    },
    "discord": {
        "name": "Discord",
        "env_id": "DISCORD_CLIENT_ID",
        "env_secret": "DISCORD_CLIENT_SECRET",
        "auth_url": "https://discord.com/api/oauth2/authorize",
        "token_url": "https://discord.com/api/oauth2/token",
        "scopes": ["identify", "bot", "webhook.incoming"],
        "max_length": 2000,
    },
}


def _read_json(path: Path, default: Any) -> Any:
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            pass
    return default


def _write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2), encoding="utf-8")


def get_app_credentials(provider: str) -> Tuple[str, str]:
    spec = PROVIDER_SPECS.get(provider, {})
    saved = _read_json(CREDENTIALS_FILE, {}).get(provider, {})
    cid = saved.get("client_id") or os.environ.get(spec.get("env_id", ""), "")
    csec = saved.get("client_secret") or os.environ.get(spec.get("env_secret", ""), "")
    return cid, csec


def save_app_credentials(provider: str, client_id: str, client_secret: str) -> Dict[str, Any]:
    creds = _read_json(CREDENTIALS_FILE, {})
    creds[provider] = {"client_id": client_id.strip(), "client_secret": client_secret.strip(), "updated_at": datetime.now(timezone.utc).isoformat()}
    _write_json(CREDENTIALS_FILE, creds)
    return {"provider": provider, "configured": bool(client_id.strip() and client_secret.strip())}


def list_connections() -> Dict[str, Dict[str, Any]]:
    conns = _read_json(CONNECTIONS_FILE, {})
    if YT_TOKEN_FILE.exists() and "youtube" not in conns:
        conns["youtube"] = {
            "provider": "youtube",
            "id": "unoptimiseai",
            "name": "unOptimise Ai",
            "username": "@unoptimiseai",
            "connected_at": datetime.now(timezone.utc).isoformat(),
            "source": "token.json",
        }
    return conns


def remove_connection(provider: str) -> None:
    conns = _read_json(CONNECTIONS_FILE, {})
    if provider in conns:
        del conns[provider]
        _write_json(CONNECTIONS_FILE, conns)


def list_social_providers() -> List[Dict[str, Any]]:
    conns = list_connections()
    copied_files = sorted(p.name.replace(".provider.ts", "") for p in PROVIDERS_DIR.glob("*.provider.ts")) if PROVIDERS_DIR.exists() else []
    out: List[Dict[str, Any]] = []
    for pid, spec in PROVIDER_SPECS.items():
        cid, csec = get_app_credentials(pid)
        conn = conns.get(pid)
        out.append({
            "id": pid,
            "name": spec["name"],
            "scopes": spec["scopes"],
            "max_length": spec["max_length"],
            "env_id": spec["env_id"],
            "env_secret": spec["env_secret"],
            "configured": bool(cid and csec) or (pid == "youtube" and YT_TOKEN_FILE.exists()),
            "connected": bool(conn),
            "account": conn,
            "postiz_file": f"{pid}.provider.ts" if pid in copied_files else None,
        })
    # Include remaining copied Postiz providers from src/social_postiz/providers/
    for fname in copied_files:
        if fname not in PROVIDER_SPECS:
            out.append({
                "id": fname,
                "name": fname.replace(".", " ").title(),
                "scopes": [],
                "max_length": 2000,
                "configured": False,
                "connected": fname in conns,
                "account": conns.get(fname),
                "postiz_file": f"{fname}.provider.ts",
            })
    return out


def build_oauth_url(provider: str, redirect_uri: str) -> Dict[str, str]:
    from dotenv import load_dotenv
    load_dotenv(override=True)
    spec = PROVIDER_SPECS.get(provider)
    if not spec:
        raise ValueError(f"Unsupported OAuth provider: {provider}")
    cid, csec = get_app_credentials(provider)
    if not cid or not csec:
        raise ValueError(f"Missing {spec['env_id']} / {spec['env_secret']} for {spec['name']}. Save App ID & Secret first.")
    state = secrets.token_urlsafe(24)
    OAUTH_STATES[state] = {"provider": provider, "redirect_uri": redirect_uri}
    ig_config_id = os.getenv("INSTAGRAM_CONFIG_ID", "").strip()
    if provider == "instagram-standalone" and ig_config_id:
        params = {
            "response_type": "code",
            "client_id": cid,
            "redirect_uri": redirect_uri,
            "config_id": ig_config_id,
            "override_default_response_type": "true",
            "state": state,
        }
        return {"url": f"https://www.facebook.com/v20.0/dialog/oauth?{urllib.parse.urlencode(params)}", "state": state}

    params = {
        "response_type": "code",
        "client_id": cid,
        "redirect_uri": redirect_uri,
        "scope": " ".join(spec["scopes"]) if provider != "instagram-standalone" else ",".join(spec["scopes"]),
        "state": state,
    }
    if provider == "youtube":
        params["access_type"] = "offline"
        params["prompt"] = "consent"
    return {"url": f"{spec['auth_url']}?{urllib.parse.urlencode(params)}", "state": state}


def exchange_oauth_code(provider: str, code: str, redirect_uri: str) -> Dict[str, Any]:
    from dotenv import load_dotenv
    load_dotenv(override=True)
    spec = PROVIDER_SPECS.get(provider)
    if not spec:
        raise ValueError(f"Unsupported OAuth provider: {provider}")
    cid, csec = get_app_credentials(provider)
    payload = {
        "grant_type": "authorization_code",
        "client_id": cid,
        "client_secret": csec,
        "redirect_uri": redirect_uri,
        "code": code,
    }
    token_url = (
        "https://graph.facebook.com/v20.0/oauth/access_token"
        if provider == "instagram-standalone" and os.getenv("INSTAGRAM_CONFIG_ID", "").strip()
        else spec["token_url"]
    )
    if "graph.facebook.com" in token_url:
        r = requests.get(
            token_url,
            params={
                "client_id": cid,
                "client_secret": csec,
                "redirect_uri": redirect_uri,
                "code": code,
            },
            timeout=20,
        )
    else:
        r = requests.post(token_url, data=payload, timeout=20)
    if not r.ok:
        raise ValueError(f"Token exchange failed ({r.status_code}): {r.text}")
    tok = r.json()
    access_token = tok.get("access_token", "")
    refresh_token = tok.get("refresh_token", "")
    expires_in = int(tok.get("expires_in", 3600))

    profile: Dict[str, Any] = {"id": provider, "name": spec["name"], "username": provider, "picture": ""}
    if provider == "twitch" and access_token:
        u = requests.get("https://api.twitch.tv/helix/users", headers={"Authorization": f"Bearer {access_token}", "Client-Id": cid}, timeout=15).json()
        item = (u.get("data") or [{}])[0]
        profile = {"id": item.get("id", ""), "name": item.get("display_name", "Twitch"), "username": item.get("login", "twitch"), "picture": item.get("profile_image_url", "")}
    elif provider in ("instagram-standalone", "instagram", "facebook") and access_token:
        is_fb_tok = access_token.startswith("EAA") or "graph.facebook.com" in token_url
        api_base = "https://graph.facebook.com/v20.0" if is_fb_tok else "https://graph.instagram.com/v20.0"
        if is_fb_tok:
            u = requests.get(f"{api_base}/me", params={"fields": "id,name,client_business_id", "access_token": access_token}, timeout=15).json()
            ig_acc = None
            assigned = requests.get(
                f"{api_base}/me/assigned_instagram_accounts",
                params={"fields": "id,username,profile_picture_url", "access_token": access_token},
                timeout=15,
            ).json().get("data", [])
            if assigned:
                ig_acc = assigned[0]
            cbid = u.get("client_business_id", "")
            if not ig_acc and cbid:
                for edge in ("instagram_accounts", "instagram_business_accounts"):
                    r_ig = requests.get(f"{api_base}/{cbid}/{edge}", params={"fields": "id,username,profile_picture_url", "access_token": access_token}, timeout=15).json()
                    if r_ig.get("data"):
                        ig_acc = r_ig["data"][0]
                        break
            if not ig_acc:
                pages = requests.get(
                    f"{api_base}/me/accounts",
                    params={"fields": "id,name,instagram_business_account{id,username,profile_picture_url}", "access_token": access_token},
                    timeout=15,
                ).json().get("data", [])
                ig_acc = next((p.get("instagram_business_account") for p in pages if p.get("instagram_business_account")), None)
            if ig_acc:
                profile = {
                    "id": ig_acc.get("id", ""),
                    "name": ig_acc.get("username", spec["name"]),
                    "username": ig_acc.get("username", provider),
                    "picture": ig_acc.get("profile_picture_url", ""),
                    "client_business_id": cbid,
                    "api_base": api_base,
                }
            else:
                profile = {
                    "id": u.get("id", ""),
                    "name": u.get("name", spec["name"]),
                    "username": u.get("name", provider),
                    "picture": "",
                    "client_business_id": cbid,
                    "api_base": api_base,
                }
        else:
            fields = "user_id,username,name,profile_picture_url" if "graph.instagram.com" in api_base else "id,username,name,profile_picture_url"
            u = requests.get(f"{api_base}/me", params={"fields": fields, "access_token": access_token}, timeout=15).json()
            if u.get("error") and "graph.instagram.com" in api_base:
                u = requests.get(f"{api_base}/me", params={"fields": "user_id,username", "access_token": access_token}, timeout=15).json()
            ig_id = str(u.get("user_id") or u.get("id") or "")
            ig_username = str(u.get("username") or "").strip()
            ig_name = str(u.get("name") or ig_username or spec["name"]).strip()
            profile = {
                "id": ig_id,
                "name": ig_name,
                "username": ig_username or ig_name or provider,
                "picture": u.get("profile_picture_url", ""),
                "api_base": api_base,
            }

    conns = _read_json(CONNECTIONS_FILE, {})
    conns[provider] = {
        **profile,
        "provider": provider,
        "access_token": access_token,
        "refresh_token": refresh_token,
        "expires_at": (datetime.now(timezone.utc) + timedelta(seconds=expires_in)).isoformat(),
        "connected_at": datetime.now(timezone.utc).isoformat(),
    }
    _write_json(CONNECTIONS_FILE, conns)
    return {k: v for k, v in conns[provider].items() if k not in ("access_token", "refresh_token")}


def connect_with_access_token(provider: str, access_token: str) -> Dict[str, Any]:
    """Connects a provider directly using a generated Access Token (no OAuth redirect/tunnel needed)."""
    spec = PROVIDER_SPECS.get(provider)
    if not spec:
        raise ValueError(f"Unsupported provider: {provider}")
    tok = access_token.strip()
    if not tok:
        raise ValueError("Access token cannot be empty")

    profile: Dict[str, Any] = {"id": provider, "name": spec["name"], "username": provider, "picture": ""}
    if provider in ("instagram-standalone", "instagram", "facebook"):
        is_fb_tok = tok.startswith("EAA") or provider != "instagram-standalone"
        api_base = "https://graph.facebook.com/v20.0" if is_fb_tok else "https://graph.instagram.com/v20.0"
        if is_fb_tok:
            res = requests.get(f"{api_base}/me", params={"fields": "id,name,client_business_id", "access_token": tok}, timeout=15)
            u = res.json()
            if "error" in u:
                raise ValueError(u["error"].get("message", "Invalid Meta access token"))
            ig_acc = None
            assigned = requests.get(
                f"{api_base}/me/assigned_instagram_accounts",
                params={"fields": "id,username,profile_picture_url", "access_token": tok},
                timeout=15,
            ).json().get("data", [])
            if assigned:
                ig_acc = assigned[0]
            cbid = u.get("client_business_id", "")
            if not ig_acc and cbid:
                for edge in ("instagram_accounts", "instagram_business_accounts"):
                    r_ig = requests.get(f"{api_base}/{cbid}/{edge}", params={"fields": "id,username,profile_picture_url", "access_token": tok}, timeout=15).json()
                    if r_ig.get("data"):
                        ig_acc = r_ig["data"][0]
                        break
            if not ig_acc:
                pages = requests.get(
                    f"{api_base}/me/accounts",
                    params={"fields": "id,name,instagram_business_account{id,username,profile_picture_url}", "access_token": tok},
                    timeout=15,
                ).json().get("data", [])
                ig_acc = next((p.get("instagram_business_account") for p in pages if p.get("instagram_business_account")), None)
            profile = (
                {"id": ig_acc.get("id", ""), "name": ig_acc.get("username", spec["name"]), "username": ig_acc.get("username", provider), "picture": ig_acc.get("profile_picture_url", ""), "client_business_id": cbid, "api_base": api_base}
                if ig_acc
                else {"id": u.get("id", ""), "name": u.get("name", spec["name"]), "username": u.get("name", provider), "picture": "", "client_business_id": cbid, "api_base": api_base}
            )
        else:
            res = requests.get(f"{api_base}/me", params={"fields": "id,username,name,profile_picture_url", "access_token": tok}, timeout=15)
            u = res.json()
            if "error" in u:
                raise ValueError(u["error"].get("message", "Invalid Instagram access token"))
            profile = {"id": u.get("id", ""), "name": u.get("name") or u.get("username", spec["name"]), "username": u.get("username") or u.get("name", provider), "picture": u.get("profile_picture_url", ""), "api_base": api_base}
    elif provider == "twitch":
        cid, _ = get_app_credentials("twitch")
        res = requests.get("https://api.twitch.tv/helix/users", headers={"Authorization": f"Bearer {tok}", "Client-Id": cid}, timeout=15)
        u = res.json()
        if not res.ok or not u.get("data"):
            raise ValueError(u.get("message", "Invalid Twitch access token"))
        item = u["data"][0]
        profile = {"id": item.get("id", ""), "name": item.get("display_name", "Twitch"), "username": item.get("login", "twitch"), "picture": item.get("profile_image_url", "")}

    conns = _read_json(CONNECTIONS_FILE, {})
    conns[provider] = {
        **profile,
        "provider": provider,
        "access_token": tok,
        "refresh_token": "",
        "expires_at": None,
        "connected_at": datetime.now(timezone.utc).isoformat(),
    }
    _write_json(CONNECTIONS_FILE, conns)
    return {k: v for k, v in conns[provider].items() if k not in ("access_token", "refresh_token")}
