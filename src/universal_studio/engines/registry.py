"""
Engine Adapter Registry & Factory for Universal Agentic Video Studio.
"""

from __future__ import annotations

from typing import Any, Dict, List, Type

from src.universal_studio.engines.ai_video_engine import AIVideoEngine
from src.universal_studio.engines.base import BaseVideoEngine
from src.universal_studio.engines.blender_engine import BlenderEngine
from src.universal_studio.engines.canvas_engine import CanvasEngine
from src.universal_studio.engines.cpp3d_engine import Cpp3DEngine
from src.universal_studio.engines.hybrid_engine import HybridEngine
from src.universal_studio.engines.remotion_engine import RemotionEngine
from src.universal_studio.engines.threejs_engine import ThreeJsEngine

ENGINE_REGISTRY: Dict[str, Type[BaseVideoEngine]] = {
    "cpp3d": Cpp3DEngine,
    "remotion": RemotionEngine,
    "blender": BlenderEngine,
    "threejs": ThreeJsEngine,
    "canvas": CanvasEngine,
    "ai_video": AIVideoEngine,
    "hybrid": HybridEngine,
}


def create_engine(name: str) -> BaseVideoEngine:
    """Instantiate a registered engine adapter by name."""
    key = (name or "hybrid").strip().lower()
    cls = ENGINE_REGISTRY.get(key)
    if cls is None:
        raise ValueError(f"Unknown engine '{name}'. Available: {', '.join(sorted(ENGINE_REGISTRY))}")
    return cls()


def list_engines_status() -> List[Dict[str, Any]]:
    """Return live availability, capabilities, and missing dependencies for all 6 engines."""
    out: List[Dict[str, Any]] = []
    for key, cls in ENGINE_REGISTRY.items():
        inst = cls()
        out.append({
            "id": key,
            "class": cls.__name__,
            "display_name": inst.display_name,
            "available": inst.is_available(),
            "capabilities": inst.capabilities(),
            "missing_dependencies": inst.missing_dependencies(),
        })
    return out
