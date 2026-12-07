"""
ArtemisStudio Cryptographic Authentication & JWT Gateway.
Provides HMAC-SHA256 signed JWT session tokens, cookie integrity hashing,
and persistent OAuth credentials vault for YouTube & Google API access.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import Request
from src.config import WORKSPACE_DIR


SECRET_FILE = WORKSPACE_DIR / "auth_secret.key"
VAULT_FILE = WORKSPACE_DIR / "oauth_vault.json"
USERS_FILE = WORKSPACE_DIR / "users.json"
COOKIE_NAME = "artemis_session"


def _b64url_encode(data: bytes) -> str:
    """Encodes bytes into URL-safe base64 string without trailing padding."""
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("utf-8")


def _b64url_decode(data_str: str) -> bytes:
    """Decodes URL-safe base64 string with restored padding."""
    pad = len(data_str) % 4
    if pad:
        data_str += "=" * (4 - pad)
    return base64.urlsafe_b64decode(data_str.encode("utf-8"))


def get_auth_secret() -> bytes:
    """
    Retrieves or initializes 256-bit cryptographic signing secret for JWT and session cookies.
    
    Returns:
        bytes: Raw secret key bytes.
    """
    env_secret = os.environ.get("AUTH_SECRET") or os.environ.get("JWT_SECRET")
    if env_secret:
        return env_secret.encode("utf-8")

    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    if SECRET_FILE.exists():
        try:
            stored = SECRET_FILE.read_text(encoding="utf-8").strip()
            if len(stored) >= 32:
                return stored.encode("utf-8")
        except Exception:
            pass

    # Generate cryptographically secure random 256-bit secret
    new_secret = secrets.token_hex(32)
    try:
        SECRET_FILE.write_text(new_secret, encoding="utf-8")
    except Exception:
        pass
    return new_secret.encode("utf-8")


def hash_cookie_value(raw_val: str) -> str:
    """Computes HMAC-SHA256 message digest for cookie anti-tampering."""
    secret = get_auth_secret()
    digest = hmac.new(secret, raw_val.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{raw_val}.{digest}"


def verify_cookie_hash(signed_val: str) -> Optional[str]:
    """Verifies HMAC-SHA256 signature on signed cookie and returns original value if valid."""
    if "." not in signed_val:
        return None
    raw_val, signature = signed_val.rsplit(".", 1)
    secret = get_auth_secret()
    expected_digest = hmac.new(secret, raw_val.encode("utf-8"), hashlib.sha256).hexdigest()
    if hmac.compare_digest(signature, expected_digest):
        return raw_val
    return None


def create_jwt_session(user_profile: Dict[str, Any], duration_days: int = 30) -> str:
    """
    Mints an RFC 7519 compliant JSON Web Token (HS256) with complete creator profile.
    
    Args:
        user_profile: User profile dictionary containing id, name, email, avatar, etc.
        duration_days: Token validity duration in days.
        
    Returns:
        str: Cryptographically signed JWT string.
    """
    secret = get_auth_secret()
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    
    payload = {
        "sub": str(user_profile.get("id", "creator_default")),
        "name": user_profile.get("name", "Studio Creator"),
        "email": user_profile.get("email", "creator@studio.artemis"),
        "picture": user_profile.get("picture", user_profile.get("image", "")),
        "role": user_profile.get("role", "creator"),
        "tier": user_profile.get("tier", "artemis_lifetime_local"),
        "youtube_connected": bool(user_profile.get("youtube_connected", False)),
        "youtube_channel": user_profile.get("youtube_channel", {}),
        "iat": now,
        "exp": now + (duration_days * 86400),
    }

    h_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    p_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{h_b64}.{p_b64}".encode("utf-8")
    signature = _b64url_encode(hmac.new(secret, signing_input, hashlib.sha256).digest())
    
    return f"{h_b64}.{p_b64}.{signature}"


def verify_jwt_session(token: str) -> Optional[Dict[str, Any]]:
    """
    Verifies HS256 signature and expiration on a JSON Web Token.
    
    Args:
        token: JWT string.
        
    Returns:
        Optional[dict]: Decoded claims dictionary if valid and unexpired; None otherwise.
    """
    if not token or not isinstance(token, str):
        return None
    parts = token.strip().split(".")
    if len(parts) != 3:
        return None

    h_b64, p_b64, sig_b64 = parts
    secret = get_auth_secret()
    signing_input = f"{h_b64}.{p_b64}".encode("utf-8")
    expected_sig = _b64url_encode(hmac.new(secret, signing_input, hashlib.sha256).digest())

    if not hmac.compare_digest(sig_b64, expected_sig):
        return None

    try:
        payload_bytes = _b64url_decode(p_b64)
        payload = json.loads(payload_bytes.decode("utf-8"))
        exp = payload.get("exp", 0)
        if exp < time.time():
            return None  # Token expired
        return payload
    except Exception:
        return None


def extract_session_from_request(req: Request) -> Optional[Dict[str, Any]]:
    """
    Extracts and validates active user session from cookies or Bearer Authorization header.
    
    Args:
        req: FastAPI request object.
        
    Returns:
        Optional[dict]: Valid session payload or None.
    """
    # 1. Try Cookie
    token = req.cookies.get(COOKIE_NAME)
    if token:
        # Check if cookie has HMAC outer signature or raw JWT
        verified = verify_jwt_session(token)
        if verified:
            return verified
        inner = verify_cookie_hash(token)
        if inner:
            verified = verify_jwt_session(inner)
            if verified:
                return verified

    # 2. Try Authorization: Bearer <token>
    auth_header = req.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        verified = verify_jwt_session(token)
        if verified:
            return verified

    return None


def save_oauth_tokens(user_id: str, provider: str, tokens: Dict[str, Any]) -> None:
    """
    Persists OAuth2 access and refresh tokens securely in workspace storage.
    
    Args:
        user_id: Unique user identifier.
        provider: Provider slug ('google', 'youtube').
        tokens: Dict containing access_token, refresh_token, expires_in, scope.
    """
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    vault: Dict[str, Any] = {}
    if VAULT_FILE.exists():
        try:
            vault = json.loads(VAULT_FILE.read_text(encoding="utf-8"))
        except Exception:
            vault = {}

    if user_id not in vault:
        vault[user_id] = {}
    vault[user_id][provider] = {
        **tokens,
        "saved_at": time.time(),
    }
    VAULT_FILE.write_text(json.dumps(vault, indent=2), encoding="utf-8")


def get_oauth_tokens(user_id: str, provider: str) -> Optional[Dict[str, Any]]:
    """
    Retrieves stored OAuth2 credentials for a specific user and provider.
    
    Args:
        user_id: Unique user identifier.
        provider: Provider slug ('google', 'youtube').
        
    Returns:
        Optional[dict]: Stored tokens or None.
    """
    if not VAULT_FILE.exists():
        return None
    try:
        vault = json.loads(VAULT_FILE.read_text(encoding="utf-8"))
        return vault.get(user_id, {}).get(provider)
    except Exception:
        return None
