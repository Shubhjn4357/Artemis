"""
3D (.glb/.gltf) & 2D (.png/.jpg/.svg) Asset Importer & Safe ZIP Extractor.
Extracts architecture/character asset packs into src/animation_studio/assets/glb/
with disk-space checks and path-traversal protection.
"""

from __future__ import annotations

import shutil
import zipfile
from pathlib import Path
from typing import Any, Dict, List

ASSETS_GLB_DIR = Path(__file__).resolve().parent / "assets" / "glb"
ALLOWED_3D_EXTS = {".glb", ".gltf"}
ALLOWED_2D_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".svg"}


def check_storage_free_gb(path: Path = ASSETS_GLB_DIR) -> float:
    path.mkdir(parents=True, exist_ok=True)
    usage = shutil.disk_usage(str(path))
    return round(usage.free / (1024 ** 3), 2)


def list_imported_assets() -> Dict[str, List[Dict[str, Any]]]:
    ASSETS_GLB_DIR.mkdir(parents=True, exist_ok=True)
    models_3d: List[Dict[str, Any]] = []
    assets_2d: List[Dict[str, Any]] = []
    for p in sorted(ASSETS_GLB_DIR.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(ASSETS_GLB_DIR).as_posix()
        ext = p.suffix.lower()
        item = {"name": p.name, "rel_path": rel, "url": f"../assets/glb/{rel}", "size_kb": round(p.stat().st_size / 1024, 1)}
        if ext in ALLOWED_3D_EXTS:
            models_3d.append(item)
        elif ext in ALLOWED_2D_EXTS:
            assets_2d.append(item)
    return {"models_3d": models_3d, "assets_2d": assets_2d, "free_gb": check_storage_free_gb()}


def extract_zip_assets(zip_path: Path, subfolder: str = "") -> Dict[str, Any]:
    if not zip_path.exists():
        raise FileNotFoundError(f"ZIP file not found: {zip_path}")
    if check_storage_free_gb() < 1.0:
        raise RuntimeError("Insufficient disk space (< 1.0 GB free)")

    target_root = (ASSETS_GLB_DIR / Path(subfolder).name) if subfolder else ASSETS_GLB_DIR
    target_root.mkdir(parents=True, exist_ok=True)
    extracted: List[str] = []

    with zipfile.ZipFile(zip_path, "r") as zf:
        for member in zf.infolist():
            if member.is_dir():
                continue
            ext = Path(member.filename).suffix.lower()
            if ext not in ALLOWED_3D_EXTS and ext not in ALLOWED_2D_EXTS:
                continue
            safe_name = Path(member.filename).name
            dest = (target_root / safe_name).resolve()
            if not str(dest).startswith(str(ASSETS_GLB_DIR.resolve())):
                continue
            with zf.open(member) as src, open(dest, "wb") as dst:
                shutil.copyfileobj(src, dst)
            extracted.append(dest.relative_to(ASSETS_GLB_DIR).as_posix())

    return {"extracted_count": len(extracted), "extracted": extracted, "catalog": list_imported_assets()}
