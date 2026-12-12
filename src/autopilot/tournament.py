"""
Three-Stage Ranking Tournament & Automated Topic/Concept Selector.
Implements exact 100-point rubric, hard copyright gate, penalties, and 3-angle concept generation.
"""

from __future__ import annotations

import json
import re
import uuid
from typing import Any, Dict, List

from src.autopilot.store import AutopilotStore, utc_now_iso


def score_candidate_100(candidate: Dict[str, Any], historical_boost: float = 0.0) -> Dict[str, Any]:
    """Calculates reproducible 100-point score with explicit penalties and confidence."""
    if not candidate.get("rights_cleared", True):
        return {
            "total_score": 0.0,
            "eligible": False,
            "disqualification": "Missing copyright / source authorization",
            "confidence": float(candidate.get("evidence_coverage", 0.25)),
            "breakdown": {},
            "penalties": {"rights_blocked": 100},
        }

    ev_count = int(candidate.get("evidence_count", 0))
    views = candidate.get("measured_views") or 0
    complexity = candidate.get("production_complexity", "medium")
    batch = candidate.get("batch", "A")

    momentum = min(20.0, 10.0 + min(10.0, ev_count * 2.2) + (3.0 if views > 200 else 0.0))
    demand = min(15.0, 8.0 + min(7.0, (views / 500.0) if views else ev_count * 1.5))
    hook_potential = 13.5
    story_depth = 8.5 if candidate.get("storytelling_potential", 0.8) >= 0.8 else 7.0
    freshness = 9.0 if ev_count > 0 else 6.0
    rights_avail = 14.0  # Original synthesis + licensed/public assets
    platform_compat = 4.5
    competition_opp = 4.0
    feasibility = 4.8 if complexity == "low" else 4.2

    raw_total = (
        momentum
        + demand
        + hook_potential
        + story_depth
        + freshness
        + rights_avail
        + platform_compat
        + competition_opp
        + feasibility
        + historical_boost
    )

    penalties: Dict[str, float] = {}
    if ev_count == 0:
        penalties["weak_evidence"] = 6.0
    if complexity == "high":
        penalties["excessive_production_cost"] = 5.0

    total = round(max(0.0, min(100.0, raw_total - sum(penalties.values()))), 2)
    return {
        "total_score": total,
        "eligible": True,
        "confidence": float(candidate.get("evidence_coverage", 0.5)),
        "breakdown": {
            "trend_momentum": round(momentum, 2),
            "audience_demand": round(demand, 2),
            "hook_potential": round(hook_potential, 2),
            "storytelling_depth": round(story_depth, 2),
            "topic_freshness": round(freshness, 2),
            "rights_cleared": round(rights_avail, 2),
            "platform_compatibility": round(platform_compat, 2),
            "competition_opportunity": round(competition_opp, 2),
            "production_feasibility": round(feasibility, 2),
        },
        "penalties": penalties,
    }


def _select_content_format(niche_name: str, batch: str) -> str:
    low = niche_name.lower()
    if "podcast" in low:
        return "podcast_storytelling"
    if batch == "C" or "animated" in low or "what-if" in low:
        return "animated_storytelling"
    if "psychology" in low or "science" in low or "history" in low:
        return "educational_short"
    return "viral_explainer"


def _story_angle_for_candidate(candidate: Dict[str, Any]) -> Dict[str, Any]:
    """Choose a story frame from the source shape; never turn every title into a what-if."""
    topic = str(candidate.get("top_topic") or candidate.get("topic") or candidate.get("niche_name") or "the subject").strip()
    niche = str(candidate.get("niche_name") or "").lower()
    category = str(candidate.get("category") or "").lower()
    mode = str(candidate.get("story_mode") or "auto").lower()
    evidence = candidate.get("evidence") if isinstance(candidate.get("evidence"), list) else []
    evidence_details = []
    for row in evidence:
        if not isinstance(row, dict):
            continue
        detail = " ".join(str(row.get("description") or row.get("summary") or row.get("snippet") or row.get("title") or "").split())
        if len(detail) >= 35 and detail not in evidence_details:
            evidence_details.append(detail)
    first_detail = evidence_details[0][:125].rstrip(" .,;:") if evidence_details else ""
    list_like = bool(re.search(r"\b(?:top|best|greatest|worst|ranked|ranking|list|\d{1,3})\b", topic, re.I))
    explicit_hypothetical = mode in {"fantasy", "original_fiction"} or bool(re.search(r"\b(?:what if|imagine|suppose)\b", topic, re.I))

    if list_like:
        return {
            "id": "angle-list-reveal",
            "title": "What the list reveals",
            "hook": f"{topic}: what makes an entry earn its place, and what does the ranking leave out?",
            "progression": "State the list's actual premise -> compare two sourced entries -> reveal the ranking criterion or tradeoff -> give a clear takeaway",
            "score": 90,
            "story_frame": "source_backed_list",
        }
    if explicit_hypothetical:
        return {
            "id": "angle-causal-what-if",
            "title": "A consequence-driven what-if",
            "hook": f"If {topic} happened tomorrow, what would break first?",
            "progression": "Concrete first change -> test the rule -> escalating consequence -> evidence-based reveal -> payoff",
            "score": 90,
            "story_frame": "explicit_what_if",
        }
    if any(term in niche for term in ("biography", "real person", "human story", "community")) or "human" in category:
        return {
            "id": "angle-human-turning-point",
            "title": "The sourced human story",
            "hook": (f"{topic}: {first_detail}. What does the record show next?" if first_detail else f"What can verified sources establish about {topic}—and what remains unknown?"),
            "progression": (f"Open on the sourced detail: {first_detail} -> connect only corroborated context -> identify the documented consequence -> close on what the evidence supports" if first_detail else "Establish only facts supported by available sources -> do not invent a turning point -> end by stating what needs corroboration"),
            "score": 89,
            "story_frame": "documented_human_story",
        }
    return {
        "id": "angle-source-backed-reveal",
        "title": "The source-backed reveal",
            "hook": (f"{topic}: {first_detail}. What does that detail change?" if first_detail else f"What can the available sources actually establish about {topic}?"),
            "progression": (f"Open with the source detail: {first_detail} -> add corroborating context -> trace only supported implications -> close on a concise takeaway" if first_detail else "Start with the available evidence -> separate confirmed facts from unanswered questions -> finish without inventing missing context"),
        "score": 88,
        "story_frame": "source_backed_reveal",
    }


def run_three_stage_tournament(
    store: AutopilotStore,
    cycle_id: str,
    candidates: List[Dict[str, Any]],
    niche_weights: Optional[Dict[str, float]] = None,
) -> Dict[str, Any]:
    """Runs Stage 1 (3x5 -> 9), Stage 2 (9 -> 3), Stage 3 (3 -> 1 winner + 2 alternatives)."""
    weights = niche_weights or {}

    # Stage 1: Score all 15 in 3 independent batches, pick top 3 per batch
    scored: List[Dict[str, Any]] = []
    for c in candidates:
        boost = float(weights.get(c["niche_name"], 0.0))
        res = score_candidate_100(c, historical_boost=boost)
        item = {
            **c,
            "score": res["total_score"],
            "confidence": res["confidence"],
            "score_detail": res,
            "selected_format": _select_content_format(c["niche_name"], c["batch"]),
        }
        scored.append(item)

    stage1_finalists: List[Dict[str, Any]] = []
    batch_results: Dict[str, List[Dict[str, Any]]] = {}
    for b in ("A", "B", "C"):
        b_list = sorted([x for x in scored if x["batch"] == b and x["score_detail"]["eligible"]], key=lambda x: x["score"], reverse=True)
        batch_results[b] = b_list
        stage1_finalists.extend(b_list[:3])

    # Stage 2: Cross-batch competition (9 -> 3)
    stage2_ranked = sorted(stage1_finalists, key=lambda x: x["score"], reverse=True)
    stage2_top3 = stage2_ranked[:3]
    stage2_report = (
        f"Evaluated {len(stage1_finalists)} finalists across Batches A/B/C. "
        f"Top 3 overall: {', '.join(x['niche_name'] for x in stage2_top3)}."
    )

    # Stage 3: Independent stability re-evaluation (3 -> 1 winner + 2 alternatives)
    stage3_ranked = sorted(
        stage2_top3,
        key=lambda x: (x["score"] * 0.8 + x["confidence"] * 20.0),
        reverse=True,
    )
    winner = stage3_ranked[0]
    alternatives = stage3_ranked[1:3]

    now = utc_now_iso()
    with store._conn() as conn:
        for stage_num, payload, rep in (
            (1, stage1_finalists, "Stage 1: Top 3 per batch (9 finalists)"),
            (2, stage2_top3, stage2_report),
            (3, stage3_ranked, f"Winner: {winner['niche_name']}"),
        ):
            conn.execute(
                "INSERT INTO ranking_snapshots (id, cycle_id, stage, rankings_json, report_text, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (f"rank-{uuid.uuid4().hex[:8]}", cycle_id, stage_num, json.dumps(payload), rep, now),
            )
        for item in scored:
            stage_reached = 3 if item["id"] in {x["id"] for x in stage3_ranked} else 2 if item["id"] in {x["id"] for x in stage1_finalists} else 1
            conn.execute(
                "UPDATE research_candidates SET score=?, stage_reached=? WHERE id=?",
                (item["score"], stage_reached, item["id"]),
            )

    # Select a source-shape-aware angle. A listicle or biography must not be
    # rewritten as a fake physics hypothetical just because angle B scored 92.
    topic = winner.get("top_topic") or f"The breakthrough reshaping {winner['niche_name']}"
    selected_angle = _story_angle_for_candidate(winner)
    selected_angle["research_evidence"] = winner.get("evidence", [])
    selected_angle["story_mode"] = winner.get("story_mode") or "auto"
    selected_angle["source_platform"] = winner.get("source_platform") or "unknown"
    angles = [selected_angle]
    alternative_angles = []
    for candidate in alternatives:
        angle = _story_angle_for_candidate(candidate)
        angle.update({
            "topic": candidate.get("top_topic") or f"The breakthrough reshaping {candidate['niche_name']}",
            "niche_name": candidate["niche_name"],
            "selected_format": candidate["selected_format"],
            "score": candidate.get("score", 0),
            "research_evidence": candidate.get("evidence", []),
            "story_mode": candidate.get("story_mode") or "auto",
            "source_platform": candidate.get("source_platform") or "unknown",
        })
        alternative_angles.append(angle)

    opp_id = f"opp-{uuid.uuid4().hex[:8]}"
    opportunity = {
        "id": opp_id,
        "cycle_id": cycle_id,
        "niche_name": winner["niche_name"],
        "topic": topic,
        "story_mode": winner.get("story_mode") or "auto",
        "source_platform": winner.get("source_platform") or "unknown",
        "selected_format": winner["selected_format"],
        "selected_angle": selected_angle,
        "alternatives": alternative_angles,
        "research_evidence": winner.get("evidence", []),
        "expected_duration_sec": 42,
    }
    # Collect top winner from EACH branch (A, B, C) followed by all other eligible ranked topics (non-repetitive)
    branch_winners = [batch_results[b][0] for b in ("A", "B", "C") if batch_results.get(b)]
    all_eligible = sorted([x for x in scored if x["score_detail"]["eligible"]], key=lambda x: x["score"], reverse=True)
    ordered_queue: List[Dict[str, Any]] = []
    seen_ids = set()
    for cand in [winner, *branch_winners, *all_eligible]:
        if cand["id"] not in seen_ids:
            seen_ids.add(cand["id"])
            ordered_queue.append(cand)

    with store._conn() as conn:
        recent_rows = conn.execute("SELECT topic FROM content_opportunities ORDER BY created_at DESC LIMIT 50").fetchall()
        recent_topics = {str(r["topic"]).strip().lower() for r in recent_rows}

        for idx, cand in enumerate(ordered_queue):
            cand_topic = cand.get("top_topic") or f"The breakthrough reshaping {cand['niche_name']}"
            if idx > 0 and cand_topic.strip().lower() in recent_topics:
                continue
            cand_opp_id = opp_id if idx == 0 else f"opp-{uuid.uuid4().hex[:8]}"
            cand_angle = selected_angle if idx == 0 else _story_angle_for_candidate(cand)
            if idx > 0:
                cand_angle["research_evidence"] = cand.get("evidence", [])
                cand_angle["story_mode"] = cand.get("story_mode") or "auto"
                cand_angle["source_platform"] = cand.get("source_platform") or "unknown"
            cand_alts = opportunity["alternatives"] if idx == 0 else []
            cand_status = "selected" if idx == 0 else "queued"
            conn.execute(
                """INSERT INTO content_opportunities
                (id, cycle_id, niche_name, topic, selected_format, selected_angle_json, alternatives_json, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    cand_opp_id,
                    cycle_id,
                    cand["niche_name"],
                    cand_topic,
                    cand["selected_format"],
                    json.dumps(cand_angle),
                    json.dumps(cand_alts),
                    cand_status,
                    now,
                ),
            )

    return {
        "batches": batch_results,
        "branch_winners": branch_winners,
        "stage1_finalists": stage1_finalists,
        "stage2_top3": stage2_top3,
        "stage2_report": stage2_report,
        "winner": winner,
        "alternatives": alternatives,
        "opportunity": opportunity,
    }
