"""
Persistent SQLite Script & Topic Deduplication Tracker Database.
Prevents repetitive scripts, duplicate topics, and near-duplicate narrations across
What-If and Hinglish Tech Explainer pipelines.
"""

from __future__ import annotations

import hashlib
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from src.animation_studio.published_records import load_published_records
from src.config import WORKSPACE_DIR

SCRIPT_DB_PATH = WORKSPACE_DIR / "script_tracker.db"


def _norm_text(text: str) -> str:
    cleaned = re.sub(r"\(episode\s*\d+\)|#shorts", "", text.lower())
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", " ", cleaned)).strip()


def _script_hash(lines: List[str]) -> str:
    joined = " | ".join(_norm_text(ln) for ln in lines if ln.strip())
    return hashlib.sha256(joined.encode("utf-8")).hexdigest()


def _jaccard(a: str, b: str) -> float:
    sa, sb = set(a.split()), set(b.split())
    if not sa or not sb:
        return 0.0
    return len(sa & sb) / len(sa | sb)


def _get_conn(db_path: Path = SCRIPT_DB_PATH) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS used_scripts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            episode_id TEXT NOT NULL,
            mode TEXT NOT NULL,
            topic TEXT NOT NULL,
            topic_norm TEXT NOT NULL,
            script_hash TEXT NOT NULL,
            script_text TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.execute("CREATE INDEX IF NOT EXISTS idx_topic_norm ON used_scripts(topic_norm)")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_script_hash ON used_scripts(script_hash)")
    conn.commit()
    return conn


def seed_from_published_records(db_path: Path = SCRIPT_DB_PATH) -> int:
    """Seeds tracker DB with already-published YouTube titles so they are never repeated."""
    conn = _get_conn(db_path)
    inserted = 0
    try:
        for rec in load_published_records():
            title = rec.get("title", "")
            tnorm = _norm_text(title)
            if not tnorm:
                continue
            exists = conn.execute("SELECT 1 FROM used_scripts WHERE topic_norm = ?", (tnorm,)).fetchone()
            if not exists:
                conn.execute(
                    "INSERT INTO used_scripts (episode_id, mode, topic, topic_norm, script_hash, script_text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (rec.get("video_id", "published"), "published", title, tnorm, _script_hash([title]), title, rec.get("published_at", datetime.now(timezone.utc).isoformat())),
                )
                inserted += 1
        conn.commit()
    finally:
        conn.close()
    return inserted


def is_repetitive(topic: str, lines: List[str], db_path: Path = SCRIPT_DB_PATH) -> Tuple[bool, str]:
    """Checks exact topic match, exact script hash, and >=0.78 Jaccard similarity."""
    tnorm = _norm_text(topic)
    shash = _script_hash(lines)
    joined_norm = _norm_text(" ".join(lines))
    conn = _get_conn(db_path)
    try:
        if tnorm and conn.execute("SELECT 1 FROM used_scripts WHERE topic_norm = ?", (tnorm,)).fetchone():
            return True, f"Topic already used: '{topic}'"
        if lines and conn.execute("SELECT 1 FROM used_scripts WHERE script_hash = ?", (shash,)).fetchone():
            return True, "Exact script already exists in tracker DB"
        if len(joined_norm.split()) >= 8:
            rows = conn.execute("SELECT topic, script_text FROM used_scripts ORDER BY id DESC LIMIT 100").fetchall()
            for prev_topic, prev_text in rows:
                if _jaccard(joined_norm, _norm_text(prev_text)) >= 0.78:
                    return True, f"Script too similar (>=78% overlap) to '{prev_topic}'"
    finally:
        conn.close()
    return False, "Unique"


def record_script(episode_id: str, mode: str, topic: str, lines: List[str], db_path: Path = SCRIPT_DB_PATH) -> None:
    conn = _get_conn(db_path)
    try:
        conn.execute(
            "INSERT INTO used_scripts (episode_id, mode, topic, topic_norm, script_hash, script_text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (episode_id, mode, topic, _norm_text(topic), _script_hash(lines), " ".join(lines), datetime.now(timezone.utc).isoformat()),
        )
        conn.commit()
    finally:
        conn.close()


def pick_unique_topic(candidates: List[str], db_path: Path = SCRIPT_DB_PATH) -> Optional[str]:
    seed_from_published_records(db_path)
    for cand in candidates:
        rep, _ = is_repetitive(cand, [], db_path)
        if not rep:
            return cand
    return None


def list_script_history(limit: int = 50, db_path: Path = SCRIPT_DB_PATH) -> List[Dict[str, Any]]:
    seed_from_published_records(db_path)
    conn = _get_conn(db_path)
    try:
        rows = conn.execute(
            "SELECT id, episode_id, mode, topic, script_hash, created_at FROM used_scripts ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [
            {"id": r[0], "episode_id": r[1], "mode": r[2], "topic": r[3], "script_hash": r[4][:12], "created_at": r[5]}
            for r in rows
        ]
    finally:
        conn.close()
