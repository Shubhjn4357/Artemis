"""
LumReels Footage Editor, Long-to-Reels & B-Roll Runtime Wrapper.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

EDIT_RUNTIME_DIR = Path(__file__).resolve().parent / "lumreels_edit_runtime"
EDIT_STYLES_DIR = EDIT_RUNTIME_DIR / "edit-styles"


def list_edit_styles() -> List[Dict[str, Any]]:
    """Return available LumReels talking-head edit styles from edit-styles/."""
    if not EDIT_STYLES_DIR.exists():
        return []
    styles: List[Dict[str, Any]] = []
    for path in sorted(EDIT_STYLES_DIR.iterdir()):
        if path.suffix.lower() == ".json":
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
                if isinstance(data, dict):
                    styles.append({"id": path.stem, **data})
            except (OSError, ValueError):
                styles.append({"id": path.stem, "name": path.stem})
        elif path.suffix.lower() in {".md", ".txt"}:
            styles.append({"id": path.stem, "name": path.stem, "file": path.name})
    return styles


def get_edit_runtime_status() -> Dict[str, Any]:
    edit_dir = EDIT_RUNTIME_DIR / "edit"
    return {
        "ok": edit_dir.exists(),
        "edit_styles_count": len(list_edit_styles()),
        "modules": sorted(p.name for p in edit_dir.glob("*.mjs")) if edit_dir.exists() else [],
    }
