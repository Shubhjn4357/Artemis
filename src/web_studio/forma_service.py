"""Headless Forma 3D B-rep modeling service (pure-Rust / WASM via forma-3d)."""

from __future__ import annotations

import base64
import json
import os
import shutil
import subprocess
import tempfile
import uuid
from pathlib import Path
from typing import Any


EXPORT_FORMA_DIR = Path("export/forma")


def _resolve_forma_command() -> list[str]:
    """Return the native `forma` binary command if available, else `npx -y forma-3d`."""
    native = shutil.which("forma")
    if native:
        return [native]
    npx = shutil.which("npx") or ("npx.cmd" if os.name == "nt" else "npx")
    return [npx, "-y", "forma-3d"]


def get_forma_spec() -> str:
    """Return the compact Forma-Pipe language specification."""
    cmd = _resolve_forma_command() + ["spec"]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=30, check=False)
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or "Failed to load Forma spec")
    return proc.stdout.strip()


def lint_forma_script(script: str) -> dict[str, Any]:
    """Run deterministic Forma Layer A lint and contact graph analysis."""
    if not script.strip():
        raise ValueError("Forma-Pipe script must not be empty")

    with tempfile.NamedTemporaryFile("w", suffix=".forma", delete=False, encoding="utf-8") as tmp:
        tmp.write(script)
        tmp_path = Path(tmp.name)

    try:
        cmd = _resolve_forma_command() + ["eval", "--strict", "--json", str(tmp_path)]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=30, check=False)
        if proc.returncode != 0 and not proc.stdout.strip():
            raise RuntimeError(proc.stderr.strip() or "Forma lint failed")
        try:
            return json.loads(proc.stdout)
        except json.JSONDecodeError:
            return {"raw": proc.stdout.strip(), "stderr": proc.stderr.strip(), "returncode": proc.returncode}
    finally:
        tmp_path.unlink(missing_ok=True)


def eval_forma_script(
    script: str,
    *,
    unit: str = "m",
    strict: bool = True,
    scene: bool = True,
    out_format: str = "glb",
    render_png: bool = True,
    draw_svg: bool = False,
) -> dict[str, Any]:
    """Evaluate a Forma-Pipe script into watertight 3D geometry and optional PNG/SVG."""
    if not script.strip():
        raise ValueError("Forma-Pipe script must not be empty")

    allowed_formats = {"glb", "stl", "obj", "3mf", "step"}
    if out_format not in allowed_formats:
        raise ValueError(f"Unsupported out_format '{out_format}'. Allowed: {sorted(allowed_formats)}")

    EXPORT_FORMA_DIR.mkdir(parents=True, exist_ok=True)
    job_id = uuid.uuid4().hex[:12]
    job_dir = EXPORT_FORMA_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    script_path = job_dir / "model.forma"
    script_path.write_text(script, encoding="utf-8")

    out_model = job_dir / f"model.{out_format}"
    cmd = _resolve_forma_command() + ["eval"]
    if strict:
        cmd.append("--strict")
    if scene:
        cmd.append("--scene")
    if unit:
        cmd.extend(["--unit", unit])
    cmd.extend(["--out", str(out_model)])

    out_png = job_dir / "preview.png"
    if render_png:
        cmd.extend(["--render", str(out_png)])

    out_svg = job_dir / "blueprint.svg"
    if draw_svg:
        cmd.extend(["--draw", str(out_svg)])

    cmd.append(str(script_path))

    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=60, check=False)
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or proc.stdout.strip() or "Forma eval failed")

    result: dict[str, Any] = {
        "job_id": job_id,
        "stdout": proc.stdout.strip(),
        "model_path": str(out_model) if out_model.exists() else None,
        "model_format": out_format,
    }

    if out_model.exists():
        model_bytes = out_model.read_bytes()
        result["model_bytes"] = len(model_bytes)
        result["model_base64"] = base64.b64encode(model_bytes).decode("ascii")

    if render_png and out_png.exists():
        result["preview_png_path"] = str(out_png)
        result["preview_png_base64"] = base64.b64encode(out_png.read_bytes()).decode("ascii")

    if draw_svg and out_svg.exists():
        result["blueprint_svg_path"] = str(out_svg)
        result["blueprint_svg"] = out_svg.read_text(encoding="utf-8")

    return result
