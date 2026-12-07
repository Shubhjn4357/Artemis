"""
Unit Tests for Expanded Caption Presets and Story Animation Engine.
"""

from pathlib import Path
import pytest
from src.caption_templates import CAPTION_TEMPLATES, get_template
from src.viral.story_animation_engine import StoryAnimationEngine


def test_caption_presets_catalog():
    expected_styles = [
        "default", "hormozi", "mrbeast", "minimal", "tiktok", "neon", "podcast",
        "ali_abdaal", "vox_explainer", "cyberpunk", "karaoke_bouncy", "devin_jatho", "behind_speaker"
    ]
    for style in expected_styles:
        assert style in CAPTION_TEMPLATES, f"Missing style {style}"
        tmpl = get_template(style)
        assert "font_family" in tmpl
        assert "font_size" in tmpl
        assert tmpl["font_size"] > 0


def test_story_animation_engine_detection():
    engine = StoryAnimationEngine()
    narrative_transcript = {
        "segments": [
            {"start": 0.0, "end": 3.0, "text": "Let me tell you a crazy true story"},
            {"start": 3.5, "end": 7.0, "text": "Five years ago we had zero users"},
        ]
    }
    is_story, moments = engine.detect_story_arc(narrative_transcript)
    assert is_story is True
    assert len(moments) >= 1
    assert moments[0]["keyword"] in ["story", "years ago"]


def test_story_animation_card_generation(tmp_path):
    engine = StoryAnimationEngine()
    card_path = tmp_path / "story_test.png"
    engine.ensure_story_visual_card(
        headline="THE SECRET OF SUCCESS",
        subtitle="How to build viral products",
        output_path=card_path,
        width=540,
        height=480,
    )
    assert card_path.exists()
    assert card_path.stat().st_size > 1000
