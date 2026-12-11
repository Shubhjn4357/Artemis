"""
Installed AI Model Orchestration & Benchmarking for /data Cache.
Reuses existing /data/hf_cache models without duplicating installations.
Checks ZeroGPU availability, caches inference outputs, and falls back gracefully.
"""

from __future__ import annotations

import hashlib
import json
import time
import uuid
from typing import Any, Dict, List, Optional

from src.autopilot.store import AutopilotStore, utc_now_iso
from src.config import WORKSPACE_DIR
from src.web_studio.hf_gpu_service import RECOMMENDED_MODELS, get_storage_bucket_info

INFERENCE_CACHE_FILE = WORKSPACE_DIR / "autopilot_inference_cache.json"


def _load_inf_cache() -> Dict[str, Any]:
    if not INFERENCE_CACHE_FILE.exists():
        return {}
    try:
        return json.loads(INFERENCE_CACHE_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_inf_cache(data: Dict[str, Any]) -> None:
    INFERENCE_CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
    INFERENCE_CACHE_FILE.write_text(json.dumps(data), encoding="utf-8")


def get_models_health(store: AutopilotStore) -> Dict[str, Any]:
    """Reports storage bucket, cached /data models, ZeroGPU readiness, and latest benchmarks."""
    storage = get_storage_bucket_info()
    cached = set(storage.get("cached_models", []))
    inventory = {entry["model_id"]: entry for entry in storage.get("model_inventory", [])}
    models_status: List[Dict[str, Any]] = []
    for m in RECOMMENDED_MODELS:
        models_status.append(
            {
                **m,
                "cached": m["id"] in cached,
                "complete": bool(inventory.get(m["id"], {}).get("complete")),
                "usable": bool(inventory.get(m["id"], {}).get("complete")) and bool(m.get("runtime_supported", True)),
                "integrity": inventory.get(m["id"], {}),
                "optional": m["role"] == "video_gen",
            }
        )

    with store._conn() as conn:
        rows = conn.execute("SELECT * FROM model_benchmarks ORDER BY benchmarked_at DESC LIMIT 12").fetchall()
        benchmarks = [dict(r) for r in rows]

    return {
        "storage": storage,
        "models": models_status,
        "benchmarks": benchmarks,
    }


def benchmark_installed_models(store: AutopilotStore, run_live_load: bool = False) -> List[Dict[str, Any]]:
    """Benchmarks each recommended model for cache presence, load readiness, and schema validity."""
    storage = get_storage_bucket_info()
    cached = set(storage.get("cached_models", []))
    device = "not_loaded"
    results: List[Dict[str, Any]] = []

    for m in RECOMMENDED_MODELS:
        mid = m["id"]
        is_cached = mid in cached
        t0 = time.time()
        runtime_supported = bool(m.get("runtime_supported", True))
        valid = is_cached and runtime_supported
        notes = (
            "Complete snapshot verified; inference not requested"
            if is_cached and runtime_supported
            else "Weights may be cached, but this app has no supported loader"
            if is_cached
            else "Missing or incomplete snapshot; model will not be loaded"
        )
        cold_load_sec = None
        warm_inference_sec = None
        memory_mb = 0.0

        if run_live_load and is_cached and m["role"] in {"edit_llm", "story_llm"}:
            try:
                from src.web_studio.hf_gpu_service import run_gpu_edit_plan
                out = run_gpu_edit_plan(
                    "Write a concise test story as JSON with hook and three distinct scenes about a lost signal finding its way home.",
                    model_id=mid,
                    sys_prompt="Return JSON only with hook and scenes array. Every scene must have unique narration, purpose, action, location, and duration_sec.",
                )
                valid = bool(out.get("ok"))
                device = str(out.get("device") or "not_reported")
                cold_load_sec = float(out["load_sec"]) if out.get("load_sec") is not None else None
                warm_inference_sec = float(out["inference_sec"]) if out.get("inference_sec") is not None else None
                memory_mb = float(out.get("peak_memory_mb") or 0.0)
                notes = f"Live local inference {'passed' if valid else 'failed'} ({out.get('device', device)}); cache integrity verified"
                if not valid:
                    notes += f": {out.get('error') or 'invalid model output'}"
            except Exception as exc:
                valid = False
                notes = f"Live local inference failed: {exc}"

        rec = {
            "id": f"bm-{uuid.uuid4().hex[:8]}",
            "model_id": mid,
            "device": device,
            "cold_load_sec": cold_load_sec,
            "warm_inference_sec": warm_inference_sec,
            "memory_mb": memory_mb,
            "valid_output": 1 if valid else 0,
            "notes": notes,
            "benchmarked_at": utc_now_iso(),
        }
        with store._conn() as conn:
            conn.execute(
                """INSERT INTO model_benchmarks
                (id, model_id, device, cold_load_sec, warm_inference_sec, memory_mb, valid_output, notes, benchmarked_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    rec["id"],
                    rec["model_id"],
                    rec["device"],
                    rec["cold_load_sec"],
                    rec["warm_inference_sec"],
                    rec["memory_mb"],
                    rec["valid_output"],
                    rec["notes"],
                    rec["benchmarked_at"],
                ),
            )
        results.append(rec)

    return results


def generate_structured_plan_with_cache(
    prompt: str,
    fallback_builder: Any,
    model_id: str = "Qwen/Qwen2.5-1.5B-Instruct",
) -> Dict[str, Any]:
    """Runs Qwen 2.5 when cached + GPU available with bounded JSON retry, or falls back deterministically."""
    key = hashlib.sha256(f"{model_id}:{prompt}".encode("utf-8")).hexdigest()[:16]
    cache = _load_inf_cache()
    if key in cache:
        return cache[key]

    storage = get_storage_bucket_info()
    if model_id in storage.get("cached_models", []) and storage.get("zerogpu_available"):
        from src.web_studio.hf_gpu_service import run_gpu_edit_plan
        for _ in range(2):
            try:
                res = run_gpu_edit_plan(prompt, model_id=model_id)
                plan = res.get("plan")
                if isinstance(plan, dict) and isinstance(plan.get("scenes"), list):
                    cache[key] = {"source": model_id, "plan": plan}
                    _save_inf_cache(cache)
                    return cache[key]
            except Exception:
                continue

    built = fallback_builder()
    cache[key] = {"source": "deterministic_engine", "plan": built}
    _save_inf_cache(cache)
    return cache[key]
