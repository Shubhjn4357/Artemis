"""
Google Drive Cloud Queue & Staging Manager for @lifetale.official.
Uploads processed vertical Shorts and metadata.json into organized Google Drive folders,
updates an Excel-compatible manifest (CSV), and manages auto-deletion upon publishing.
"""

from __future__ import annotations

import csv
import http.server
import json
import os
import re
import socket
import sys
import time
import urllib.parse
import webbrowser
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

import requests
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import WORKSPACE_DIR, OUTPUT_DIR

CLIENT_SECRETS_FILE = PROJECT_ROOT / "client_secrets.json"
DRIVE_TOKEN_FILE = PROJECT_ROOT / "token_drive.json"
MANIFEST_CSV = WORKSPACE_DIR / "youtube_queue_manifest.csv"
MANIFEST_JSON = WORKSPACE_DIR / "youtube_queue_manifest.json"

DRIVE_SCOPES = [
    "https://www.googleapis.com/auth/drive.file",
]

ROOT_FOLDER_NAME = "YouTube_Upload_Queue"


def _load_client_credentials() -> tuple[str, str]:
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
        raise ValueError("Google Client ID and Secret not found in .env or client_secrets.json")

    return client_id, client_secret


def authenticate_interactive_drive(port: int = 8080) -> Credentials:
    """
    Local OAuth2 authentication for Google Drive API.
    Uses port 8080 (authorized in Google Cloud Console).
    """
    client_id, client_secret = _load_client_credentials()
    redirect_uri = f"http://localhost:{port}/"

    auth_params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": " ".join(DRIVE_SCOPES),
        "access_type": "offline",
        "prompt": "consent",
    }
    auth_url = f"https://accounts.google.com/o/oauth2/auth?{urllib.parse.urlencode(auth_params)}"

    auth_code_holder: dict[str, str] = {}

    class OAuthCallbackHandler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            parsed = urllib.parse.urlparse(self.path)
            query = urllib.parse.parse_qs(parsed.query)

            if "code" in query:
                auth_code_holder["code"] = query["code"][0]
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(b"""
                <html>
                <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #0f172a; color: #f8fafc;">
                    <h1 style="color: #10b981;">&#10004; Google Drive Connected!</h1>
                    <p>YouTube Upload Queue is now linked to your Google Drive. You can close this tab.</p>
                </body>
                </html>
                """)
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

    print(f"\n[*] Please open this link to authorize Google Drive access:\n\n{auth_url}\n")
    try:
        webbrowser.open(auth_url)
    except Exception:
        pass

    print("[*] Waiting for Google Drive authorization...")
    while "code" not in auth_code_holder and "error" not in auth_code_holder:
        server.handle_request()

    server.server_close()

    if "error" in auth_code_holder:
        raise RuntimeError(f"Google Drive authorization rejected: {auth_code_holder['error']}")

    code = auth_code_holder.get("code")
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
        raise RuntimeError(f"Failed to exchange Google Drive token: {resp.status_code} {resp.text}")

    token_data = resp.json()
    token_info = {
        "token": token_data.get("access_token"),
        "refresh_token": token_data.get("refresh_token"),
        "token_uri": token_url,
        "client_id": client_id,
        "client_secret": client_secret,
        "scopes": DRIVE_SCOPES,
    }
    with open(DRIVE_TOKEN_FILE, "w", encoding="utf-8") as f:
        json.dump(token_info, f, indent=2)

    print(f"[+] Google Drive token cached successfully at {DRIVE_TOKEN_FILE}")
    return Credentials.from_authorized_user_file(str(DRIVE_TOKEN_FILE), DRIVE_SCOPES)


def get_drive_service():
    """Retrieves or builds authenticated Google Drive API v3 client."""
    creds = None
    if DRIVE_TOKEN_FILE.exists():
        try:
            creds = Credentials.from_authorized_user_file(str(DRIVE_TOKEN_FILE), DRIVE_SCOPES)
        except Exception as e:
            print(f"[!] Warning reading drive token: {e}")
            creds = None

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            try:
                from google.auth.transport.requests import Request
                creds.refresh(Request())
                with open(DRIVE_TOKEN_FILE, "w", encoding="utf-8") as f:
                    f.write(creds.to_json())
            except Exception:
                creds = None

        if not creds:
            creds = authenticate_interactive_drive(port=8080)

    return build("drive", "v3", credentials=creds)


def get_or_create_root_folder(service, folder_name: str = ROOT_FOLDER_NAME) -> str:
    """Finds or creates the root 'YouTube_Upload_Queue' folder in Google Drive."""
    query = f"name = '{folder_name}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
    res = service.files().list(q=query, spaces="drive", fields="files(id, name)").execute(num_retries=5)
    files = res.get("files", [])
    if files:
        return files[0]["id"]

    # Create root folder
    meta = {
        "name": folder_name,
        "mimeType": "application/vnd.google-apps.folder",
    }
    folder = service.files().create(body=meta, fields="id").execute(num_retries=5)
    print(f"[+] Created Google Drive root folder '{folder_name}' (ID: {folder['id']})")
    return folder["id"]


def create_subfolder(service, parent_id: str, subfolder_name: str) -> tuple[str, str]:
    """Creates a subfolder inside the root queue folder for a specific Short."""
    meta = {
        "name": subfolder_name,
        "mimeType": "application/vnd.google-apps.folder",
        "parents": [parent_id],
    }
    folder = service.files().create(body=meta, fields="id, webViewLink").execute(num_retries=5)
    return folder["id"], folder.get("webViewLink", "")


def upload_file_to_drive(
    service,
    local_path: Path,
    parent_id: str,
    mime_type: str = "video/mp4",
) -> Dict[str, Any]:
    """Uploads a file to a specific Google Drive folder."""
    file_metadata = {
        "name": local_path.name,
        "parents": [parent_id],
    }
    media = MediaFileUpload(
        str(local_path),
        mimetype=mime_type,
        resumable=True,
        chunksize=1024 * 1024 * 2,
    )
    request = service.files().create(
        body=file_metadata,
        media_body=media,
        fields="id, name, webViewLink, webContentLink, size",
    )
    response = None
    retries = 0
    max_chunk_retries = 10
    while response is None:
        try:
            status, response = request.next_chunk(num_retries=3)
            retries = 0
            if status:
                print(f"[*] Uploading '{local_path.name}' to Drive: {int(status.progress() * 100)}%")
        except Exception as chunk_err:
            retries += 1
            if retries > max_chunk_retries:
                raise chunk_err
            wait_time = min(2 ** retries, 30)
            print(f"[!] Chunk upload transient error: {chunk_err}. Retrying in {wait_time}s (attempt {retries}/{max_chunk_retries})...")
            time.sleep(wait_time)

    return response


def sanitize_filename(name: str) -> str:
    return re.sub(r'[\\/*?:"<>|]', "_", name).strip()[:60]


def record_to_manifest_csv(entry: Dict[str, Any]):
    """Appends upload item to an Excel-friendly CSV manifest."""
    file_exists = MANIFEST_CSV.exists()
    fieldnames = [
        "timestamp",
        "title",
        "streamer",
        "status",
        "drive_folder_url",
        "drive_video_url",
        "drive_folder_id",
        "drive_video_id",
        "local_file",
    ]
    with open(MANIFEST_CSV, "a", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        if not file_exists:
            writer.writeheader()
        writer.writerow({
            "timestamp": entry.get("timestamp", datetime.now().isoformat()),
            "title": entry.get("title", ""),
            "streamer": entry.get("streamer", ""),
            "status": entry.get("status", "ready_for_youtube"),
            "drive_folder_url": entry.get("drive_folder_url", ""),
            "drive_video_url": entry.get("drive_video_url", ""),
            "drive_folder_id": entry.get("drive_folder_id", ""),
            "drive_video_id": entry.get("drive_video_id", ""),
            "local_file": entry.get("local_file", ""),
        })


def stage_short_to_google_drive(
    video_path: Path,
    title: str,
    description: str,
    tags: List[str],
    streamer_name: str,
    delete_local: bool = False,
) -> Dict[str, Any]:
    """
    Main method for Method 2:
    1. Uploads to Google Drive under 'YouTube_Upload_Queue/<folder_name>/'
    2. Uploads 'video.mp4' + 'metadata.json'
    3. Records entry in 'workspace/youtube_queue_manifest.csv' (ready for Google Tasks / Sheets / Zapier)
    4. Optionally deletes local video file to free disk space.
    """
    video_path = Path(video_path).resolve()
    if not video_path.exists():
        raise FileNotFoundError(f"Video file not found at: {video_path}")

    service = get_drive_service()
    root_id = get_or_create_root_folder(service, ROOT_FOLDER_NAME)

    ts_slug = datetime.now().strftime("%Y%m%d_%H%M%S")
    clean_title = sanitize_filename(title)
    folder_name = f"{ts_slug}_{clean_title}"

    print(f"[*] Creating Google Drive package folder: '{folder_name}'...")
    folder_id, folder_web_url = create_subfolder(service, root_id, folder_name)

    # 1. Upload video.mp4
    print(f"[*] Uploading video file to Drive folder...")
    video_receipt = upload_file_to_drive(service, video_path, folder_id, mime_type="video/mp4")

    # 2. Create and upload metadata.json
    metadata = {
        "title": title,
        "description": description,
        "tags": tags,
        "streamer": streamer_name,
        "category_id": "20",  # Gaming
        "privacy_status": "public",
        "created_at": datetime.now().isoformat(),
        "status": "ready_to_upload",
        "drive_folder_id": folder_id,
        "drive_video_id": video_receipt.get("id"),
        "drive_video_url": video_receipt.get("webViewLink"),
    }
    temp_meta_path = video_path.parent / f"{video_path.stem}_metadata.json"
    with open(temp_meta_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print(f"[*] Uploading metadata.json to Drive...")
    meta_receipt = upload_file_to_drive(service, temp_meta_path, folder_id, mime_type="application/json")
    temp_meta_path.unlink(missing_ok=True)

    record = {
        "timestamp": datetime.now().isoformat(),
        "title": title,
        "streamer": streamer_name,
        "status": "staged_in_drive",
        "drive_folder_url": folder_web_url,
        "drive_video_url": video_receipt.get("webViewLink"),
        "drive_folder_id": folder_id,
        "drive_video_id": video_receipt.get("id"),
        "local_file": str(video_path),
    }

    # Record in CSV manifest
    record_to_manifest_csv(record)

    if delete_local:
        try:
            video_path.unlink(missing_ok=True)
            print(f"[+] Cleaned up local file '{video_path.name}' to save disk space.")
        except Exception as del_err:
            print(f"[!] Warning: Could not delete local file: {del_err}")

    print(f"\n[✔ Staged to Google Drive Successfully!]")
    print(f"📁 Folder: {folder_web_url}")
    print(f"🎬 Video URL: {video_receipt.get('webViewLink')}")
    print(f"📊 Manifest logged: {MANIFEST_CSV}")

    return record


def delete_drive_package(folder_id: str):
    """Deletes the folder and its contents from Google Drive after publishing."""
    service = get_drive_service()
    service.files().delete(fileId=folder_id).execute()
    print(f"[+] Deleted Google Drive folder ID: {folder_id}")


def sync_staged_videos_to_drive(delete_local: bool = False) -> List[Dict[str, Any]]:
    """
    Scans output/ready_to_upload/ and stages all ready Shorts into Google Drive.
    """
    ready_dir = OUTPUT_DIR / "ready_to_upload"
    if not ready_dir.exists():
        print(f"[*] Directory '{ready_dir}' does not exist.")
        return []

    videos = list(ready_dir.glob("*.mp4"))
    if not videos:
        print(f"[*] No pending MP4 videos found in '{ready_dir}'.")
        return []

    print(f"[*] Found {len(videos)} staged videos. Syncing to Google Drive...")
    records = []
    for vid in videos:
        try:
            # Parse title & streamer from filename
            stem = vid.stem
            streamer = "Gaming Streamer"
            if "short_" in stem:
                parts = stem.replace("short_", "").split("_")
                if parts:
                    streamer = parts[0]

            title = f"{streamer.upper()} INSANE MOMENT! 🔥 #Shorts"
            description = (
                f"Insane live gaming moment from {streamer}!\n\n"
                f"Subscribe to @lifetale.official for more viral gaming clips and moments!\n\n"
                f"#Shorts #Gaming #GTA #Viral"
            )
            tags = ["Shorts", "Gaming", "GTA", streamer, "Viral", "Clips"]

            rec = stage_short_to_google_drive(
                video_path=vid,
                title=title,
                description=description,
                tags=tags,
                streamer_name=streamer,
                delete_local=delete_local,
            )
            records.append(rec)
        except Exception as e:
            print(f"[!] Error staging '{vid.name}' to Drive: {e}")

    return records


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Google Drive Queue Manager for @lifetale.official")
    parser.add_argument("--auth", action="store_true", help="Authorize Google Drive service")
    parser.add_argument("--sync-staged", action="store_true", help="Sync all videos in ready_to_upload to Google Drive")
    parser.add_argument("--delete-local", action="store_true", help="Delete local files after successful upload")
    args = parser.parse_args()

    if args.sync_staged:
        sync_staged_videos_to_drive(delete_local=args.delete_local)
    else:
        print("[*] Initializing Google Drive Service...")
        srv = get_drive_service()
        rid = get_or_create_root_folder(srv)
        print(f"[+] Root Queue Folder '{ROOT_FOLDER_NAME}' verified. (ID: {rid})")

