"""
Unit tests for AI user instruction interpretation, dialogue boundary preservation,
and social channel per-platform customization.
"""

from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient

from src.viral.ai_instruction_interpreter import (
    apply_instruction_preferences,
    interpret_user_editing_instructions,
)
from src.viral.shorts_scorer import find_candidate_windows, is_clean_dialogue_ending
from src.web_studio.server import app

client = TestClient(app)


def test_interpret_user_editing_instructions_heuristics():
    """Verifies heuristic NLP extraction for styles, topics, colors, and pacing."""
    prompt = "Make it fast and snappy, focus on revenue and marketing, use neon glow captions with green color and funny memes"
    prefs = interpret_user_editing_instructions(prompt)

    assert prefs["pacing"] == "fast"
    assert prefs["subtitle_style"] == "neon_glow"
    assert prefs["accent_color"] == "#00FF66"
    assert prefs["use_memes"] is True
    assert any("revenue" in t for t in prefs["target_topics"])


def test_apply_instruction_preferences_merging():
    """Verifies merging preferences into pipeline parameter dictionary."""
    prefs = {
        "subtitle_style": "minimal",
        "grade": "cinematic",
        "broll_mode": "stock",
        "use_memes": True,
        "custom_hook_headline": "THE SHOCKING TRUTH",
        "target_topics": ["artificial intelligence"],
        "accent_color": "#38BDF8",
    }
    base_params = {"style": "hormozi", "grade": "vibrant", "broll_mode": "hybrid"}
    merged = apply_instruction_preferences(prefs, base_params)

    assert merged["style"] == "minimal"
    assert merged["grade"] == "cinematic"
    assert merged["broll_mode"] == "stock"
    assert merged["use_memes"] is True
    assert merged["hook_title"] == "THE SHOCKING TRUTH"
    assert merged["hook_mode"] is True
    assert merged["target_topics"] == ["artificial intelligence"]


def test_is_clean_dialogue_ending_logic():
    """Verifies dialogue boundary checks avoid cutting mid-consonant or dangling words."""
    # Dangling conjunctions should fail
    bad_seg = {"text": "and then"}
    assert is_clean_dialogue_ending(bad_seg, None) is False

    comma_seg = {"text": "first of all,"}
    assert is_clean_dialogue_ending(comma_seg, None) is False

    # Terminal punctuation should pass
    good_seg = {"text": "That is how you master short form video."}
    assert is_clean_dialogue_ending(good_seg, None) is True

    # Natural speech pause > 0.3s should pass
    unpunctuated = {"text": "revenue reached high marks", "end": 10.0}
    next_s = {"text": "Moving to next topic", "start": 10.45}
    assert is_clean_dialogue_ending(unpunctuated, next_s) is True

    # No pause before next speech should fail
    continuous_next = {"text": "because we worked hard", "start": 10.08}
    assert is_clean_dialogue_ending(unpunctuated, continuous_next) is False


def test_find_candidate_windows_with_topic_boost():
    """Verifies candidate windowing prioritizes requested topics and respects sentence endings."""
    segments = [
        {"start": 0.0, "end": 15.0, "text": "Welcome to the show today."},
        {"start": 15.0, "end": 30.0, "text": "Let us talk about weather and ordinary things."},
        {"start": 30.0, "end": 60.0, "text": "Our artificial intelligence software revenue exploded this quarter!"},
        {"start": 60.0, "end": 75.0, "text": "And that concludes the main quarterly report."},
    ]
    candidates = find_candidate_windows(
        segments,
        target_duration=45.0,
        min_duration=30.0,
        max_duration=65.0,
        target_topics=["revenue", "artificial intelligence"],
    )

    assert len(candidates) >= 1
    ai_cand = next((c for c in candidates if "artificial intelligence" in c["text"]), None)
    assert ai_cand is not None
    assert ai_cand.get("topic_boost", 0.0) > 0.0


def test_social_connection_and_customization_endpoints():
    """Verifies connecting a handle and saving per-platform custom templates."""
    # 1. Connect TikTok account
    conn_resp = client.post("/api/social/connect", json={
        "platform": "tiktok",
        "account_name": "@viral_shorts_ninja",
        "auto_publish": True,
        "custom_title_template": "{title} (Wait for end)",
        "inherit_defaults": False,
    })
    assert conn_resp.status_code == 200
    conn_data = conn_resp.json()
    assert conn_data["status"] == "connected"
    cid = conn_data["connection"]["id"]

    # 2. Update customization via PUT
    cust_resp = client.put(f"/api/social/connections/{cid}/customize", json={
        "custom_title_template": "{title} #ViralShorts",
        "custom_caption_template": "{caption}\n\nFollow for more tips! 🚀",
        "custom_tags": ["fyp", "tiktokgrowth", "viral"],
        "privacy": "public",
        "inherit_defaults": False,
    })
    assert cust_resp.status_code == 200
    updated_conn = cust_resp.json()["connection"]
    assert updated_conn["custom_title_template"] == "{title} #ViralShorts"
    assert updated_conn["inherit_defaults"] is False
    assert "tiktokgrowth" in updated_conn["custom_tags"]


def test_task_create_with_optional_instructions():
    """Verifies POST /api/tasks/create accepts user editing instructions."""
    resp = client.post("/api/tasks/create", json={
        "source_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "reel_count": 3,
        "instructions": "Make it high energy with neon glow captions and focus on dancing",
    })
    assert resp.status_code == 200
    res_data = resp.json()
    assert res_data["status"] == "created"
    assert "task_id" in res_data
