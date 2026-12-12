"""
Continuous Learning & Performance Feedback Engine.
Adjusts future niche & format priority weights from actual published audience metrics.
"""

from __future__ import annotations

import uuid
import json
from datetime import datetime, timedelta, timezone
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
    """Stores measured audience metrics, updating the latest row per published post."""
    now = utc_now_iso()
    with store._conn() as conn:
        existing = None
        if publishing_job_id:
            existing = conn.execute(
                "SELECT id FROM performance_snapshots WHERE publishing_job_id=? AND platform=? ORDER BY captured_at DESC LIMIT 1",
                (publishing_job_id, platform),
            ).fetchone()
        sid = str(existing["id"]) if existing else f"perf-{uuid.uuid4().hex[:8]}"
        conn.execute(
            """INSERT OR REPLACE INTO performance_snapshots
            (id, publishing_job_id, platform, niche_name, hook_type, video_format, views, retention_pct, shares, saves, likes, comments, subscribers_gained, captured_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (sid, publishing_job_id, platform, niche_name, hook_type, video_format, views, retention_pct, shares, saves, likes, comments, subscribers_gained, now),
        )
    return {"id": sid, "niche_name": niche_name, "retention_pct": retention_pct, "views": views}


def _youtube_data_service():
    """Build a non-interactive Data API client from an already connected account."""
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from src.youtube_auth import SCOPES, TOKEN_FILE

    if TOKEN_FILE.is_file():
        try:
            credentials = Credentials.from_authorized_user_file(str(TOKEN_FILE), SCOPES)
            if credentials.expired and credentials.refresh_token:
                credentials.refresh(Request())
                TOKEN_FILE.write_text(credentials.to_json(), encoding="utf-8")
            if credentials.valid:
                return build("youtube", "v3", credentials=credentials, cache_discovery=False)
        except Exception:
            pass

    # The hosted backend receives OAuth credentials from the web client. This
    # helper does not launch an interactive local browser-login flow.
    try:
        from src.autopilot.publisher import _get_synced_youtube_service
        return _get_synced_youtube_service()
    except Exception:
        return None


def sync_youtube_performance_snapshots(
    store: AutopilotStore,
    refresh_interval_hours: int = 12,
    max_post_age_days: int = 60,
    limit: int = 30,
) -> Dict[str, Any]:
    """Refresh view/like/comment metrics for recent Autopilot YouTube posts."""
    from_date = (datetime.now(timezone.utc) - timedelta(days=max(1, int(max_post_age_days)))).isoformat()
    with store._conn() as conn:
        rows = conn.execute(
            """SELECT p.id AS publishing_job_id, p.platform_post_id, p.updated_at,
                      a.job_id, v.opportunity_id, v.checkpoint_json,
                      o.niche_name, o.selected_format
               FROM publishing_jobs p
               JOIN video_artifacts a ON a.id=p.artifact_id
               LEFT JOIN video_jobs v ON v.id=a.job_id
               LEFT JOIN content_opportunities o ON o.id=v.opportunity_id
               WHERE p.platform='youtube' AND p.status='published'
                 AND p.platform_post_id IS NOT NULL AND p.platform_post_id<>''
                 AND p.updated_at>=?
               ORDER BY p.updated_at DESC LIMIT ?""",
            (from_date, max(1, int(limit))),
        ).fetchall()
        eligible = []
        cooldown = datetime.now(timezone.utc) - timedelta(hours=max(1, int(refresh_interval_hours)))
        for row in rows:
            snapshot = conn.execute(
                "SELECT captured_at FROM performance_snapshots WHERE publishing_job_id=? AND platform='youtube' ORDER BY captured_at DESC LIMIT 1",
                (row["publishing_job_id"],),
            ).fetchone()
            if snapshot:
                try:
                    captured = datetime.fromisoformat(str(snapshot["captured_at"]).replace("Z", "+00:00"))
                    if captured.tzinfo is None:
                        captured = captured.replace(tzinfo=timezone.utc)
                    if captured >= cooldown:
                        continue
                except (TypeError, ValueError):
                    pass
            eligible.append(row)

    if not eligible:
        return {"status": "up_to_date" if rows else "no_published_youtube_posts", "checked": 0, "updated": 0, "errors": 0}

    service = _youtube_data_service()
    if service is None:
        return {"status": "connection_required", "checked": 0, "updated": 0, "errors": 0}

    updated = errors = 0
    for row in eligible:
        try:
            response = service.videos().list(part="statistics", id=str(row["platform_post_id"])).execute()
            items = response.get("items") or []
            if not items:
                continue
            stats = items[0].get("statistics") or {}
            try:
                checkpoint = json.loads(str(row["checkpoint_json"] or "{}"))
            except (TypeError, ValueError):
                checkpoint = {}
            creative = checkpoint.get("creative_plan") if isinstance(checkpoint, dict) else {}
            creative = creative if isinstance(creative, dict) else {}
            record_performance_snapshot(
                store,
                niche_name=str(row["niche_name"] or checkpoint.get("winner_niche") or "Unclassified"),
                hook_type="curiosity_gap",
                video_format=str(row["selected_format"] or creative.get("style") or "unknown"),
                platform="youtube",
                views=int(stats.get("viewCount") or 0),
                likes=int(stats.get("likeCount") or 0),
                comments=int(stats.get("commentCount") or 0),
                publishing_job_id=str(row["publishing_job_id"]),
            )
            updated += 1
        except Exception:
            errors += 1
    return {"status": "synced" if updated else "no_metrics_returned", "checked": len(eligible), "updated": updated, "errors": errors}


def get_niche_learning_weights(store: AutopilotStore) -> Dict[str, float]:
    """Computes bounded relative score adjustments from observed retention and engagement rates."""
    with store._conn() as conn:
        rows = conn.execute(
            """SELECT niche_name,
                      AVG(CASE WHEN retention_pct>0 THEN retention_pct END) AS avg_ret,
                      AVG(CASE WHEN views>0 THEN 100.0*(likes+comments+shares+saves)/views END) AS avg_engagement
               FROM performance_snapshots GROUP BY niche_name"""
        ).fetchall()
    measured_retention = [float(r["avg_ret"]) for r in rows if r["avg_ret"] is not None]
    measured_engagement = [float(r["avg_engagement"]) for r in rows if r["avg_engagement"] is not None]
    baseline_retention = sum(measured_retention) / len(measured_retention) if measured_retention else None
    baseline_engagement = sum(measured_engagement) / len(measured_engagement) if measured_engagement else None
    weights: Dict[str, float] = {}
    for r in rows:
        delta = 0.0
        if baseline_retention is not None and r["avg_ret"] is not None:
            delta += (float(r["avg_ret"]) - baseline_retention) * 0.12
        if baseline_engagement is not None and r["avg_engagement"] is not None:
            delta += (float(r["avg_engagement"]) - baseline_engagement) * 0.5
        weights[r["niche_name"]] = round(max(-8.0, min(8.0, delta)), 2)
    return weights


def get_performance_summary(store: AutopilotStore) -> Dict[str, Any]:
    with store._conn() as conn:
        rows = conn.execute("SELECT * FROM performance_snapshots ORDER BY captured_at DESC LIMIT 30").fetchall()
    snapshots = [dict(r) for r in rows]
    return {"snapshots": snapshots, "niche_weights": get_niche_learning_weights(store)}
