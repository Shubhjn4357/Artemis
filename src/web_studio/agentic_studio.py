"""
YouTube Agentic Studio & AutoShorts Autonomous Engine.
Implements real web-research-backed scriptwriting, factual extraction,
6-title variant generation with heuristic CTR scoring, SEO tags, and thumbnail concepts.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List

from src.web_studio.llm_script_writer import generate_real_video_script


def _score_title_ctr(title: str) -> int:
    """Deterministic CTR heuristic based on hook clarity, curiosity gap, specificity, and length."""
    score = 72
    t = title.strip()
    if 32 <= len(t) <= 64:
        score += 10
    elif len(t) < 25:
        score += 4
    if "?" in t or any(w in t.lower() for w in ("why", "what", "how", "hidden", "inside", "real")):
        score += 8
    if any(ch.isdigit() for ch in t):
        score += 5
    if any(w in t.lower() for w in ("truth", "physics", "actually", "twist", "explained")):
        score += 3
    return min(98, score)


def research_topic_and_script(
    topic: str,
    video_type: str = "short",
    tone: str = "high_energy",
    provider: str = "gemini",
    opuscar_style: str = "swiss-motion",
    render_mode: str = "auto",
) -> Dict[str, Any]:
    """Executes live research + LLM/synthesis script writing calibrated for completion & retention."""
    clean_topic = topic.strip() or "Unexpected Everyday Science"
    target_sec = 45 if video_type == "short" else 240
    generated = generate_real_video_script(
        topic=clean_topic,
        aspect_ratio="9:16" if video_type == "short" else "16:9",
        style_id="realistic_3d_animation" if video_type == "short" else "cinematic_documentary",
        language="english",
        duration_sec=target_sec,
        tone=tone,
    )

    scenes = generated.get("scenes") or []
    hook = str(generated.get("hook") or (scenes[0].get("narration") if scenes else clean_topic))
    body_lines = [str(s.get("narration") or "") for s in scenes[1:-1] if s.get("narration")]
    cta = str(scenes[-1].get("narration") if len(scenes) > 1 else f"Follow for more deep dives on {clean_topic}.")
    full_body = "\n\n".join(body_lines) if body_lines else hook
    word_count = len((hook + " " + full_body + " " + cta).split())
    total_dur = int(sum(float(s.get("duration_sec") or 6.0) for s in scenes)) or target_sec

    facts = list(generated.get("facts") or generated.get("research_sources") or [])
    title_variants = list(generated.get("title_variants") or [])[:6]
    tags = list(generated.get("tags") or [])

    thumbnail_concepts = [
        {
            "headline": (hook[:28] + "...") if len(hook) > 28 else hook,
            "visual": scenes[0].get("visual_direction", f"Expressive close-up reaction exploring {clean_topic}") if scenes else clean_topic,
            "color_scheme": "High-contrast Amber & Deep Slate",
            "prompt": f"Cinematic 3D studio keyframe about {clean_topic}, expressive character reaction, rim lighting",
        },
        {
            "headline": title_variants[0][:30] if title_variants else clean_topic[:30],
            "visual": scenes[min(2, len(scenes) - 1)].get("visual_direction", clean_topic) if scenes else clean_topic,
            "color_scheme": "Electric Cyan & Charcoal",
            "prompt": f"Dramatic visual cutaway illustrating {clean_topic}, volumetric lighting, sharp focus",
        },
    ]

    from src.opuscar_engine import build_agent_execution_packs, compile_treatment

    treatment = compile_treatment(
        clean_topic,
        style_query=opuscar_style,
        mode=render_mode,
        duration_sec=float(total_dur),
        aspect_ratio="9:16" if video_type == "short" else "16:9",
    )
    packs = build_agent_execution_packs(treatment)

    return {
        "status": "completed",
        "topic": clean_topic,
        "video_type": video_type,
        "provider": generated.get("generation_backend", provider),
        "opuscar_treatment": treatment,
        "agent_packs": packs,
        "research_facts": facts,
        "research_sources": generated.get("research_sources", []),
        "script": {
            "hook": hook,
            "body": full_body,
            "cta": cta,
            "scenes": scenes,
            "estimated_duration_sec": total_dur,
            "word_count": word_count,
        },
        "title_variants": title_variants,
        "tags": tags,
        "thumbnail_concepts": thumbnail_concepts,
        "seo_score": max((_score_title_ctr(t) for t in title_variants), default=85),
        "created_at": datetime.now().isoformat(),
    }


def generate_seo_titles(topic: str, count: int = 6) -> List[Dict[str, Any]]:
    """Returns deterministically scored title variants grounded in topic research."""
    raw = research_topic_and_script(topic)["title_variants"][:count]
    return [
        {
            "title": t,
            "ctr_score": _score_title_ctr(t),
            "search_intent": "high_curiosity" if ("?" in t or "why" in t.lower() or "hidden" in t.lower()) else "educational",
            "character_count": len(t),
        }
        for t in raw
    ]
