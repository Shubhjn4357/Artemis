"""
Continuous Learning & Performance Feedback Engine.
Adjusts future niche & format priority weights from actual published audience metrics.
"""

from __future__ import annotations

import uuid
from typing import Any, Dict, List

from src.autopilot.store import AutopilotStore, utc_now_iso


def record_performance_snapshot(
    store: AutopilotStore,
    niche_name: str,
    hook_type: str,
    video_format: str,
    platform: str,
    views: int = 0,
    retention_pct: float = 0.0,
    shares: int = 0,
    saves: int = 0,
    likes: int = 0,
    comments: int = 0,
    subscribers_gained: int = 0,
    publishing_job_id: str = "",
) -> Dict[str, Any]:
    """Stores a real audience performance snapshot."""
    sid = f"perf-{uuid.uuid4().hex[:8]}"
    now = utc_now_iso()
    with store._conn() as conn:
        conn.execute(
            """INSERT INTO performance_snapshots
            (id, publishing_job_id, platform, niche_name, hook_type, video_format, views, retention_pct, shares, saves, likes, comments, subscribers_gained, captured_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (sid, publishing_job_id, platform, niche_name, hook_type, video_format, views, retention_pct, shares, saves, likes, comments, subscribers_gained, now),
        )
    return {"id": sid, "niche_name": niche_name, "retention_pct": retention_pct, "views": views}


def get_niche_learning_weights(store: AutopilotStore) -> Dict[str, float]:
    """Computes bounded (-8.0..+8.0) score adjustments per niche from actual retention & engagement."""
    with store._conn() as conn:
        rows = conn.execute(
            "SELECT niche_name, AVG(retention_pct) as avg_ret, AVG(shares + saves) as avg_share FROM performance_snapshots GROUP BY niche_name"
        ).fetchall()
    weights: Dict[str, float] = {}
    for r in rows:
        ret = float(r["avg_ret"] or 0.0)
        share = float(r["avg_share"] or 0.0)
        delta = ((ret - 50.0) * 0.12) + min(3.0, share * 0.25)
        weights[r["niche_name"]] = round(max(-8.0, min(8.0, delta)), 2)
    return weights


def get_performance_summary(store: AutopilotStore) -> Dict[str, Any]:
    with store._conn() as conn:
        rows = conn.execute("SELECT * FROM performance_snapshots ORDER BY captured_at DESC LIMIT 30").fetchall()
    snapshots = [dict(r) for r in rows]
    return {"snapshots": snapshots, "niche_weights": get_niche_learning_weights(store)}
