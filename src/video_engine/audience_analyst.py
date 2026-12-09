"""Explainable Audience Intelligence Scoring & Real-Analytics Calibration Agent."""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from src.video_engine.concept_validator import find_concept_confusions, validate_concept_truth
from src.video_engine.director_state import get_director_state_store
from src.video_engine.schemas import StoryIntent, StructuredShotPlan


class ScoreAxis(BaseModel):
    score: float
    confidence: float
    evidence: str
    detected_problems: List[str] = Field(default_factory=list)
    recommended_corrections: List[str] = Field(default_factory=list)


class AudienceAnalysisReport(BaseModel):
    platform_profile: str = "youtube"
    production_quality_score: ScoreAxis
    story_coherence_score: ScoreAxis
    visual_relevance_score: ScoreAxis
    character_consistency_score: ScoreAxis
    audio_synchronization_score: ScoreAxis
    hook_strength_score: ScoreAxis
    retention_potential_score: ScoreAxis
    shareability_score: ScoreAxis
    audience_fit_score: ScoreAxis
    predicted_performance_score: ScoreAxis
    calibration_note: str
    alternative_hooks: List[str] = Field(default_factory=list)


def analyze_audience_appeal(
    *,
    intent: StoryIntent,
    shots: List[StructuredShotPlan],
    platform: str = "youtube",
    character_continuity_score: float = 0.85,
    audio_sync_passed: bool = True,
    duration_delta_sec: float = 0.0,
) -> AudienceAnalysisReport:
    """
    Computes strictly separated Technical Quality vs Audience Engagement predictions
    using observable hook clarity, duration-normalized watch expectation, and historical calibration.
    """
    truth = validate_concept_truth(intent)
    full_script = " ".join(s.narration for s in shots)
    confusions = find_concept_confusions(full_script, truth)
    n_shots = len(shots)
    total_dur = sum(max(1.0, s.duration_target) for s in shots)

    # 1. Story Coherence
    story_val = 9.1 if (n_shots >= 4 and not confusions) else (5.0 if not confusions else 2.2)
    story_probs = list(confusions)
    if n_shots < 4:
        story_probs.append("Fewer than 4 structured narrative beats.")
    story_axis = ScoreAxis(
        score=round(story_val, 2),
        confidence=0.88,
        evidence=f"{n_shots} connected shots, concept_truth={truth.concept_key}, confusions={len(confusions)}",
        detected_problems=story_probs,
        recommended_corrections=["Enforce concept truth rules and complete payoff arc."] if story_probs else [],
    )

    # 2. Visual Relevance
    keyframe_count = sum(1 for s in shots if s.keyframe_path)
    vis_val = 9.0 if keyframe_count == n_shots and n_shots > 0 else round(5.5 + 3.0 * (keyframe_count / max(1, n_shots)), 2)
    vis_axis = ScoreAxis(
        score=vis_val,
        confidence=0.82,
        evidence=f"{keyframe_count}/{n_shots} shots paired with environment/protagonist keyframes & explicit actions",
    )

    # 3. Character Consistency
    char_val = round(max(1.0, min(10.0, character_continuity_score * 10.0)), 2)
    char_axis = ScoreAxis(
        score=char_val,
        confidence=0.76,
        evidence=f"Measured inter-frame identity consistency score={character_continuity_score:.3f}",
        detected_problems=["Character appearance drifted below threshold"] if char_val < 4.5 else [],
    )

    # 4. Audio Sync
    aud_val = 9.5 if (audio_sync_passed and duration_delta_sec <= 0.25) else (7.0 if audio_sync_passed else 3.0)
    aud_axis = ScoreAxis(
        score=aud_val,
        confidence=0.95,
        evidence=f"Master timeline audio/video delta={duration_delta_sec:.3f}s (FFprobe contract)",
    )

    # 5. Production Quality (technical composite — independent of audience virality!)
    prod_val = round((story_val * 0.25 + vis_val * 0.30 + char_val * 0.20 + aud_val * 0.25), 2)
    prod_axis = ScoreAxis(
        score=prod_val,
        confidence=0.88,
        evidence="Technical execution quality across script coherence, keyframes, character lock, and AV sync.",
    )

    # 6. First-3s / First-5s Hook Strength & ECR signal
    hook = shots[0].narration if shots else ""
    hook_words = len(hook.split())
    first_shot_dur = shots[0].duration_target if shots else 5.0
    visual_hook_active = bool(shots and shots[0].character.action)
    hook_val = 8.4 if (6 <= hook_words <= 26 and first_shot_dur <= 6.5 and visual_hook_active) else 6.1
    hook_probs = []
    if hook_words > 28:
        hook_probs.append("Opening sentence exceeds ~6s spoken duration; may slow 5-second engagement continuation.")
    hook_axis = ScoreAxis(
        score=hook_val,
        confidence=0.68,
        evidence=f"Opening hook={hook_words} words ({first_shot_dur:.1f}s) paired with visual action '{shots[0].character.action[:40] if shots else ''}'",
        detected_problems=hook_probs,
        recommended_corrections=["Tighten opening line under 20 words with immediate visual change."] if hook_probs else [],
    )

    # 7. Duration-normalized Retention Potential (longer videos naturally have lower raw completion %)
    ideal_dur = 45.0 if "short" in platform or "reel" in platform or intent.aspect_ratio == "9:16" else 180.0
    dur_penalty = min(1.8, abs(math.log2(max(8.0, total_dur) / ideal_dur)) * 0.65)
    ret_val = round(max(3.5, min(9.2, 8.6 - dur_penalty + (0.4 if n_shots >= 4 else -0.8))), 2)
    ret_axis = ScoreAxis(
        score=ret_val,
        confidence=0.62,
        evidence=f"Duration-normalized pacing estimate across {n_shots} camera shifts over {total_dur:.1f}s ({platform}).",
    )

    # 8. Shareability & Audience Fit
    share_val = round(7.8 if intent.story_format in ("what_if_narrative", "cinematic_story") else 7.2, 2)
    share_axis = ScoreAxis(score=share_val, confidence=0.58, evidence=f"Format={intent.story_format}, premise novelty={intent.core_concept}")
    fit_axis = ScoreAxis(score=round((hook_val + ret_val) / 2.0, 2), confidence=0.64, evidence=f"Aspect={intent.aspect_ratio}, Style={intent.visual_style}")

    # 9. Calibrate with real analytics outcomes when available (separate exposure vs content!)
    store = get_director_state_store()
    outcomes = store.list_outcomes(platform=platform, limit=25)
    cal_note = "Content-only heuristic estimate (uncertainty remains high until real publishing analytics arrive; high quality != guaranteed virality)."
    cal_offset = 0.0
    if outcomes:
        valid_comp = [o["completion_rate"] for o in outcomes if o.get("impressions", 0) >= 100 and o.get("completion_rate", 0) > 0]
        if valid_comp:
            mean_comp = sum(valid_comp) / len(valid_comp)
            cal_offset = round((mean_comp - 0.45) * 1.5, 2)
            cal_note = f"Calibrated against {len(valid_comp)} real {platform} outcome(s) (mean completion={mean_comp:.1%}); content vs exposure separated."

    pred_val = round(max(1.0, min(9.8, (hook_val * 0.35 + ret_val * 0.35 + share_val * 0.15 + story_val * 0.15) + cal_offset)), 2)
    pred_axis = ScoreAxis(
        score=pred_val,
        confidence=0.60 if not outcomes else 0.74,
        evidence=cal_note,
    )

    alt_hooks = [
        f"What happens the exact second {intent.clean_topic[:50]} starts affecting people around you?",
        f"Look closely at the first physical clue when {intent.clean_topic[:48]} begins.",
    ]

    return AudienceAnalysisReport(
        platform_profile=platform,
        production_quality_score=prod_axis,
        story_coherence_score=story_axis,
        visual_relevance_score=vis_axis,
        character_consistency_score=char_axis,
        audio_synchronization_score=aud_axis,
        hook_strength_score=hook_axis,
        retention_potential_score=ret_axis,
        shareability_score=share_axis,
        audience_fit_score=fit_axis,
        predicted_performance_score=pred_axis,
        calibration_note=cal_note,
        alternative_hooks=alt_hooks,
    )


def get_learning_recommendations(platform: str = "youtube") -> Dict[str, Any]:
    """Derives empirical duration/style weights from real recorded outcomes (exposure-aware)."""
    store = get_director_state_store()
    rows = store.list_outcomes(platform=platform, limit=100)
    eligible = [r for r in rows if int(r.get("impressions") or 0) >= 50]
    if not eligible:
        return {
            "platform": platform,
            "sample_size": 0,
            "recommendation": "Insufficient verified impression samples (>=50); keep exploring diverse hooks & 25-60s pacing.",
        }
    best = max(eligible, key=lambda r: float(r.get("completion_rate") or 0.0) * 0.6 + (float(r.get("shares") or 0) / max(1, int(r.get("views") or 1))) * 0.4)
    return {
        "platform": platform,
        "sample_size": len(eligible),
        "top_performing_style": best["visual_style"],
        "recommended_duration_sec": best["duration_sec"],
        "observed_completion_rate": best["completion_rate"],
        "note": "Derived strictly from exposure-filtered analytics; correlation does not prove sole causation.",
    }
