"""
Unit Tests for Transition Library & FFmpeg xfade synthesis.
"""

import pytest
from src.viral.transition_engine import (
    TRANSITION_PRESETS,
    build_two_clip_xfade_filter,
    get_transition_config,
    list_transition_library,
)


def test_transition_library_coverage():
    catalog = list_transition_library()
    assert len(catalog) == 12
    ids = [t["id"] for t in catalog]
    expected = [
        "cut", "crossfade", "dip_to_black", "dip_to_white",
        "zoom_in", "zoom_out", "glitch", "whip_left",
        "whip_right", "slide_up", "wipe_left", "spin"
    ]
    for exp in expected:
        assert exp in ids


def test_transition_config_retrieval():
    cfg = get_transition_config("glitch")
    assert cfg["name"] == "Digital Glitch"
    assert cfg["xfade_filter"] == "pixelize"

    fallback = get_transition_config("unknown_transition_xyz")
    assert fallback["id"] == "cut"


def test_build_two_clip_xfade_filter():
    # Hard cut
    filt_cut, dur_cut = build_two_clip_xfade_filter(10.0, "cut", 0.0)
    assert dur_cut == 0.0
    assert "concat" in filt_cut

    # Smooth crossfade
    filt_fade, dur_fade = build_two_clip_xfade_filter(10.0, "crossfade", 0.35)
    assert dur_fade == 0.35
    assert "xfade=transition=fade" in filt_fade
    assert "offset=9.65" in filt_fade
