"""
Remote Hugging Face ZeroGPU Video Generation Adapter.
Supports MiniMax H3 (multimodalart/minimax-h3), fast distilled pi-H3 (Lakonik/pi-H3, 2-4 steps),
LTX-2.5 (Lightricks/LTX-2.5 / akhaliq/LTX-2.5-workflow), and LTX-Video Distilled (<60s).
"""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Any, Dict, List, Optional

import requests

logger = logging.getLogger("artemis.remote_video")

VIDEO_MODEL_OPTIONS: List[Dict[str, Any]] = [
    {
        "id": "auto",
        "name": "Auto Per-Shot Smart Router",
        "space": "model_router / I2V",
        "badge": "Recommended",
        "speed": "Adaptive",
        "has_audio": True,
        "description": "Selects optimal provider per shot (Seedance 2.5 -> Wan 2.2 / MiniMax H3 -> Character Animator).",
    },
    {
        "id": "seedance_2_5",
        "name": "Seedance 2.5 (BytePlus Draft + 30s)",
        "space": "ark/seedance-2.5",
        "badge": "Director Primary (API Key)",
        "speed": "Draft 480p + 1080p/4K",
        "has_audio": True,
        "description": "BytePlus Seedance 2.5 multi-shot I2V & draft mode (requires ARK_API_KEY / SEEDANCE_API_KEY).",
    },
    {
        "id": "minimax_h3",
        "name": "MiniMax H3 (Best Quality + Audio)",
        "space": "multimodalart/minimax-h3",
        "badge": "Best Quality",
        "speed": "28 steps (~1-2 free clips/day)",
        "has_audio": True,
        "description": "Highest cinematic quality with native synchronized audio via multimodalart/minimax-h3 ZeroGPU.",
    },
    {
        "id": "pi_h3",
        "name": "pi-H3 Fast Distilled (2-4 Steps)",
        "space": "Lakonik/pi-H3",
        "badge": "Fast H3",
        "speed": "2-4 steps (~20-40s)",
        "has_audio": False,
        "description": "Distilled pi-H3 ZeroGPU variant tuned for fast iteration and higher daily throughput.",
    },
    {
        "id": "ltx_25",
        "name": "LTX-2.5 Audio + Video",
        "space": "Lightricks/LTX-2.5",
        "badge": "Synced Audio",
        "speed": "~45-70s",
        "has_audio": True,
        "description": "LTX-2.5 workflow generation with native sound synthesis (falls back to LTX-Distilled if busy).",
    },
    {
        "id": "ltx_distilled",
        "name": "LTX-Video Distilled (<60s)",
        "space": "Lightricks/ltx-video-distilled",
        "badge": "Fast <60s",
        "speed": "<60s ZeroGPU",
        "has_audio": False,
        "description": "Lightweight distilled LTX ZeroGPU pipeline optimized for rapid scene clips under 60 seconds.",
    },
    {
        "id": "wan22_local",
        "name": "Wan 2.2 Diffusers (Internal / Local)",
        "space": "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
        "badge": "No API key",
        "speed": "Local GPU / /data cache",
        "has_audio": False,
        "description": "Runs the verified local Wan Diffusers checkpoint inside this backend. No ComfyUI or paid video API; generated clips are text-conditioned.",
    },
    {
        "id": "kling_4_0",
        "name": "Kling 4.0 / Omni (Optional)",
        "space": "kling-v4-omni",
        "badge": "Omni API Key",
        "speed": "Up to 30s / Keyframe",
        "has_audio": True,
        "description": "Optional Kling Omni keyframe & audio-referenced video generator (requires KLING keys).",
    },
    {
        "id": "canvas_2d",
        "name": "Audio-Synced 2D Character Canvas",
        "space": "deterministic_engine",
        "badge": "Instant Unlimited",
        "speed": "<15s CPU",
        "has_audio": False,
        "description": "Zero-quota 2D Paper Billions / GeoGlobe map character renderer synced cleanly to TTS.",
    },
]

_SPACE_HOSTS: Dict[str, List[str]] = {
    "minimax_h3": ["https://multimodalart-minimax-h3.hf.space", "https://mrfakename-minimax-h3-ultra-fast.hf.space"],
    "pi_h3": ["https://lakonik-pi-h3.hf.space"],
    "ltx_25": ["https://lightricks-ltx-2-5.hf.space", "https://akhaliq-ltx-2-5-workflow.hf.space"],
    "ltx_distilled": ["https://lightricks-ltx-video-distilled.hf.space"],
}


def _hf_headers() -> Dict[str, str]:
    token = (os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_TOKEN") or "").strip()
    hdr = {"Content-Type": "application/json", "User-Agent": "ArtemisStudio/3.0"}
    if token:
        hdr["Authorization"] = f"Bearer {token}"
    return hdr


def _upload_gradio_image(base_host: str, image_path: Optional[Path]) -> Optional[Dict[str, Any]]:
    """Uploads a canonical keyframe PNG to Gradio `/gradio_api/upload` for true Image-to-Video conditioning."""
    if not image_path or not image_path.exists():
        return None
    try:
        hdrs = _hf_headers()
        hdrs.pop("Content-Type", None)
        with open(image_path, "rb") as f:
            resp = requests.post(
                f"{base_host.rstrip('/')}/gradio_api/upload",
                headers=hdrs,
                files={"files": (image_path.name, f, "image/png")},
                timeout=20,
            )
        if resp.ok:
            paths = resp.json()
            if isinstance(paths, list) and paths:
                return {"path": paths[0], "meta": {"_type": "gradio.FileData"}}
    except Exception:
        pass
    return None


def _build_gradio_payload(
    engine_id: str,
    prompt: str,
    aspect_ratio: str,
    duration_sec: float,
    negative_prompt: str,
    seed: int,
    image_filedata: Optional[Dict[str, Any]] = None,
) -> tuple[str, List[Any]]:
    dur = max(2.0, min(5.0, float(duration_sec or 5.0)))
    is_portrait = aspect_ratio.strip() == "9:16"
    is_square = aspect_ratio.strip() == "1:1"

    if engine_id == "minimax_h3":
        canvas = "544x960 · 9:16 fast" if is_portrait else ("544x544 · 1:1 fast" if is_square else "960x544 · 16:9 fast")
        return "generate", [prompt, image_filedata, None, canvas, int(round(dur)), 28, int(seed), False]

    if engine_id == "pi_h3":
        ratio = "9:16" if is_portrait else ("1:1" if is_square else "16:9")
        return "generate", [prompt, int(seed), True, "", "", ratio, 1.0, float(round(dur, 1)), 3, True]

    if engine_id == "ltx_25":
        w, h = (768, 1344) if is_portrait else ((1024, 1024) if is_square else (1280, 720))
        return "run", [prompt, image_filedata, h, w, float(round(dur, 1)), int(seed), "conv", False, True, True]

    # ltx_distilled
    h, w = (704, 512) if is_portrait else ((512, 512) if is_square else (512, 704))
    neg = negative_prompt or "worst quality, inconsistent motion, blurry, jittery, distorted"
    return "text_to_video", [prompt, neg, image_filedata, None, h, w, "text-to-video", int(round(dur)), 9, int(seed), True, 1, True]


def _extract_video_url(data_obj: Any, base_host: str) -> Optional[str]:
    """Recursively locates the Gradio FileData video URL in a completed response payload."""
    if isinstance(data_obj, dict):
        if isinstance(data_obj.get("url"), str) and data_obj["url"].startswith("http"):
            return data_obj["url"]
        if isinstance(data_obj.get("path"), str) and (
            data_obj["path"].endswith(".mp4") or data_obj["path"].endswith(".webm")
        ):
            p = data_obj["path"]
            return p if p.startswith("http") else f"{base_host}/gradio_api/file={p}"
        for v in data_obj.values():
            found = _extract_video_url(v, base_host)
            if found:
                return found
    elif isinstance(data_obj, list):
        for item in data_obj:
            found = _extract_video_url(item, base_host)
            if found:
                return found
    elif isinstance(data_obj, str) and (".mp4" in data_obj or ".webm" in data_obj):
        return data_obj if data_obj.startswith("http") else f"{base_host}/gradio_api/file={data_obj}"
    return None


def _invoke_single_space(
    base_host: str,
    api_name: str,
    payload: List[Any],
    out_path: Path,
    timeout_sec: int = 120,
) -> Dict[str, Any]:
    hdrs = _hf_headers()
    post_url = f"{base_host.rstrip('/')}/gradio_api/call/{api_name}"
    r = requests.post(post_url, headers=hdrs, json={"data": payload}, timeout=20)
    if r.status_code >= 400:
        return {"ok": False, "error": f"{base_host} HTTP {r.status_code}: {r.text[:160]}"}
    event_id = (r.json() or {}).get("event_id")
    if not event_id:
        return {"ok": False, "error": f"No event_id returned from {base_host}"}

    stream_url = f"{post_url}/{event_id}"
    last_event = ""
    video_url: Optional[str] = None
    with requests.get(stream_url, headers=hdrs, stream=True, timeout=timeout_sec) as resp:
        for raw_line in resp.iter_lines(decode_unicode=True):
            if not raw_line:
                continue
            if raw_line.startswith("event:"):
                last_event = raw_line.split(":", 1)[1].strip()
                if last_event == "error":
                    return {"ok": False, "error": f"ZeroGPU space {base_host} returned error event"}
            elif raw_line.startswith("data:") and last_event == "complete":
                body = raw_line.split(":", 1)[1].strip()
                parsed = json.loads(body)
                video_url = _extract_video_url(parsed, base_host.rstrip("/"))
                break

    if not video_url:
        return {"ok": False, "error": f"No video URL emitted by {base_host}"}

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with requests.get(video_url, headers=hdrs, stream=True, timeout=60) as dl:
        if dl.status_code >= 400:
            return {"ok": False, "error": f"Failed to download output from {base_host} ({dl.status_code})"}
        with open(out_path, "wb") as f:
            for chunk in dl.iter_content(chunk_size=1024 * 256):
                if chunk:
                    f.write(chunk)
    if not out_path.exists() or out_path.stat().st_size < 4096:
        return {"ok": False, "error": "Downloaded video file empty"}
    return {"ok": True, "output_path": str(out_path), "host": base_host, "api_name": api_name}


def call_hf_video_space(
    engine_id: str,
    *,
    prompt: str,
    aspect_ratio: str = "16:9",
    duration_sec: float = 5.0,
    negative_prompt: str = "",
    seed: int = 42,
    out_path: Path,
    timeout_sec: int = 110,
    image_path: Optional[Path] = None,
) -> Dict[str, Any]:
    """Invokes a remote Hugging Face ZeroGPU video Space cleanly with automatic fallback chain."""
    chain = [engine_id]
    if engine_id == "minimax_h3":
        chain.extend(["pi_h3", "ltx_distilled"])
    elif engine_id == "ltx_25":
        chain.append("ltx_distilled")
    elif engine_id == "pi_h3":
        chain.append("ltx_distilled")

    errors: List[str] = []
    for candidate_id in chain:
        hosts = _SPACE_HOSTS.get(candidate_id, [])
        for host in hosts:
            try:
                ref_filedata = _upload_gradio_image(host, image_path) if image_path else None
                api_name, payload = _build_gradio_payload(
                    candidate_id, prompt, aspect_ratio, duration_sec, negative_prompt, seed, image_filedata=ref_filedata
                )
                res = _invoke_single_space(host, api_name, payload, out_path, timeout_sec=timeout_sec)
                if res.get("ok"):
                    res["engine_id"] = candidate_id
                    res["conditioned"] = bool(ref_filedata)
                    return res
                errors.append(str(res.get("error", "unknown")))
            except Exception as exc:
                errors.append(f"{host}: {exc}")
                logger.warning("Remote ZeroGPU Space %s call failed: %s", host, exc)

    return {"ok": False, "engine_id": engine_id, "error": "; ".join(errors[-3:]) or "Remote ZeroGPU Space unavailable"}
