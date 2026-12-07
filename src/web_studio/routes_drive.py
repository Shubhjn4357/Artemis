"""Google Drive Storage Router for Artemis Studio."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

drive_router = APIRouter(prefix="/api/drive", tags=["drive"])

ROOT_DIR = Path(__file__).resolve().parents[2]
TOKEN_DRIVE_PATH = ROOT_DIR / "token_drive.json"
CLIENT_SECRETS_PATH = ROOT_DIR / "client_secrets.json"
EXPORT_DIR = ROOT_DIR / "export"


class DriveUploadRequest(BaseModel):
    file_path: str
    title: Optional[str] = None
    folder_id: Optional[str] = None


def is_drive_configured() -> bool:
    """Return True when Google Drive OAuth credentials are present."""
    return TOKEN_DRIVE_PATH.exists() and TOKEN_DRIVE_PATH.stat().st_size > 2


@drive_router.get("/status")
def get_drive_status():
    """Return Google Drive connection status for the frontend."""
    token_exists = is_drive_configured()
    secrets_exists = CLIENT_SECRETS_PATH.exists()
    return {
        "connected": token_exists,
        "credentialsReady": secrets_exists,
        "storageProvider": "google_drive",
        "tokenPath": str(TOKEN_DRIVE_PATH.name),
        "message": (
            "Google Drive is connected and ready for uploads."
            if token_exists
            else "Google Drive is not connected yet. Add token_drive.json to enable uploads."
        ),
    }


@drive_router.get("/files")
def list_drive_files():
    """List local exported videos ready to sync with Google Drive."""
    files = []
    if EXPORT_DIR.exists():
        for item in sorted(EXPORT_DIR.glob("*.mp4"), key=lambda p: p.stat().st_mtime, reverse=True)[:25]:
            files.append(
                {
                    "name": item.name,
                    "path": str(item),
                    "sizeBytes": item.stat().st_size,
                    "modifiedAt": item.stat().st_mtime,
                }
            )
    return {"connected": is_drive_configured(), "files": files}


@drive_router.post("/upload")
def upload_to_drive(req: DriveUploadRequest):
    """Upload a local video file to Google Drive (or fail clearly so cron can retry)."""
    if not is_drive_configured():
        raise HTTPException(
            status_code=503,
            detail="Google Drive is not connected (missing token_drive.json). Task will retry automatically.",
        )

    source = Path(req.file_path)
    if not source.is_absolute():
        source = ROOT_DIR / source

    if not source.exists() or not source.is_file():
        raise HTTPException(
            status_code=404,
            detail=f"File not found for Drive upload: {req.file_path}",
        )

    try:
        token_data = json.loads(TOKEN_DRIVE_PATH.read_text(encoding="utf-8"))
        if not token_data.get("token") and not token_data.get("refresh_token"):
            raise ValueError("Invalid token_drive.json: missing access or refresh token")
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Google Drive token error: {exc}") from exc

    try:
        from google.auth.transport.requests import Request
        from google.oauth2.credentials import Credentials
        from googleapiclient.discovery import build
        from googleapiclient.http import MediaFileUpload

        creds = Credentials.from_authorized_user_info(token_data)
        if creds.expired and creds.refresh_token:
            creds.refresh(Request())
            TOKEN_DRIVE_PATH.write_text(creds.to_json(), encoding="utf-8")

        service = build("drive", "v3", credentials=creds, cache_discovery=False)
        metadata: dict = {"name": req.title or source.name}
        if req.folder_id:
            metadata["parents"] = [req.folder_id]

        media = MediaFileUpload(str(source), mimetype="video/mp4", resumable=True)
        uploaded = (
            service.files()
            .create(body=metadata, media_body=media, fields="id, name, webViewLink, size")
            .execute()
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Google Drive upload failed: {exc}") from exc

    return {
        "ok": True,
        "provider": "google_drive",
        "fileId": uploaded.get("id"),
        "webViewLink": uploaded.get("webViewLink"),
        "title": req.title or source.stem,
        "fileName": uploaded.get("name", source.name),
        "sizeBytes": source.stat().st_size,
        "folderId": req.folder_id or "root",
        "status": "uploaded",
    }
