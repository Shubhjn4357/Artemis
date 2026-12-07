"""
FastAPI Router for ArtemisStudio Multi-Platform OAuth2 (Twitch, Instagram, Facebook, YouTube, etc.),
Credentials Configuration, Cross-Platform Publishing, and Live Analytics.
"""

from __future__ import annotations

from typing import List
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel

from src.social_hub.oauth_registry import (
    OAUTH_STATES,
    build_oauth_url,
    connect_with_access_token,
    exchange_oauth_code,
    list_connections,
    list_social_providers,
    remove_connection,
    save_app_credentials,
)
from src.social_hub.publisher import fetch_cross_platform_analytics, publish_to_platform

social_hub_router = APIRouter(prefix="/api/social-hub", tags=["social-hub"])


class CredentialsPayload(BaseModel):
    provider: str
    client_id: str
    client_secret: str


class AuthorizePayload(BaseModel):
    redirect_uri: str = ""


class MultiPublishPayload(BaseModel):
    providers: List[str]
    title: str = ""
    message: str
    video_url: str = ""


@social_hub_router.get("/providers")
async def api_social_hub_providers():
    return {"providers": list_social_providers()}


@social_hub_router.get("/connections")
async def api_social_hub_connections():
    conns = list_connections()
    safe = {k: {fk: fv for fk, fv in v.items() if fk not in ("access_token", "refresh_token")} for k, v in conns.items()}
    return {"connections": safe}


class DirectTokenPayload(BaseModel):
    provider: str
    access_token: str


@social_hub_router.post("/connections/token")
async def api_connect_direct_token(req: DirectTokenPayload):
    try:
        return {"status": "connected", "account": connect_with_access_token(req.provider, req.access_token)}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@social_hub_router.post("/credentials")
async def api_save_social_hub_credentials(req: CredentialsPayload):
    return save_app_credentials(req.provider, req.client_id, req.client_secret)


@social_hub_router.post("/oauth/{provider}/authorize")
async def api_social_hub_authorize(provider: str, req: AuthorizePayload, request: Request):
    redir = req.redirect_uri or f"{str(request.base_url).rstrip('/')}/api/social-hub/oauth/{provider}/callback"
    try:
        return build_oauth_url(provider, redir)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@social_hub_router.get("/oauth/{provider}/callback")
async def api_social_hub_callback(provider: str, code: str, state: str = "", request: Request = None):
    st = OAUTH_STATES.pop(state, {})
    redir = st.get("redirect_uri") or f"{str(request.base_url).rstrip('/')}/api/social-hub/oauth/{provider}/callback"
    try:
        exchange_oauth_code(provider, code, redir)
        return RedirectResponse(url="/social?connected=" + provider)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"OAuth callback failed for {provider}: {exc}")


@social_hub_router.delete("/connections/{provider}")
async def api_social_hub_disconnect(provider: str):
    remove_connection(provider)
    return {"status": "disconnected", "provider": provider}


@social_hub_router.post("/publish")
async def api_social_hub_publish(req: MultiPublishPayload):
    results = [publish_to_platform(p, req.message, req.video_url, req.title) for p in req.providers]
    return {"results": results}


@social_hub_router.get("/analytics")
async def api_social_hub_analytics():
    return fetch_cross_platform_analytics()
