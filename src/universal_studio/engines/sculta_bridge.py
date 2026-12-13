"""Lightweight Sculta WASM 3D bridge using Node.js without requiring Rust/Cargo at runtime."""

from __future__ import annotations

import shutil
from pathlib import Path
from typing import Any, Dict

SCULTA_WASM_PATH = Path(__file__).resolve().parents[3] / "web" / "public" / "wasm" / "sculta.wasm"


def get_sculta_status() -> Dict[str, Any]:
    """Reports whether sculta.wasm and Node.js are available for lightweight 3D mesh rendering."""
    wasm_exists = SCULTA_WASM_PATH.exists()
    node_path = shutil.which("node")
    return {
        "engine": "sculta_wasm",
        "wasm_available": wasm_exists,
        "wasm_path": str(SCULTA_WASM_PATH) if wasm_exists else None,
        "node_available": bool(node_path),
        "ready": bool(wasm_exists and node_path),
    }
