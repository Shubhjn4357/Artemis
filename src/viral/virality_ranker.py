"""
Automated Viral Script Writer & Hook Virality Ranker.
Scores and ranks hooks and full short-form scripts across 5 retention dimensions.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List

POWER_HOOK_WORDS = {
    "secret", "never", "stop", "nobody", "why", "how", "hidden", "truth",
    "mistake", "warning", "exposed", "changed", "inside", "finally", "free",
    "million", "seconds", "before", "after", "only", "everyone", "wait",
}


def score_hook_text(hook: str, cut_count: int = 7, has_captions: bool = True) -> Dict[str, Any]:
    """Scores a hook/script on 5 virality dimensions (0-100) and returns overall rank score."""
    clean = hook.strip()
    words = re.findall(r"[a-zA-Z0-9']+", clean.lower())
    word_count = len(words)

    power_hits = sum(1 for w in words if w in POWER_HOOK_WORDS)
    has_number = any(ch.isdigit() for ch in clean)
    has_question_or_loop = "?" in clean or "..." in clean or "until" in words or "when" in words

    hook_strength = min(98, 54 + power_hits * 11 + (10 if has_number else 0) + (8 if has_question_or_loop else 0))
    pacing_score = min(97, 62 + min(cut_count, 10) * 3 + (6 if word_count <= 14 else 0))
    visual_density = min(96, 68 + (16 if has_captions else 0) + min(cut_count, 8) * 1.5)
    retention_score = min(97, int(hook_strength * 0.55 + pacing_score * 0.45))
    cta_score = min(95, 64 + (14 if any(w in words for w in {"comment", "follow", "save", "share", "would", "you"}) else 6))

    overall = round(
        hook_strength * 0.30
        + retention_score * 0.25
        + pacing_score * 0.20
        + visual_density * 0.15
        + cta_score * 0.10
    )

    tips: List[str] = []
    if power_hits == 0:
        tips.append("Add a pattern-interrupt word (e.g., 'nobody', 'never', 'secret').")
    if not has_number:
        tips.append("Include a concrete number or timeframe for higher curiosity.")
    if cut_count < 6:
        tips.append("Increase shot cut density to 6+ beats for stronger retention.")

    return {
        "overall_score": overall,
        "hook_strength": round(hook_strength),
        "pacing_score": round(pacing_score),
        "visual_density": round(visual_density),
        "retention_score": round(retention_score),
        "cta_score": round(cta_score),
        "tips": tips,
    }


def generate_and_rank_viral_hooks(
    topic: str,
    style_id: str = "roblox-stories",
    niche: str = "storytelling",
) -> Dict[str, Any]:
    """Generates multiple hook + script variants for a topic and ranks them by virality score."""
    base = topic.strip() or "what happens behind the glowing 13th birthday door"
    candidates = [
        {
            "id": "hook-1",
            "angle": "Curiosity Loop",
            "hook": f"Nobody told you the truth about {base} until it was too late...",
            "cta": "Comment what you would do next.",
        },
        {
            "id": "hook-2",
            "angle": "Pattern Interrupt + Number",
            "hook": f"Stop scrolling: 3 hidden details in {base} that everyone missed",
            "cta": "Save this before it gets buried.",
        },
        {
            "id": "hook-3",
            "angle": "Direct Stakes",
            "hook": f"In this world, {base} — and one mistake changes everything.",
            "cta": "Would you open it? Comment below.",
        },
        {
            "id": "hook-4",
            "angle": "Fast Explainer",
            "hook": f"Why {base} actually works like this in 15 seconds",
            "cta": "Follow for Part 2.",
        },
    ]

    ranked: List[Dict[str, Any]] = []
    for item in candidates:
        metrics = score_hook_text(item["hook"], cut_count=7, has_captions=True)
        ranked.append(
            {
                **item,
                "style_id": style_id,
                "niche": niche,
                "metrics": metrics,
            }
        )

    ranked.sort(key=lambda x: x["metrics"]["overall_score"], reverse=True)
    for idx, r in enumerate(ranked):
        r["rank"] = idx + 1

    return {
        "topic": base,
        "winner": ranked[0],
        "variants": ranked,
    }
