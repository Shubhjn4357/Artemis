"""
Professional Cinematic Effects & Motion Animation Engine (Stage 1-2 Core):
1. Shared deterministic animation mathematics (easing curves, springs, transforms).
2. Standardized searchable Effect Registry across all 7 cinematic families.
3. AI Effect Planner separating creative planning from rendering execution.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

from src.universal_studio.effects_catalog import EFFECT_REGISTRY, EffectDefinition


# ---------------------------------------------------------------------------
# 1. Shared Animation Mathematics (Deterministic, timeline-time t in [0, 1])
# ---------------------------------------------------------------------------

def clamp01(t: float) -> float:
    return max(0.0, min(1.0, float(t)))


def cubic_bezier(p1x: float, p1y: float, p2x: float, p2y: float, t: float) -> float:
    t = clamp01(t)
    u = t
    for _ in range(6):
        x = 3 * (1 - u) ** 2 * u * p1x + 3 * (1 - u) * u ** 2 * p2x + u ** 3
        dx = 3 * (1 - u) ** 2 * p1x + 6 * (1 - u) * u * (p2x - p1x) + 3 * u ** 2 * (1 - p2x)
        if abs(dx) < 1e-5:
            break
        u = clamp01(u - (x - t) / dx)
    return 3 * (1 - u) ** 2 * u * p1y + 3 * (1 - u) * u ** 2 * p2y + u ** 3


def easing_value(curve: str, t: float) -> float:
    """Evaluate a named animation curve at normalized progress t in [0, 1]."""
    t = clamp01(t)
    if curve == "linear":
        return t
    if curve == "ease_in":
        return t * t * t
    if curve == "ease_out":
        return 1.0 - (1.0 - t) ** 3
    if curve == "ease_in_out":
        return 4 * t * t * t if t < 0.5 else 1.0 - ((-2 * t + 2) ** 3) / 2.0
    if curve == "smoothstep":
        return t * t * (3.0 - 2.0 * t)
    if curve == "smootherstep":
        return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)
    if curve == "swiss_snap":
        return cubic_bezier(0.7, 0.0, 0.2, 1.0, t)
    if curve == "keynote":
        return cubic_bezier(0.16, 1.0, 0.3, 1.0, t)
    if curve == "overshoot":
        return cubic_bezier(0.34, 1.56, 0.64, 1.0, t)
    if curve in ("spring", "damped_spring"):
        if t <= 0.0:
            return 0.0
        if t >= 1.0:
            return 1.0
        return 1.0 - math.pow(2.0, -10.0 * t) * math.cos((t * 10.0 - 0.75) * (2.0 * math.pi / 3.0))
    if curve == "bounce":
        n1, d1 = 7.5625, 2.75
        if t < 1.0 / d1:
            return n1 * t * t
        if t < 2.0 / d1:
            t -= 1.5 / d1
            return n1 * t * t + 0.75
        if t < 2.5 / d1:
            t -= 2.25 / d1
            return n1 * t * t + 0.9375
        t -= 2.625 / d1
        return n1 * t * t + 0.984375
    return t


def interpolate_transform(
    start: Dict[str, float],
    end: Dict[str, float],
    progress: float,
    curve: str = "ease_in_out",
) -> Dict[str, float]:
    """Interpolate camera/layer transform (x, y, scale, rotation) using a shared easing curve."""
    e = easing_value(curve, progress)
    keys = set(start.keys()) | set(end.keys())
    return {
        k: start.get(k, 0.0) + (end.get(k, 0.0) - start.get(k, 0.0)) * e
        for k in keys
    }


def shutter_exposure_sec(shutter_angle_deg: float = 180.0, fps: float = 30.0) -> float:
    """Conventional cinema shutter exposure duration: (angle / 360) * (1 / fps)."""
    return (max(1.0, shutter_angle_deg) / 360.0) * (1.0 / max(1.0, fps))


# ---------------------------------------------------------------------------
# 2. Standardized Effect Registry (imported from effects_catalog.py)
# ---------------------------------------------------------------------------

_EFFECT_MAP: Dict[str, EffectDefinition] = {e.id: e for e in EFFECT_REGISTRY}


def search_effects(category: Optional[str] = None, query: str = "") -> List[Dict[str, Any]]:
    """Search registered effects by category and/or keyword."""
    q = query.strip().lower()
    out: List[Dict[str, Any]] = []
    for eff in EFFECT_REGISTRY:
        if category and eff.category != category:
            continue
        if q and q not in eff.id.lower() and q not in eff.name.lower() and q not in eff.description.lower():
            continue
        out.append(eff.to_dict())
    return out


def get_effect(effect_id: str) -> Optional[Dict[str, Any]]:
    eff = _EFFECT_MAP.get(effect_id)
    return eff.to_dict() if eff else None


# ---------------------------------------------------------------------------
# 3. AI Effect Planner (Separates Decision from Rendering)
# ---------------------------------------------------------------------------

def plan_dynamic_effects_for_video(
    duration_sec: float,
    cut_timestamps: List[float],
    context_summary: str = "",
) -> Dict[str, Any]:
    """
    Generate a dynamic, cut-synced multi-beat effect plan (4-10+ beats)
    from detected camera cuts and context.
    """
    cuts = sorted({0.0, *[round(c, 2) for c in cut_timestamps if 0.5 < c < duration_sec - 0.5], round(duration_sec, 2)})
    demo_cycle = [
        "rounded_frame_shrink",
        "popup_draw_cards",
        "swiss_grid_callout",
        "dark_keynote_metric",
        "terminal_lock_on",
        "data_comparison_bars",
    ]
    beats: List[Dict[str, Any]] = []
    demo_idx = 0
    for i in range(len(cuts) - 1):
        t0, t1 = cuts[i], cuts[i + 1]
        span = t1 - t0
        # Subdivide long segments (> 3.8s) into 2.5-3.5s dynamic sub-beats
        sub_count = max(1, int(round(span / 3.0))) if span > 3.8 else 1
        step = span / sub_count
        for s in range(sub_count):
            st = round(t0 + s * step, 2)
            et = round(t0 + (s + 1) * step, 2)
            is_speaker_segment = (i % 2 == 0)
            if is_speaker_segment:
                eff_id = "text_behind_subject" if i < len(cuts) - 2 else "rounded_frame_shrink"
            else:
                eff_id = demo_cycle[demo_idx % len(demo_cycle)]
                demo_idx += 1
            beats.append({
                "beat": len(beats) + 1,
                "start_sec": st,
                "end_sec": et,
                "effect_id": eff_id,
                "segment_type": "speaker" if is_speaker_segment else "demo",
            })
    return {
        "duration_sec": round(duration_sec, 2),
        "total_beats": len(beats),
        "context": context_summary,
        "beats": beats,
    }
