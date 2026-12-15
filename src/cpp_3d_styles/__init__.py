"""C++20 3D Styles Library, Compiler Pipeline, and Parametric 3D Stage."""

from __future__ import annotations

from src.cpp_3d_styles.atlas_queries import (
    find_similar_cpp_styles,
    get_cpp_atlas_catalog,
    get_cpp_sprite_sheet_path,
    get_cpp_style_source,
)
from src.cpp_3d_styles.catalog import (
    LIBRARY_DIR,
    extract_cpp_style,
    get_cpp_facets,
    get_cpp_sample_path,
    get_cpp_still_path,
    get_cpp_style,
    recommend_cpp_style,
    resolve_cpp_style_id,
    search_cpp_styles,
)
from src.cpp_3d_styles.compiler import (
    compile_cpp_binary,
    find_cpp_compiler,
    render_binary_to_mp4,
)

__all__ = [
    "LIBRARY_DIR",
    "compile_cpp_binary",
    "extract_cpp_style",
    "find_cpp_compiler",
    "find_similar_cpp_styles",
    "get_cpp_atlas_catalog",
    "get_cpp_facets",
    "get_cpp_sample_path",
    "get_cpp_still_path",
    "get_cpp_style",
    "get_cpp_style_source",
    "recommend_cpp_style",
    "render_binary_to_mp4",
    "resolve_cpp_style_id",
    "search_cpp_styles",
]
