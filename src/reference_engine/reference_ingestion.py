"""Reference ingestion supporting local video/audio files, transcripts, and permitted public metadata."""

from __future__ import annotations

import hashlib
import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

import requests

from src.config import get_ffmpeg_paths


DEFAULT_REFERENCE_URLS = [
    "https://youtube.com/shorts/zlBmeKTAwqI",
    "https://youtu.be/TwXvctEmuoY",
    "https://youtube.com/shorts/R4AezVyg5Uw",
]


def _profile_id(seed: str) -> str:
    return f"ref-{hashlib.sha1(seed.encode('utf-8')).hexdigest()[:10]}"


def fetch_public_youtube_oembed(url: str) -> Dict[str, Any]:
    """Fetch permitted public YouTube oEmbed metadata without circumventing platform restrictions."""
    try:
        r = requests.get(
            "https://www.youtube.com/oembed",
            params={"url": url, "format": "json"},
            timeout=8,
        )
        if not r.ok:
            return {"ok": False, "url": url, "error": f"HTTP {r.status_code}"}
        data = r.json()
        return {
            "ok": True,
            "url": url,
            "title": data.get("title", ""),
            "author_name": data.get("author_name", ""),
            "thumbnail_url": data.get("thumbnail_url", ""),
            "width": data.get("width"),
            "height": data.get("height"),
            "provider_name": data.get("provider_name", "YouTube"),
        }
    except Exception as exc:
        return {"ok": False, "url": url, "error": str(exc)}


def probe_local_media(media_path: Path) -> Dict[str, Any]:
    """Inspect local authorized video/audio stream metadata with FFprobe."""
    _, ffprobe_cmd = get_ffmpeg_paths()
    try:
        proc = subprocess.run(
            [ffprobe_cmd, "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(media_path)],
            capture_output=True,
            text=True,
            timeout=20,
        )
        if proc.returncode != 0:
            return {"ok": False, "error": proc.stderr[-250:]}
        data = json.loads(proc.stdout or "{}")
        v_streams = [s for s in data.get("streams", []) if s.get("codec_type") == "video"]
        a_streams = [s for s in data.get("streams", []) if s.get("codec_type") == "audio"]
        fmt = data.get("format", {})
        return {
            "ok": True,
            "duration_seconds": float(fmt.get("duration") or 0.0),
            "width": int(v_streams[0].get("width") or 0) if v_streams else 0,
            "height": int(v_streams[0].get("height") or 0) if v_streams else 0,
            "has_audio": bool(a_streams),
            "video_codec": v_streams[0].get("codec_name") if v_streams else None,
            "audio_codec": a_streams[0].get("codec_name") if a_streams else None,
        }
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def ingest_reference_source(
    source_url_or_path: str,
    transcript_text: Optional[str] = None,
    authorized_local_file: bool = False,
) -> Dict[str, Any]:
    """Ingests a reference video file, transcript, or public URL with honest availability tracking."""
    raw = source_url_or_path.strip()
    pid = _profile_id(raw)
    path = Path(raw)

    available: List[str] = []
    unavailable: List[str] = []

    if path.exists() and path.is_file():
        probe = probe_local_media(path)
        if probe.get("ok"):
            available.extend(["local_media_probe", "visual_frames", "audio_stream"])
        else:
            unavailable.append(f"local_media_probe:{probe.get('error', 'failed')}")
        if transcript_text:
            available.append("transcript")
        else:
            unavailable.append("transcript_not_supplied")
        return {
            "profile_id": pid,
            "source_label": path.name,
            "source_type": "authorized_video" if authorized_local_file else "local_video",
            "local_path": str(path),
            "metadata": probe,
            "transcript_text": transcript_text or "",
            "available_sections": available,
            "unavailable_sections": unavailable,
        }

    if raw.startswith("http://") or raw.startswith("https://"):
        oembed = fetch_public_youtube_oembed(raw)
        if oembed.get("ok"):
            available.append("public_oembed_metadata")
            if oembed.get("thumbnail_url"):
                available.append("public_thumbnail_url")
        else:
            unavailable.append(f"public_oembed_metadata:{oembed.get('error', 'unavailable')}")
        unavailable.extend([
            "raw_video_frames_requires_user_file",
            "raw_audio_waveform_requires_user_file",
        ])
        if transcript_text:
            available.append("transcript")
        else:
            unavailable.append("transcript_not_supplied")
        return {
            "profile_id": pid,
            "source_label": oembed.get("title") or raw,
            "source_type": "public_metadata",
            "local_path": None,
            "metadata": oembed,
            "transcript_text": transcript_text or "",
            "available_sections": available,
            "unavailable_sections": unavailable,
        }

    if transcript_text or raw:
        available.append("transcript")
        unavailable.extend(["raw_video_frames_not_supplied", "raw_audio_waveform_not_supplied"])
        return {
            "profile_id": pid,
            "source_label": (raw[:64] if raw else "transcript_reference"),
            "source_type": "transcript",
            "local_path": None,
            "metadata": {},
            "transcript_text": transcript_text or raw,
            "available_sections": available,
            "unavailable_sections": unavailable,
        }

    return {
        "profile_id": pid,
        "source_label": raw,
        "source_type": "public_metadata",
        "local_path": None,
        "metadata": {},
        "transcript_text": "",
        "available_sections": [],
        "unavailable_sections": ["no_valid_input_supplied"],
    }
