"""FastAPI routes for headless Forma 3D B-rep modeling."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from src.web_studio.forma_service import eval_forma_script, get_forma_spec, lint_forma_script

router = APIRouter(prefix="/api/forma", tags=["forma"])


class FormaEvalRequest(BaseModel):
    """Request payload for evaluating a Forma-Pipe script."""

    script: str = Field(..., min_length=1, description="Forma-Pipe 3D modeling script")
    unit: str = Field(default="m", description="Model unit: m, cm, mm, um, in, ft")
    strict: bool = Field(default=True, description="Enforce watertight manifold geometry")
    scene: bool = Field(default=True, description="Export all named parts in scene")
    out_format: str = Field(default="glb", description="Output format: glb, stl, obj, 3mf, step")
    render_png: bool = Field(default=True, description="Render 4-view studio PNG preview")
    draw_svg: bool = Field(default=False, description="Render dimensioned SVG blueprint")


class FormaLintRequest(BaseModel):
    """Request payload for linting a Forma-Pipe script."""

    script: str = Field(..., min_length=1, description="Forma-Pipe 3D modeling script")


@router.get("/spec")
async def forma_spec() -> dict[str, str]:
    """Return the Forma-Pipe language specification."""
    try:
        return {"spec": get_forma_spec()}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/eval")
async def forma_eval(payload: FormaEvalRequest) -> dict:
    """Evaluate a Forma-Pipe script and return watertight 3D geometry + preview."""
    try:
        return eval_forma_script(
            payload.script,
            unit=payload.unit,
            strict=payload.strict,
            scene=payload.scene,
            out_format=payload.out_format,
            render_png=payload.render_png,
            draw_svg=payload.draw_svg,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/lint")
async def forma_lint(payload: FormaLintRequest) -> dict:
    """Run deterministic Forma Layer A lint on a Forma-Pipe script."""
    try:
        return lint_forma_script(payload.script)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
