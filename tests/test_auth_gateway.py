"""
Tests for ArtemisStudio Authentication Gateway, JWT Sessions, and YouTube API Access.
"""

import time
from fastapi.testclient import TestClient

from src.web_studio.server import app
from src.web_studio.auth_gateway import (
    COOKIE_NAME,
    create_jwt_session,
    verify_jwt_session,
    hash_cookie_value,
    verify_cookie_hash,
    save_oauth_tokens,
    get_oauth_tokens,
)


client = TestClient(app)


def test_jwt_session_mint_and_verify():
    """Verifies that create_jwt_session generates a valid HS256 JWT verifiable by verify_jwt_session."""
    profile = {
        "id": "creator_test_42",
        "name": "Jane Creator",
        "email": "jane@artemis.studio",
        "role": "creator",
        "tier": "artemis_lifetime_local",
        "youtube_connected": True,
        "youtube_channel": {"title": "Jane's Viral Clips", "subscribers": "50K"},
    }

    token = create_jwt_session(profile, duration_days=7)
    assert token and isinstance(token, str)
    assert len(token.split(".")) == 3

    verified = verify_jwt_session(token)
    assert verified is not None
    assert verified["sub"] == "creator_test_42"
    assert verified["name"] == "Jane Creator"
    assert verified["email"] == "jane@artemis.studio"
    assert verified["youtube_connected"] is True
    assert verified["youtube_channel"]["title"] == "Jane's Viral Clips"


def test_jwt_tampering_rejection():
    """Verifies that altering any character in JWT payload or header causes verification failure."""
    profile = {"id": "user_real", "name": "Real User"}
    token = create_jwt_session(profile, duration_days=1)
    parts = token.split(".")

    # Tamper payload
    tampered_token = f"{parts[0]}.eyJzdWIiOiAiaGFja2VkIn0.{parts[2]}"
    assert verify_jwt_session(tampered_token) is None

    # Tamper signature
    tampered_sig = f"{parts[0]}.{parts[1]}.invalid_signature"
    assert verify_jwt_session(tampered_sig) is None


def test_cookie_hash_integrity():
    """Verifies cookie anti-tampering hash and signature checking."""
    raw = "sample_session_data_12345"
    signed = hash_cookie_value(raw)
    assert "." in signed

    verified = verify_cookie_hash(signed)
    assert verified == raw

    # Altering raw or signature fails
    assert verify_cookie_hash(f"{raw}_tampered.{signed.split('.')[1]}") is None


def test_oauth_vault_save_and_retrieve():
    """Verifies secure OAuth tokens storage and retrieval."""
    uid = "creator_vault_test"
    tokens = {
        "access_token": "ya29.test_token_abc",
        "refresh_token": "1//test_refresh_xyz",
        "expires_in": 3600,
    }
    save_oauth_tokens(uid, "google", tokens)

    retrieved = get_oauth_tokens(uid, "google")
    assert retrieved is not None
    assert retrieved["access_token"] == "ya29.test_token_abc"
    assert retrieved["refresh_token"] == "1//test_refresh_xyz"


def test_auth_api_lifecycle():
    """Tests end-to-end authentication lifecycle via FastAPI endpoints."""
    # 1. Unauthenticated session check
    res_initial = client.get("/api/auth/session")
    assert res_initial.status_code == 200
    data_initial = res_initial.json()
    assert data_initial["authenticated"] is False

    # 2. Sign in with credentials
    res_signin = client.post(
        "/api/auth/sign-in",
        json={"email": "tester@artemis.studio", "name": "Studio Tester"},
    )
    assert res_signin.status_code == 200
    assert COOKIE_NAME in res_signin.cookies
    token = res_signin.json()["token"]

    # 3. Session check with cookie
    res_auth = client.get("/api/auth/session", cookies={COOKIE_NAME: token})
    assert res_auth.status_code == 200
    data_auth = res_auth.json()
    assert data_auth["authenticated"] is True
    assert data_auth["user"]["email"] == "tester@artemis.studio"
    assert data_auth["user"]["name"] == "Studio Tester"

    # 4. 1-Click Google Sign In with YouTube Gateway
    res_google = client.post(
        "/api/auth/google/one-click",
        json={"email": "google.creator@gmail.com", "name": "Google Creator"},
    )
    assert res_google.status_code == 200
    google_token = res_google.cookies[COOKIE_NAME]
    g_data = res_google.json()
    assert isinstance(g_data["user"]["youtube_connected"], bool)
    if g_data["user"]["youtube_connected"]:
        assert g_data["user"]["youtube_channel"].get("title")

    # 5. YouTube Channel status
    res_yt = client.get("/api/auth/youtube/channel", cookies={COOKIE_NAME: google_token})
    assert res_yt.status_code == 200
    yt_data = res_yt.json()
    assert yt_data["connected"] == g_data["user"]["youtube_connected"]
    assert yt_data["capabilities"]["direct_shorts_upload"] is True

    # 6. Sign out
    res_signout = client.post("/api/auth/sign-out")
    assert res_signout.status_code == 200
    assert res_signout.json()["status"] == "signed_out"
