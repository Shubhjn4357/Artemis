"""
Published Video Records & Post-Publish Auto-Cleanup Manager.
Stores published YouTube URLs/embeds in workspace/published_records.json as the
canonical preview & database record, and automatically deletes local MP4/temp files
to keep disk storage clean.
"""

from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.animation_studio import ANIMATION_WORKSPACE_DIR
from src.config import WORKSPACE_DIR

PUBLISHED_RECORDS_FILE = WORKSPACE_DIR / "published_records.json"


def load_published_records() -> List[Dict[str, Any]]:
    if not PUBLISHED_RECORDS_FILE.exists():
        return []
    try:
        return json.loads(PUBLISHED_RECORDS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return []


def record_and_cleanup_published_video(
    video_id: str,
    title: str,
    local_path: Optional[str | Path] = None,
    is_short: bool = False,
    channel: str = "@unoptimiseai",
    extra_cleanup_paths: Optional[List[Path]] = None,
) -> Dict[str, Any]:
    """
    Saves the published YouTube URL & embed link as the database/preview record,
    then deletes the local video file and optional intermediate artifacts.
    """
    watch_url = f"https://www.youtube.com/shorts/{video_id}" if is_short else f"https://www.youtube.com/watch?v={video_id}"
    embed_url = f"https://www.youtube.com/embed/{video_id}"

    deleted_files: List[str] = []
    targets: List[Path] = []
    if local_path:
        targets.append(Path(local_path))
    if extra_cleanup_paths:
        targets.extend(extra_cleanup_paths)

    for tp in targets:
        try:
            if tp.exists() and tp.is_file():
                tp.unlink()
                deleted_files.append(tp.name)
        except Exception as exc:
            print(f"[AutoCleanup] Could not delete {tp}: {exc}")

    # Clean up matching wav/log intermediates in animation_film workspace if present
    if local_path:
        stem = Path(local_path).stem
        for ext in (".wav", ".ffmpeg.log", ".tmp.mp4"):
            cand = ANIMATION_WORKSPACE_DIR / f"{stem}{ext}"
            if cand.exists():
                try:
                    cand.unlink()
                    deleted_files.append(cand.name)
                except Exception:
                    pass

    record = {
        "video_id": video_id,
        "title": title,
        "watch_url": watch_url,
        "embed_url": embed_url,
        "is_short": is_short,
        "channel": channel,
        "published_at": datetime.now().isoformat(),
        "local_deleted": len(deleted_files) > 0,
        "deleted_files": deleted_files,
    }

    records = load_published_records()
    records = [r for r in records if r.get("video_id") != video_id]
    records.insert(0, record)
    PUBLISHED_RECORDS_FILE.parent.mkdir(parents=True, exist_ok=True)
    PUBLISHED_RECORDS_FILE.write_text(json.dumps(records, indent=2), encoding="utf-8")
    print(f"[PublishedRecord] Saved {watch_url} | Auto-cleaned: {deleted_files}", flush=True)
    return record
