"""
Unified JSON response builders and global exception handlers for Web Studio API.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("artemis.api")


def api_success(data: Optional[Dict[str, Any]] = None, **extra: Any) -> Dict[str, Any]:
    """Build a unified success JSON payload while preserving top-level keys."""
    payload: Dict[str, Any] = {"ok": True}
    if data:
        payload.update(data)
    if extra:
        payload.update(extra)
    return payload


def api_error(
    message: str,
    status_code: int = 400,
    code: Optional[str] = None,
    details: Any = None,
) -> JSONResponse:
    """Build a unified error JSONResponse preserving FastAPI's `detail` field."""
    body: Dict[str, Any] = {
        "ok": False,
        "error": message,
        "detail": message,
        "code": code or f"HTTP_{status_code}",
        "status_code": status_code,
    }
    if details is not None:
        body["details"] = details
    return JSONResponse(status_code=status_code, content=body)


def register_exception_handlers(app: FastAPI) -> None:
    """Register consistent JSON exception handlers on the FastAPI application."""

    @app.exception_handler(StarletteHTTPException)
    async def _http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request failed"
        details = None if isinstance(exc.detail, str) else exc.detail
        return api_error(message=message, status_code=exc.status_code, details=details)

    @app.exception_handler(RequestValidationError)
    async def _validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
        return api_error(
            message="Validation error",
            status_code=422,
            code="VALIDATION_ERROR",
            details=exc.errors(),
        )

    @app.exception_handler(Exception)
    async def _unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return api_error(
            message="Internal server error",
            status_code=500,
            code="INTERNAL_ERROR",
        )
