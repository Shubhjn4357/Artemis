"""
Unit tests for the upgraded ASS subtitle styler and template engine.
"""

from pathlib import Path
import pytest
from src.caption_templates import (
    get_template,
    hex_to_ass_color,
    get_scaled_font_size,
    CAPTION_TEMPLATES,
)
from src.subtitle_styler import build_ass_subtitles


def test_template_loading():
    assert "hormozi" in CAPTION_TEMPLATES
    assert "mrbeast" in CAPTION_TEMPLATES
    assert "neon" in CAPTION_TEMPLATES
    assert "tiktok" in CAPTION_TEMPLATES

    hormozi = get_template("hormozi")
    assert hormozi["word_box"] is True
    assert hormozi["uppercase"] is True


def test_hex_to_ass_color():
    # #FFFFFF -> &H00FFFFFF&
    assert hex_to_ass_color("#FFFFFF") == "&H00FFFFFF&"
    # #00FF66 (R=00, G=FF, B=66) in ASS is &H0066FF00&
    assert hex_to_ass_color("#00FF66") == "&H0066FF00&"
    # With 50% alpha: #00000080 -> ASS alpha = 255 - 128 = 127 = 0x7F
    assert hex_to_ass_color("#00000080") == "&H7F000000&"


def test_font_size_scaling():
    # Base 32pt at 560px width
    # At 1080px width, scale should be 1080 / 560 =~ 1.928 -> ~62px
    scaled = get_scaled_font_size(32, 1080)
    assert 60 <= scaled <= 64


def test_build_ass_hormozi(tmp_path):
    sample_data = {
        "words": [
            {"word": "This", "start": 0.0, "end": 0.3},
            {"word": "is", "start": 0.3, "end": 0.5},
            {"word": "a", "start": 0.5, "end": 0.7},
            {"word": "secret", "start": 0.7, "end": 1.1}, # Power word + emoji 🤫
        ]
    }
    out_file = tmp_path / "test_hormozi.ass"
    result = build_ass_subtitles(sample_data, style_name="hormozi", output_ass=out_file)
    assert result.exists()

    content = out_file.read_text(encoding="utf-8")
    # Verify uppercase
    assert "THIS" in content
    # Verify pill box tags
    assert "\\bord" in content
    assert "\\3c" in content


def test_build_ass_neon_glow(tmp_path):
    sample_data = {
        "words": [
            {"word": "Cyberpunk", "start": 0.0, "end": 0.5},
            {"word": "future", "start": 0.5, "end": 1.0},
        ]
    }
    out_file = tmp_path / "test_neon.ass"
    result = build_ass_subtitles(sample_data, style_name="neon", output_ass=out_file)
    assert result.exists()
    content = out_file.read_text(encoding="utf-8")
    assert "\\blur3" in content


def test_build_ass_with_hook_title(tmp_path):
    sample_data = {
        "words": [
            {"word": "Welcome", "start": 0.0, "end": 0.5},
            {"word": "everyone", "start": 0.5, "end": 1.0},
        ]
    }
    out_file = tmp_path / "test_hook.ass"
    result = build_ass_subtitles(
        sample_data,
        style_name="hormozi",
        output_ass=out_file,
        hook_title="HOW HE MADE $1M IN 30 DAYS",
        hook_duration=3.5,
    )
    assert result.exists()
    content = out_file.read_text(encoding="utf-8")
    # Verify Hook style is created
    assert "Style: Hook" in content
    # Verify Dialogue event for Hook with top alignment and fade
    assert "\\fad(150,250)" in content
    assert "HOW" in content
    assert "$1M" in content
    assert "DAYS" in content
