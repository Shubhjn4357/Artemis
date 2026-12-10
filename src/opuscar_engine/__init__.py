"""
Lemo-Opuscar Mode-Customizable Film Direction & Multi-Agent Engine.
Exposes 99 curated film styles, custom user styles, mode customization,
DIRECTOR.md treatment synthesis, and multi-agent execution packs (Antigravity, Qwen, Magi-2, RAEA).
"""

from src.opuscar_engine.director import (
    build_agent_execution_packs,
    compile_treatment,
    compute_readcheck_hold_sec,
)
from src.opuscar_engine.html_renderer import render_opuscar_html_page
from src.opuscar_engine.registry import (
    OPUSCAR_MODES,
    get_style,
    list_categories,
    list_styles,
    recommend_opuscar_styles,
    resolve_mode,
    resolve_style,
    save_custom_style,
)

__all__ = [
    "OPUSCAR_MODES",
    "build_agent_execution_packs",
    "compile_treatment",
    "compute_readcheck_hold_sec",
    "get_style",
    "list_categories",
    "list_styles",
    "recommend_opuscar_styles",
    "render_opuscar_html_page",
    "resolve_mode",
    "resolve_style",
    "save_custom_style",
]
