"""
Unit Tests for Spatial AI Analysis & Gesture-Meme Placement Engines.
"""

from pathlib import Path
import numpy as np
import pytest

from src.viral.spatial_ai_analyzer import SpatialAIAnalyzer
from src.viral.gesture_meme_placer import GestureMemePlacer


def test_spatial_analyzer_density_and_empty_space():
    analyzer = SpatialAIAnalyzer(stride=2)
    occupancies = {"top_left": 150.0, "top_right": 40.0, "top_center": 80.0}
    best = analyzer._resolve_best_empty_space(occupancies, samples=10)
    assert best == "top_right"


def test_spatial_analyzer_consolidate_pointing():
    analyzer = SpatialAIAnalyzer()
    raw_events = [
        {"timestamp": 1.0, "gesture": "pointing_top_right", "target_quadrant": "top_right"},
        {"timestamp": 1.2, "gesture": "pointing_top_right", "target_quadrant": "top_right"},
        {"timestamp": 4.5, "gesture": "pointing_top_left", "target_quadrant": "top_left"},
    ]
    consolidated = analyzer._consolidate_pointing_events(raw_events, min_gap_sec=2.0)
    assert len(consolidated) == 2
    assert consolidated[0]["timestamp"] == 1.0
    assert consolidated[1]["timestamp"] == 4.5


def test_depth_matting_mask_generation():
    analyzer = SpatialAIAnalyzer()
    # Dummy frame 640x360 with skin tone patch
    frame = np.full((640, 360, 3), 40, dtype=np.uint8)
    # Paint simulated face in center
    frame[150:350, 120:240] = [120, 160, 220] # BGR skin tone

    mask = analyzer.generate_depth_matting_mask(frame)
    assert mask.shape == (640, 360)
    assert mask.dtype == np.uint8
    # Center region should have positive foreground weight
    assert np.mean(mask[200:300, 140:220]) > 0


def test_gesture_meme_placer_alignment():
    placer = GestureMemePlacer()
    transcript = {
        "segments": [
            {"start": 1.0, "end": 4.0, "text": "Look at this huge secret hack nobody knows"},
            {"start": 6.0, "end": 9.0, "text": "Then this huge disaster happened and ruined it"},
        ]
    }
    dummy_video = Path("nonexistent.mp4")
    # Mock analyzer fallback
    placements = placer.plan_gesture_aligned_placements(dummy_video, transcript, target_count=2)
    assert len(placements) == 2
    assert placements[0]["start"] == 1.0
    assert placements[0]["template"] in ["rollsafe", "fine", "drake"]
    assert "x_norm" in placements[0]
    assert "y_norm" in placements[0]
