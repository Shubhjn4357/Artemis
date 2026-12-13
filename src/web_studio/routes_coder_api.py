"""Local-only OpenAI Chat Completions bridge for coding agents such as DeepSeek Harness."""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import os
import secrets
import tempfile
import time
import uuid
from datetime import datetime, timezone
from threading import Lock
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict

from src.config import WORKSPACE_DIR
from src.web_studio.auth_gateway import extract_session_from_request

coder_settings_router = APIRouter(prefix="/api/coder-bridge", tags=["coder-bridge"])
openai_compat_router = APIRouter(prefix="/v1", tags=["openai-compatible-coder"])
KEYS_FILE = WORKSPACE_DIR / "coder_bridge_keys.json"
CONFIG_FILE = WORKSPACE_DIR / "coder_bridge_config.json"
DEFAULT_HF_CODER_MODEL = "Qwen/Qwen2.5-Coder-32B-Instruct"
_KEYS_LOCK = Lock()
_INFERENCE_LIMIT = asyncio.Semaphore(1)


def _error(message: str, status_code: int, error_type: str = "invalid_request_error", code: str = "invalid_request") -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"message": message, "type": error_type, "param": None, "code": code}},
    )


def _load_keys() -> List[Dict[str, Any]]:
    try:
        data = json.loads(KEYS_FILE.read_text(encoding="utf-8"))
        keys = data.get("keys", []) if isinstance(data, dict) else []
        return [row for row in keys if isinstance(row, dict)]
    except (OSError, ValueError, TypeError):
        return []


def _save_keys(keys: List[Dict[str, Any]]) -> None:
    KEYS_FILE.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=".coder-keys-", suffix=".tmp", dir=str(KEYS_FILE.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump({"keys": keys, "updated_at": datetime.now(timezone.utc).isoformat()}, handle, indent=2)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_name, KEYS_FILE)
    finally:
        try:
            os.unlink(temp_name)
        except OSError:
            pass


def _public_key(record: Dict[str, Any]) -> Dict[str, Any]:
    return {key: value for key, value in record.items() if key != "key_hash"}


def _load_hf_config() -> Dict[str, Any]:
    try:
        data = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError, TypeError):
        return {}


def _save_hf_config(config: Dict[str, Any]) -> None:
    CONFIG_FILE.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=".coder-cfg-", suffix=".tmp", dir=str(CONFIG_FILE.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(config, handle, indent=2)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_name, CONFIG_FILE)
    finally:
        try:
            os.unlink(temp_name)
        except OSError:
            pass


def _effective_hf_config() -> Dict[str, Any]:
    cfg = _load_hf_config()
    token = str(cfg.get("hf_token") or os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_HUB_TOKEN") or "").strip()
    model = str(cfg.get("hf_model") or DEFAULT_HF_CODER_MODEL).strip() or DEFAULT_HF_CODER_MODEL
    mode = str(cfg.get("mode") or "auto").strip().lower()
    if mode not in {"auto", "hf_router", "local"}:
        mode = "auto"
    return {"hf_token": token, "hf_model": model, "mode": mode}


def _require_app_session(request: Request) -> Dict[str, Any]:
    claims = extract_session_from_request(request)
    if not claims:
        raise HTTPException(status_code=401, detail="Sign in to manage local coder API keys.")
    return claims


def _authenticate_api_request(request: Request) -> bool:
    authorization = request.headers.get("authorization", "")
    token = authorization[7:].strip() if authorization.lower().startswith("bearer ") else ""
    token = token or request.headers.get("x-api-key", "").strip()
    if not token:
        return False
    presented_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    now = datetime.now(timezone.utc).isoformat()
    with _KEYS_LOCK:
        records = _load_keys()
        matched = False
        for record in records:
            saved_hash = str(record.get("key_hash") or "")
            if not record.get("revoked") and saved_hash and hmac.compare_digest(saved_hash, presented_hash):
                record["last_used_at"] = now
                matched = True
                break
        if matched:
            _save_keys(records)
    return matched


def _choose_cached_model():
    from src.web_studio.hf_gpu_service import select_cached_coder_model
    return select_cached_coder_model()


def _base_url(request: Request) -> str:
    configured = (os.getenv("PUBLIC_BACKEND_URL") or "").strip().rstrip("/")
    if not configured:
        space_host = os.getenv("SPACE_HOST", "").strip().strip("/")
        configured = f"https://{space_host}" if space_host else str(request.base_url).rstrip("/")
    return configured if configured.endswith("/v1") else f"{configured}/v1"


@coder_settings_router.get("/status")
async def coder_bridge_status(request: Request) -> Dict[str, Any]:
    _require_app_session(request)
    selected = await asyncio.to_thread(_choose_cached_model)
    hf_cfg = _effective_hf_config()
    hf_token = hf_cfg["hf_token"]
    hf_connected = bool(hf_token)
    active_model = selected.get("model_id") if (selected and hf_cfg["mode"] != "hf_router") else (hf_cfg["hf_model"] if hf_connected else (selected.get("model_id") if selected else None))
    with _KEYS_LOCK:
        active_key_count = len([key for key in _load_keys() if not key.get("revoked")])
    return {
        "ok": True,
        "base_url": _base_url(request),
        "protocol": "openai-completions",
        "model": active_model,
        "model_cached": bool(selected),
        "model_selection": "hf_router" if (hf_connected and (hf_cfg["mode"] == "hf_router" or not selected)) else (selected.get("selected_by") if selected else None),
        "hf_connected": hf_connected,
        "hf_token_prefix": (hf_token[:6] + "…") if len(hf_token) >= 6 else ("set" if hf_connected else None),
        "hf_model": hf_cfg["hf_model"],
        "mode": hf_cfg["mode"],
        "key_count": active_key_count,
        "routes": ["GET /v1/models", "POST /v1/chat/completions"],
        "billing": "Uses connected Hugging Face token (HF Router) or local cached model inference.",
    }


class HfCoderConfigRequest(BaseModel):
    hf_token: Optional[str] = None
    hf_model: str = DEFAULT_HF_CODER_MODEL
    mode: str = "auto"


@coder_settings_router.post("/hf-config")
async def save_hf_coder_config(payload: HfCoderConfigRequest, request: Request) -> Dict[str, Any]:
    _require_app_session(request)
    existing = _load_hf_config()
    token = (payload.hf_token or "").strip() if payload.hf_token is not None else str(existing.get("hf_token") or "")
    model = (payload.hf_model or DEFAULT_HF_CODER_MODEL).strip() or DEFAULT_HF_CODER_MODEL
    mode = (payload.mode or "auto").strip().lower()
    if mode not in {"auto", "hf_router", "local"}:
        raise HTTPException(status_code=400, detail="mode must be 'auto', 'hf_router', or 'local'.")
    new_cfg = {
        "hf_token": token,
        "hf_model": model,
        "mode": mode,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    _save_hf_config(new_cfg)
    if token:
        os.environ["HF_TOKEN"] = token
    return {
        "ok": True,
        "hf_connected": bool(token),
        "hf_token_prefix": (token[:6] + "…") if len(token) >= 6 else ("set" if token else None),
        "hf_model": model,
        "mode": mode,
    }


@coder_settings_router.delete("/hf-config")
async def disconnect_hf_coder_config(request: Request) -> Dict[str, Any]:
    _require_app_session(request)
    existing = _load_hf_config()
    existing.pop("hf_token", None)
    existing["updated_at"] = datetime.now(timezone.utc).isoformat()
    _save_hf_config(existing)
    return {"ok": True, "hf_connected": False}


@coder_settings_router.get("/keys")
async def list_coder_keys(request: Request) -> Dict[str, Any]:
    _require_app_session(request)
    with _KEYS_LOCK:
        keys = _load_keys()
    return {"api_keys": [_public_key(key) for key in keys]}


class CreateCoderKeyRequest(BaseModel):
    name: str = "DeepSeek Harness local coder"


@coder_settings_router.post("/keys")
async def create_coder_key(payload: CreateCoderKeyRequest, request: Request) -> Dict[str, Any]:
    _require_app_session(request)
    secret = "artemis_coder_live_" + secrets.token_urlsafe(32)
    record = {
        "id": "coder_" + uuid.uuid4().hex[:12],
        "name": (payload.name or "Local coder API").strip()[:80] or "Local coder API",
        "key_prefix": secret[:24] + "…",
        "key_hash": hashlib.sha256(secret.encode("utf-8")).hexdigest(),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "last_used_at": None,
        "revoked": False,
    }
    with _KEYS_LOCK:
        keys = _load_keys()
        keys.insert(0, record)
        _save_keys(keys)
    return {"status": "created", "key": secret, "api_key": _public_key(record)}


@coder_settings_router.delete("/keys/{key_id}")
async def revoke_coder_key(key_id: str, request: Request) -> Dict[str, Any]:
    _require_app_session(request)
    with _KEYS_LOCK:
        keys = _load_keys()
        kept = [key for key in keys if str(key.get("id")) != key_id]
        if len(kept) == len(keys):
            raise HTTPException(status_code=404, detail="Coder API key not found.")
        _save_keys(kept)
    return {"status": "revoked", "id": key_id}


class ChatCompletionRequest(BaseModel):
    model_config = ConfigDict(extra="allow")
    model: str
    messages: List[Dict[str, Any]]
    stream: bool = False
    stream_options: Optional[Dict[str, Any]] = None
    tools: Optional[List[Dict[str, Any]]] = None
    functions: Optional[List[Dict[str, Any]]] = None
    tool_choice: Any = "auto"
    function_call: Any = None
    max_tokens: Optional[int] = None
    max_completion_tokens: Optional[int] = None
    temperature: Optional[float] = 0.2
    stop: Any = None
    n: int = 1


def _extract_tool_calls(text: str, tools: List[Dict[str, Any]], choice: Any) -> List[Dict[str, Any]]:
    if choice == "none" or not tools:
        return []
    allowed: set[str] = set()
    for tool in tools:
        fn = tool.get("function") if isinstance(tool, dict) else None
        if isinstance(fn, dict) and fn.get("name"):
            allowed.add(str(fn["name"]))
    required_name = None
    if isinstance(choice, dict):
        required_fn = choice.get("function") if isinstance(choice.get("function"), dict) else {}
        required_name = str(required_fn.get("name") or "") or None
    candidate = text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    parsed: Any = None
    try:
        parsed = json.loads(candidate)
    except (ValueError, TypeError):
        start, end = candidate.find("{"), candidate.rfind("}")
        if start >= 0 and end > start:
            try:
                parsed = json.loads(candidate[start:end + 1])
            except (ValueError, TypeError):
                parsed = None
    raw_calls = parsed.get("tool_calls") if isinstance(parsed, dict) else None
    if not isinstance(raw_calls, list) and isinstance(parsed, dict) and parsed.get("name"):
        raw_calls = [{"type": "function", "function": {"name": parsed.get("name"), "arguments": parsed.get("arguments", {})}}]
    clean: List[Dict[str, Any]] = []
    for call in (raw_calls or [])[:8]:
        if not isinstance(call, dict):
            continue
        fn = call.get("function") if isinstance(call.get("function"), dict) else call
        name = str(fn.get("name") or "")
        if name not in allowed:
            continue
        if required_name and name != required_name:
            continue
        args = fn.get("arguments", {})
        if isinstance(args, str):
            try:
                json.loads(args)
                args_text = args
            except ValueError:
                args_text = json.dumps({"input": args})
        else:
            args_text = json.dumps(args, ensure_ascii=False)
        clean.append({
            "id": str(call.get("id") or f"call_{uuid.uuid4().hex[:16]}"),
            "type": "function",
            "function": {"name": name, "arguments": args_text},
        })
    return clean


def _chunk_payload(completion_id: str, created: int, model: str, delta: Dict[str, Any], finish_reason: Optional[str] = None) -> Dict[str, Any]:
    return {
        "id": completion_id,
        "object": "chat.completion.chunk",
        "created": created,
        "model": model,
        "choices": [{"index": 0, "delta": delta, "finish_reason": finish_reason}],
    }


@openai_compat_router.get("/models")
async def openai_list_models(request: Request) -> Any:
    if not _authenticate_api_request(request):
        return _error("Invalid or missing Artemis coder API key.", 401, "authentication_error", "invalid_api_key")
    selected = await asyncio.to_thread(_choose_cached_model)
    hf_cfg = _effective_hf_config()
    models_data: List[Dict[str, Any]] = []
    now_ts = int(time.time())
    if selected and hf_cfg["mode"] != "hf_router":
        models_data.append({
            "id": selected["model_id"],
            "object": "model",
            "created": now_ts,
            "owned_by": "artemis-local",
            "context_window": 32768,
        })
    if hf_cfg["hf_token"]:
        hf_model = hf_cfg["hf_model"]
        if not any(m["id"] == hf_model for m in models_data):
            models_data.append({
                "id": hf_model,
                "object": "model",
                "created": now_ts,
                "owned_by": "huggingface-qwen",
                "context_window": 32768,
            })
    if not models_data:
        return _error("No local coder model is cached and no Hugging Face token is connected. Connect HF Token or download Qwen 2.5 Coder in Settings → API Keys.", 503, "server_error", "local_coder_not_ready")
    return {"object": "list", "data": models_data}


async def _proxy_hf_router(payload: ChatCompletionRequest, hf_token: str, target_model: str) -> Any:
    import httpx
    body = payload.model_dump(exclude_none=True)
    body["model"] = target_model
    headers = {
        "Authorization": f"Bearer {hf_token}",
        "Content-Type": "application/json",
    }
    url = "https://router.huggingface.co/v1/chat/completions"
    if not payload.stream:
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(url, json=body, headers=headers)
        try:
            data = resp.json()
        except Exception:
            data = {"error": {"message": resp.text[:400], "type": "server_error", "code": "hf_router_error"}}
        return JSONResponse(status_code=resp.status_code, content=data)

    async def hf_stream():
        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream("POST", url, json=body, headers=headers) as resp:
                if resp.status_code >= 400:
                    err_text = (await resp.aread()).decode("utf-8", errors="replace")[:400]
                    yield f"data: {json.dumps({'error': {'message': err_text, 'type': 'server_error', 'code': 'hf_router_error'}})}\n\n"
                    yield "data: [DONE]\n\n"
                    return
                async for line in resp.aiter_lines():
                    if line:
                        yield line + "\n\n"

    return StreamingResponse(hf_stream(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@openai_compat_router.post("/chat/completions")
async def openai_chat_completions(payload: ChatCompletionRequest, request: Request) -> Any:
    if not _authenticate_api_request(request):
        return _error("Invalid or missing Artemis coder API key.", 401, "authentication_error", "invalid_api_key")
    if not payload.messages:
        return _error("messages must contain at least one item.", 400)
    if payload.n != 1:
        return _error("This local endpoint supports n=1 per request.", 400)
    selected = await asyncio.to_thread(_choose_cached_model)
    hf_cfg = _effective_hf_config()
    hf_token = hf_cfg["hf_token"]
    use_hf_router = bool(hf_token) and (hf_cfg["mode"] == "hf_router" or not selected)
    if use_hf_router:
        target_model = payload.model if payload.model not in {"artemis-local-coder", ""} else hf_cfg["hf_model"]
        return await _proxy_hf_router(payload, hf_token, target_model)

    if not selected:
        return _error("No complete local coder model is cached and no Hugging Face token is connected. Connect HF Token in Settings → API Keys.", 503, "server_error", "local_coder_not_ready")
    if payload.model not in {selected["model_id"], "artemis-local-coder", hf_cfg["hf_model"]}:
        return _error(f"Model '{payload.model}' is not available. Fetch /v1/models and select the listed local model.", 404, "invalid_request_error", "model_not_found")

    tools = payload.tools or []
    if not tools and payload.functions:
        tools = [{"type": "function", "function": fn} for fn in payload.functions if isinstance(fn, dict)]
    tool_choice = payload.tool_choice
    if payload.function_call == "none":
        tool_choice = "none"
    elif isinstance(payload.function_call, dict) and payload.function_call.get("name"):
        tool_choice = {"type": "function", "function": {"name": payload.function_call["name"]}}
    if tool_choice == "none":
        tools = []
    elif tool_choice == "required" and not tools:
        return _error("tool_choice='required' needs at least one supplied tool.", 400)
    elif isinstance(tool_choice, dict) and tool_choice.get("type") == "function":
        required_fn = tool_choice.get("function") if isinstance(tool_choice.get("function"), dict) else {}
        if not any((tool.get("function") or {}).get("name") == required_fn.get("name") for tool in tools if isinstance(tool, dict)):
            return _error("tool_choice names a function that was not included in tools.", 400)
    requested_tokens = payload.max_completion_tokens or payload.max_tokens or 2048
    if requested_tokens < 1:
        return _error("max_tokens must be positive.", 400)
    max_new_tokens = min(int(requested_tokens), 4096)
    messages = list(payload.messages)
    if tools and (tool_choice == "required" or (isinstance(tool_choice, dict) and tool_choice.get("type") == "function")):
        messages.insert(0, {"role": "system", "content": "A tool call is required for this turn. Return a valid tool_calls JSON object and do not answer with ordinary prose."})
    try:
        await asyncio.wait_for(_INFERENCE_LIMIT.acquire(), timeout=120)
    except asyncio.TimeoutError:
        return _error("The local coder is busy. Retry shortly.", 429, "rate_limit_error", "local_model_busy")
    try:
        try:
            result = await asyncio.to_thread(
                __import__("src.web_studio.hf_gpu_service", fromlist=["run_local_coder_completion"]).run_local_coder_completion,
                messages,
                tools,
                max_new_tokens,
                float(payload.temperature if payload.temperature is not None else 0.2),
                selected["model_id"],
            )
        except Exception as exc:
            if hf_token and hf_cfg["mode"] == "auto":
                target_model = hf_cfg["hf_model"]
                return await _proxy_hf_router(payload, hf_token, target_model)
            return _error(f"Local coder inference failed: {type(exc).__name__}: {str(exc)[:320]}", 503, "server_error", "local_inference_failed")
    finally:
        _INFERENCE_LIMIT.release()
    if not result.get("ok"):
        code = "context_length_exceeded" if result.get("context_limit") else "local_model_unavailable"
        status = 400 if result.get("context_limit") else 503
        return _error(str(result.get("error") or "Local coder inference failed."), status, "invalid_request_error" if status == 400 else "server_error", code)

    content = str(result.get("content") or "")
    stops = payload.stop if isinstance(payload.stop, list) else ([payload.stop] if isinstance(payload.stop, str) else [])
    for stop in stops:
        if stop:
            at = content.find(str(stop))
            if at >= 0:
                content = content[:at]
                break
    tool_calls = _extract_tool_calls(content, tools, tool_choice)
    if tool_calls:
        message: Dict[str, Any] = {"role": "assistant", "content": None, "tool_calls": tool_calls}
        finish_reason = "tool_calls"
    else:
        message = {"role": "assistant", "content": content}
        finish_reason = "length" if int(result.get("completion_tokens") or 0) >= max_new_tokens else "stop"

    completion_id = "chatcmpl-" + uuid.uuid4().hex[:24]
    created = int(time.time())
    usage = {
        "prompt_tokens": int(result.get("prompt_tokens") or 0),
        "completion_tokens": int(result.get("completion_tokens") or 0),
        "total_tokens": int(result.get("prompt_tokens") or 0) + int(result.get("completion_tokens") or 0),
    }
    if not payload.stream:
        return {
            "id": completion_id,
            "object": "chat.completion",
            "created": created,
            "model": selected["model_id"],
            "choices": [{"index": 0, "message": message, "finish_reason": finish_reason}],
            "usage": usage,
        }

    def event_stream():
        yield "data: " + json.dumps(_chunk_payload(completion_id, created, selected["model_id"], {"role": "assistant"})) + "\n\n"
        if tool_calls:
            for index, call in enumerate(tool_calls):
                yield "data: " + json.dumps(_chunk_payload(completion_id, created, selected["model_id"], {"tool_calls": [{"index": index, "id": call["id"], "type": "function", "function": {"name": call["function"]["name"], "arguments": ""}}]})) + "\n\n"
                yield "data: " + json.dumps(_chunk_payload(completion_id, created, selected["model_id"], {"tool_calls": [{"index": index, "function": {"arguments": call["function"]["arguments"]}}]})) + "\n\n"
        else:
            for offset in range(0, len(content), 96):
                yield "data: " + json.dumps(_chunk_payload(completion_id, created, selected["model_id"], {"content": content[offset:offset + 96]}), ensure_ascii=False) + "\n\n"
        yield "data: " + json.dumps(_chunk_payload(completion_id, created, selected["model_id"], {}, finish_reason)) + "\n\n"
        if payload.stream_options and payload.stream_options.get("include_usage"):
            yield "data: " + json.dumps({"id": completion_id, "object": "chat.completion.chunk", "created": created, "model": selected["model_id"], "choices": [], "usage": usage}) + "\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
