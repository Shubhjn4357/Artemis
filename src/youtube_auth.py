"""
YouTube Data API v3 OAuth2 Authentication & Channel Info.
Manages Google credentials, token caching in token.json, interactive login, and channel verification.
"""

from __future__ import annotations

import http.server
import json
import os
from pathlib import Path
import socket
import urllib.parse
import webbrowser
from typing import Any, Dict, Tuple

import requests
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build

socket.setdefaulttimeout(120.0)

SCOPES = [
    "https://www.googleapis.com/auth/youtube.readonly",
    "https://www.googleapis.com/auth/youtube.upload",
]

BASE_DIR = Path(__file__).resolve().parent.parent
CLIENT_SECRETS_FILE = BASE_DIR / "client_secrets.json"
TOKEN_FILE = BASE_DIR / "token.json"


def load_client_credentials() -> Tuple[str, str]:
    """
    Loads Google client_id and client_secret from client_secrets.json or environment variables.
    """
    client_id = os.environ.get("GOOGLE_CLIENT_ID")
    client_secret = os.environ.get("GOOGLE_CLIENT_SECRET")

    if not client_id or not client_secret:
        if CLIENT_SECRETS_FILE.exists():
            with open(CLIENT_SECRETS_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                sec = data.get("installed") or data.get("web") or {}
                client_id = sec.get("client_id")
                client_secret = sec.get("client_secret")

    if not client_id or not client_secret:
        raise ValueError("Google Client ID and Client Secret not found in .env or client_secrets.json")

    return client_id, client_secret


def authenticate_interactive(port: int = 8080) -> Credentials:
    """
    Local interactive browser OAuth2 flow to capture consent code and cache permanent token.json.
    """
    client_id, client_secret = load_client_credentials()
    redirect_uri = f"http://localhost:{port}/"

    auth_params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": " ".join(SCOPES),
        "access_type": "offline",
        "prompt": "consent",
    }
    auth_url = f"https://accounts.google.com/o/oauth2/auth?{urllib.parse.urlencode(auth_params)}"
    auth_code_holder: Dict[str, str] = {}

    class OAuthCallbackHandler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            parsed = urllib.parse.urlparse(self.path)
            query = urllib.parse.parse_qs(parsed.query)

            if "code" in query:
                auth_code_holder["code"] = query["code"][0]
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(b"<html><body style='font-family:sans-serif;text-align:center;padding:50px;'><h1>Authentication Successful!</h1><p>You can close this tab.</p></body></html>")
            elif "error" in query:
                auth_code_holder["error"] = query.get("error", ["Unknown error"])[0]
                self.send_response(400)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(f"Authentication failed: {auth_code_holder['error']}".encode("utf-8"))
            else:
                self.send_response(404)
                self.end_headers()

        def log_message(self, format, *args):
            return

    server = http.server.HTTPServer(("127.0.0.1", port), OAuthCallbackHandler)
    server.timeout = 300

    print(f"\n[*] Please open this link in your browser to authorize your YouTube channel:\n\n{auth_url}\n")
    try:
        webbrowser.open(auth_url)
    except Exception:
        pass

    print("[*] Waiting for authorization in browser...")
    while "code" not in auth_code_holder and "error" not in auth_code_holder:
        server.handle_request()

    server.server_close()

    if "error" in auth_code_holder:
        raise RuntimeError(f"Google OAuth authorization rejected: {auth_code_holder['error']}")

    code = auth_code_holder.get("code")
    if not code:
        raise RuntimeError("No authorization code received from Google.")

    token_url = "https://oauth2.googleapis.com/token"
    token_payload = {
        "code": code,
        "client_id": client_id,
        "client_secret": client_secret,
        "redirect_uri": redirect_uri,
        "grant_type": "authorization_code",
    }
    resp = requests.post(token_url, data=token_payload)
    if resp.status_code != 200:
        raise RuntimeError(f"Failed to exchange token: {resp.status_code} {resp.text}")

    token_data = resp.json()
    token_info = {
        "token": token_data.get("access_token"),
        "refresh_token": token_data.get("refresh_token"),
        "token_uri": token_url,
        "client_id": client_id,
        "client_secret": client_secret,
        "scopes": SCOPES,
    }

    with open(TOKEN_FILE, "w", encoding="utf-8") as f:
        json.dump(token_info, f, indent=2)

    print(f"[+] Token cached successfully at {TOKEN_FILE}")
    return Credentials.from_authorized_user_file(str(TOKEN_FILE), SCOPES)


def get_authenticated_service():
    """
    Retrieves or refreshes cached OAuth2 credentials for YouTube Data API v3.
    """
    creds = None
    if TOKEN_FILE.exists():
        try:
            creds = Credentials.from_authorized_user_file(str(TOKEN_FILE), SCOPES)
        except Exception as e:
            print(f"[!] Warning: Failed to load existing token.json: {e}")
            creds = None

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            print("[*] Refreshing expired YouTube OAuth token...")
            try:
                from google.auth.transport.requests import Request
                creds.refresh(Request())
                with open(TOKEN_FILE, "w", encoding="utf-8") as f:
                    f.write(creds.to_json())
            except Exception as refresh_err:
                print(f"[!] Refresh failed: {refresh_err}. Re-authenticating...")
                creds = None

        if not creds:
            creds = authenticate_interactive(port=8080)

    return build("youtube", "v3", credentials=creds)


def get_channel_info() -> Dict[str, Any]:
    """
    Fetches the authenticated channel details, title, custom URL / handle, and statistics.
    """
    youtube = get_authenticated_service()
    request = youtube.channels().list(
        part="snippet,statistics,contentDetails",
        mine=True,
    )
    response = request.execute()

    items = response.get("items", [])
    if not items:
        return {"error": "No YouTube channel found for the authenticated user."}

    channel = items[0]
    snippet = channel.get("snippet", {})
    stats = channel.get("statistics", {})

    return {
        "id": channel.get("id"),
        "title": snippet.get("title"),
        "custom_url": snippet.get("customUrl"),
        "description": snippet.get("description"),
        "subscribers": stats.get("subscriberCount"),
        "views": stats.get("viewCount"),
        "videos": stats.get("videoCount"),
    }
