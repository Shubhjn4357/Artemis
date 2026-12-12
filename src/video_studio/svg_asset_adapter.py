"""Optional local Unlimited-SVG bridge for editable still-image assets.

Unlimited-SVG is an image-to-SVG model, not an animation or video renderer.
This adapter is deliberately opt-in: point UNLIMITED_SVG_URL at a local
OpenAI-compatible vLLM endpoint. No remote service or model download is used by
the default render path.
"""

from __future__ import annotations

import base64
import json
import os
import re
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any
from xml.etree import ElementTree


class SvgAdapterError(RuntimeError):
    """Raised when an SVG trace cannot be requested or safely accepted."""


def unlimited_svg_status() -> dict[str, Any]:
    """Return local adapter availability without making a network request."""
    endpoint = os.environ.get("UNLIMITED_SVG_URL", "").strip().rstrip("/")
    if not endpoint:
        return {"available": False, "provider": "baidu/Unlimited-SVG", "reason": "UNLIMITED_SVG_URL is not configured"}
    return {
        "available": True,
        "provider": "baidu/Unlimited-SVG",
        "endpoint": endpoint,
        "reason": "Configured local OpenAI-compatible endpoint; model health is checked on use",
    }


def _image_data_url(image_path: Path) -> str:
    try:
        from PIL import Image, ImageOps
    except Exception as exc:  # pragma: no cover - deployment dependent
        raise SvgAdapterError("Pillow is required to prepare an image for SVG tracing") from exc
    import io

    try:
        with Image.open(image_path) as source:
            image = ImageOps.exif_transpose(source)
            if image.mode in ("RGBA", "LA") or "transparency" in image.info:
                rgba = image.convert("RGBA")
                white = Image.new("RGB", rgba.size, "white")
                white.paste(rgba, mask=rgba.getchannel("A"))
                image = white
            else:
                image = image.convert("RGB")
            image = ImageOps.pad(image, (2048, 2048), method=Image.Resampling.BICUBIC, color=(127, 127, 127))
            buffer = io.BytesIO()
            image.save(buffer, format="PNG", optimize=True)
    except Exception as exc:
        raise SvgAdapterError(f"Could not prepare input image: {exc}") from exc
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


def _extract_safe_svg(response_text: str) -> str:
    match = re.search(r"<svg\b[^>]*>.*?</svg\s*>", response_text, flags=re.IGNORECASE | re.DOTALL)
    if not match:
        raise SvgAdapterError("The SVG model returned incomplete markup")
    svg = match.group(0)
    if re.search(r"<!DOCTYPE|<!ENTITY", svg, flags=re.IGNORECASE):
        raise SvgAdapterError("SVG with document type or entity declarations is rejected")
    try:
        root = ElementTree.fromstring(svg)
    except ElementTree.ParseError as exc:
        raise SvgAdapterError(f"The model returned invalid SVG XML: {exc}") from exc
    if not root.tag.lower().endswith("svg"):
        raise SvgAdapterError("Model output root element is not <svg>")
    forbidden = {"script", "foreignobject", "iframe", "object", "embed"}
    for node in root.iter():
        tag = node.tag.rsplit("}", 1)[-1].lower()
        if tag in forbidden:
            raise SvgAdapterError(f"Unsafe SVG element rejected: {tag}")
        for key, value in node.attrib.items():
            name = key.rsplit("}", 1)[-1].lower()
            lowered = value.strip().lower()
            if name.startswith("on"):
                raise SvgAdapterError("SVG event handlers are not allowed")
            if name in {"href", "src"} and lowered and not lowered.startswith(("#", "data:image/")):
                raise SvgAdapterError("SVG external resource links are not allowed")
            if "url(" in lowered and not re.search(r"url\(\s*['\"]?#", lowered):
                raise SvgAdapterError("SVG external CSS resources are not allowed")
    return svg


def trace_image_to_svg(
    image_path: str | Path,
    output_path: str | Path,
    *,
    prompt: str = "Trace this image as clean, editable SVG artwork. Preserve its composition and use grouped, reusable shapes.",
    timeout_sec: int = 600,
) -> Path:
    """Trace one still image using a configured local Unlimited-SVG endpoint.

    The input must be a creator-provided or otherwise authorized still image.
    This function does not trace video, retrieve internet media, or download
    weights. The returned SVG is checked for valid XML and active/external code.
    """
    status = unlimited_svg_status()
    if not status["available"]:
        raise SvgAdapterError(str(status["reason"]))
    image = Path(image_path)
    if not image.is_file():
        raise SvgAdapterError(f"Input image does not exist: {image}")
    endpoint = str(status["endpoint"])
    if not endpoint.endswith("/v1/chat/completions"):
        endpoint += "/v1/chat/completions"
    payload = {
        "model": os.environ.get("UNLIMITED_SVG_MODEL", "Unlimited-SVG"),
        "messages": [{"role": "user", "content": [
            {"type": "image_url", "image_url": {"url": _image_data_url(image)}},
            {"type": "text", "text": "<image> SVG: " + prompt.strip()},
        ]}],
        "temperature": 0,
        "top_p": 1,
        "max_tokens": 30000,
        "stream": False,
        "extra_body": {"top_k": 0, "repetition_penalty": 1},
    }
    headers = {"Content-Type": "application/json"}
    api_key = os.environ.get("UNLIMITED_SVG_API_KEY", "").strip()
    if api_key:
        headers["Authorization"] = "Bearer " + api_key
    request = urllib.request.Request(endpoint, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=max(1, int(timeout_sec))) as response:
            result = json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as exc:
        raise SvgAdapterError(f"Local Unlimited-SVG request failed: {exc}") from exc
    try:
        content = result["choices"][0]["message"]["content"]
        if isinstance(content, list):
            content = "\n".join(str(item.get("text", "")) for item in content if isinstance(item, dict))
    except (KeyError, IndexError, TypeError) as exc:
        raise SvgAdapterError("Local model returned an unexpected chat-completions response") from exc
    svg = _extract_safe_svg(str(content))
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(svg, encoding="utf-8")
    return out
