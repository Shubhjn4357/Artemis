"""
15-Candidate Autonomous Niche & Topic Discovery Engine across Batches A, B, and C.
"""

from __future__ import annotations

import json
import uuid
from typing import Any, Dict, List

from src.autopilot.research_connectors import (
    fetch_google_news_and_trends,
    fetch_google_trends_optional,
    fetch_reddit_topics,
    fetch_rss_feed,
    fetch_youtube_research,
)
from src.autopilot.store import AutopilotStore, utc_now_iso

RESEARCH_SEEDS: Dict[str, List[Dict[str, str]]] = {
    "A": [
        {"niche": "AI Tools & Agents", "category": "Technology & Knowledge", "subreddit": "artificial", "rss": "https://hnrss.org/frontpage?q=AI", "query": "AI agents demo"},
        {"niche": "Programming & Technology", "category": "Technology & Knowledge", "subreddit": "programming", "rss": "https://hnrss.org/frontpage", "query": "developer tools coding"},
        {"niche": "Science & Space", "category": "Technology & Knowledge", "subreddit": "space", "rss": "https://www.nasa.gov/rss/dyn/breaking_news.rss", "query": "space discovery explained"},
        {"niche": "Business & Startups", "category": "Technology & Knowledge", "subreddit": "startups", "rss": "https://hnrss.org/newest?q=startup", "query": "startup founder story"},
        {"niche": "Career & Productivity", "category": "Technology & Knowledge", "subreddit": "productivity", "rss": "https://hnrss.org/newest?q=productivity", "query": "productivity science skills"},
    ],
    "B": [
        {"niche": "Human Psychology", "category": "Human Interest & Conversations", "subreddit": "psychology", "rss": "https://www.sciencedaily.com/rss/mind_brain.xml", "query": "cognitive bias experiment"},
        {"niche": "Strange History", "category": "Human Interest & Conversations", "subreddit": "todayilearned", "rss": "https://feeds.npr.org/1001/rss.xml", "query": "forgotten history mystery"},
        {"niche": "Internet Mysteries", "category": "Human Interest & Conversations", "subreddit": "cybersecurity", "rss": "https://hnrss.org/newest?q=security", "query": "internet incident explained"},
        {"niche": "Podcast Storytelling", "category": "Human Interest & Conversations", "subreddit": "podcasts", "rss": "https://feeds.simplecast.com/54nAGcIl", "query": "podcast storytelling insight"},
        {"niche": "Creator Economy", "category": "Human Interest & Conversations", "subreddit": "NewTubers", "rss": "https://hnrss.org/newest?q=creator", "query": "creator economy strategy"},
    ],
    "C": [
        {"niche": "What-If Science", "category": "Entertainment & Animated Stories", "subreddit": "AskScience", "rss": "https://www.sciencedaily.com/rss/top/science.xml", "query": "what if science hypothetical"},
        {"niche": "Animated Mini-Documentaries", "category": "Entertainment & Animated Stories", "subreddit": "Documentaries", "rss": "https://www.sciencedaily.com/rss/matter_energy.xml", "query": "animated mini documentary"},
        {"niche": "Gaming Storytelling", "category": "Entertainment & Animated Stories", "subreddit": "gaming", "rss": "https://hnrss.org/newest?q=game", "query": "gaming lore story"},
        {"niche": "Sports Analysis", "category": "Entertainment & Animated Stories", "subreddit": "sports", "rss": "https://feeds.bbci.co.uk/sport/rss.xml", "query": "sports tactics breakdown"},
        {"niche": "Viral Topic Explainers", "category": "Entertainment & Animated Stories", "subreddit": "OutOfTheLoop", "rss": "https://feeds.npr.org/1019/rss.xml", "query": "viral internet trend explained"},
    ],
}


def discover_15_candidates(store: AutopilotStore, cycle_id: str, offline_mode: bool = False) -> List[Dict[str, Any]]:
    """Runs discovery across Batches A, B, and C (15 candidates total) and persists evidence."""
    discovered: List[Dict[str, Any]] = []
    now = utc_now_iso()

    with store._conn() as conn:
        past_topics = {
            str(r["topic"]).strip().lower()
            for r in conn.execute("SELECT topic FROM content_opportunities ORDER BY created_at DESC LIMIT 60").fetchall()
        }

    for batch_key, seeds in RESEARCH_SEEDS.items():
        for seed in seeds:
            evidence: List[Dict[str, Any]] = []
            if not offline_mode:
                evidence.extend(fetch_google_news_and_trends(seed["query"], limit=3))
                evidence.extend(fetch_reddit_topics(seed["subreddit"], limit=3))
                evidence.extend(fetch_rss_feed(seed["rss"], platform_label="rss", limit=2))
                evidence.extend(fetch_youtube_research(seed["query"], include_live=False, max_results=2))
                trend_opt = fetch_google_trends_optional(seed["niche"])
                if trend_opt and trend_opt not in evidence:
                    evidence.append(trend_opt)

            # Pick first fresh unseen title instead of repeating previous topics
            fresh_ev = [e for e in evidence if e.get("title") and str(e["title"]).strip().lower() not in past_topics]
            picked = fresh_ev[0] if fresh_ev else (evidence[0] if evidence else None)
            primary_url = picked["url"] if picked else f"https://www.reddit.com/r/{seed['subreddit']}"
            source_platform = picked["source_platform"] if picked else "seed_registry"
            top_title = picked["title"] if picked else f"Untold story behind {seed['niche']}"
            pub_ts = picked.get("published_at") if picked else now

            measured_views = [e["views"] for e in evidence if isinstance(e.get("views"), int)]
            total_views = sum(measured_views) if measured_views else 0
            coverage = round(min(1.0, len(evidence) / 4.0), 2) if evidence else 0.25

            cand_id = f"cand-{uuid.uuid4().hex[:8]}"
            payload = {
                "id": cand_id,
                "cycle_id": cycle_id,
                "batch": batch_key,
                "niche_name": seed["niche"],
                "category": seed["category"],
                "primary_url": primary_url,
                "secondary_urls": [e.get("url") for e in evidence[1:4] if e.get("url")],
                "source_platform": source_platform,
                "publication_timestamp": pub_ts,
                "event_date": pub_ts,
                "measured_views": total_views if measured_views else None,
                "evidence_count": len(evidence),
                "evidence_coverage": coverage,
                "top_topic": top_title,
                "storytelling_potential": 0.85 if batch_key in ("A", "C") else 0.8,
                "rights_cleared": True,
                "production_complexity": "medium" if batch_key == "C" else "low",
                "evidence": evidence,
            }

            with store._conn() as conn:
                conn.execute(
                    """INSERT INTO research_candidates
                    (id, cycle_id, batch, niche_name, category, source_platform, primary_url, score, confidence, stage_reached, rights_cleared, payload_json, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        cand_id,
                        cycle_id,
                        batch_key,
                        seed["niche"],
                        seed["category"],
                        source_platform,
                        primary_url,
                        0.0,
                        coverage,
                        1,
                        1,
                        json.dumps(payload),
                        now,
                    ),
                )
                for ev in evidence[:5]:
                    conn.execute(
                        """INSERT INTO trend_evidence
                        (id, candidate_id, source_url, platform, published_at, views, engagement, evidence_json, captured_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            f"ev-{uuid.uuid4().hex[:8]}",
                            cand_id,
                            ev.get("url", primary_url),
                            ev.get("source_platform", source_platform),
                            ev.get("published_at"),
                            int(ev["views"]) if isinstance(ev.get("views"), int) else 0,
                            float(ev["engagement"]) if isinstance(ev.get("engagement"), (int, float)) else 0.0,
                            json.dumps(ev),
                            now,
                        ),
                    )
            discovered.append(payload)

    return discovered
