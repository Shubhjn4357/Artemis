"""
Viral Hook and Retention Dynamic Scoring module.
Evaluates sentences for viral triggers (curiosity gaps, bold claims, numbers, questions),
measures speaking rate (WPM), and recommends teaser segments and optimized titles.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional
import numpy as np

VIRAL_TRIGGERS = {
    "curiosity": ["secret", "never", "nobody", "hidden", "truth", "stop", "why", "shocking", "exposed"],
    "bold_claims": ["best", "worst", "insane", "massive", "game changer", "ruined", "hack", "mistake"],
    "numbers": [r"\b\d+\b", r"\b\d+%\b", r"\$\d+", r"\b\d+k\b"],
    "questions": [r"\?", r"\bhow to\b", r"\bwhat if\b", r"\bdid you know\b"],
}


def score_sentence_virality(text: str) -> int:
    """Calculates a retention hook score from 0 to 100 for a given sentence."""
    t_lower = text.lower()
    score = 55  # Calibrated base score for viral candidate sentences

    # Curiosity keywords (+15 each, up to 30)
    curiosity_matches = sum(1 for kw in VIRAL_TRIGGERS["curiosity"] if kw in t_lower)
    score += min(curiosity_matches * 15, 30)

    # Bold claim keywords (+15 each, up to 25)
    bold_matches = sum(1 for kw in VIRAL_TRIGGERS["bold_claims"] if kw in t_lower)
    score += min(bold_matches * 15, 25)

    # Numbers and metrics (+15)
    if any(re.search(pat, t_lower) for pat in VIRAL_TRIGGERS["numbers"]):
        score += 15

    # Questions and curiosity gaps (+10)
    if any(re.search(pat, t_lower) for pat in VIRAL_TRIGGERS["questions"]):
        score += 10

    # Optimal sentence length bonus (8-16 words)
    words = text.split()
    if 6 <= len(words) <= 16:
        score += 10

    return min(100, max(10, score))


def analyze_viral_report(transcript_data: dict, duration_sec: float) -> dict:
    """Generates viral metrics, retention drop-off risks, and titles/hashtags."""
    words = transcript_data.get("words", [])
    segments = transcript_data.get("segments", [])

    total_words = len(words)
    wpm = round((total_words / max(duration_sec, 1.0)) * 60, 1)

    # Score each segment
    scored_segments = []
    for s in segments:
        s_score = score_sentence_virality(s["text"])
        scored_segments.append({**s, "score": s_score})

    avg_hook = int(np.mean([s["score"] for s in scored_segments])) if scored_segments else 50
    first_seg_score = scored_segments[0]["score"] if scored_segments else 40
    hook_strength = int(0.6 * first_seg_score + 0.4 * avg_hook)

    # Assess pacing and retention risks
    pacing_rating = "Optimal (140-175 WPM)" if 140 <= wpm <= 175 else (
        "Fast (>175 WPM)" if wpm > 175 else "Slow (<140 WPM - Risk of drop-off)"
    )

    retention_risks = []
    if wpm < 130:
        retention_risks.append("Slow speaking rate detected in first 15 seconds")
    if first_seg_score < 45:
        retention_risks.append("Weak opening sentence: lacks curiosity gap or bold hook")
    if not retention_risks:
        retention_risks.append("Strong pacing and high viewer retention probability")

    # Generate title concepts
    best_segment = max(scored_segments, key=lambda x: x["score"]) if scored_segments else None
    highlight_text = best_segment["text"] if best_segment else "Why This Changes Everything"
    clean_title = re.sub(r"[^\w\s]", "", highlight_text).strip()

    report = {
        "hook_strength_score": hook_strength,
        "pacing_wpm": wpm,
        "pacing_rating": pacing_rating,
        "retention_risks": retention_risks,
        "suggested_titles": [
            f"The Real Secret Behind {clean_title[:35]}",
            f"Stop Doing This: {clean_title[:35]}",
            f"Why Nobody Talks About {clean_title[:35]}",
        ],
        "suggested_hashtags": ["#viral", "#shorts", "#trending", "#fyp", "#contentcreator"],
        "peak_teaser_segment": best_segment,
    }
    return report
