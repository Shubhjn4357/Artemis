"""
Unit Tests for Smart Auto-Reframe Engine (Stage 03b).
Verifies dead-zone gating, zero-phase EMA gimbal smoothing, scene-cut resets,
model integrity, and aspect bypass logic.
"""

import unittest
from pathlib import Path
from unittest.mock import patch

from src.viral.v03b_auto_reframe import (
    smooth_gimbal_trajectory,
    ensure_face_model,
    execute_auto_reframe,
    BLAZE_MODEL_PATH
)


class TestAutoReframe(unittest.TestCase):
    """Test suite for Auto-Reframe trajectory smoothing and controls."""

    def test_ensure_face_model(self):
        """Verifies BlazeFace model file exists and has non-trivial size (~230KB)."""
        model_path = ensure_face_model()
        self.assertTrue(model_path.exists())
        self.assertGreater(model_path.stat().st_size, 200_000)

    def test_dead_zone_gating(self):
        """Verifies micro-movements under 4% width are filtered out by dead-zone."""
        src_w = 1920
        dead_zone_px = 0.04 * src_w  # 76.8 px
        initial_cx = 960.0

        # Small perturbations < 76.8px
        raw_centers = [initial_cx, initial_cx + 20.0, initial_cx - 15.0, initial_cx + 30.0]
        scene_cuts = [False, False, False, False]

        smoothed = smooth_gimbal_trajectory(raw_centers, scene_cuts, src_w, alpha=0.12)
        self.assertEqual(len(smoothed), len(raw_centers))
        # All points should remain locked to initial_cx since jitter < 4%
        for val in smoothed:
            self.assertAlmostEqual(val, initial_cx, places=1)

    def test_trajectory_large_movement_tracking(self):
        """Verifies large movements exceeding 4% are tracked and smoothly interpolated."""
        src_w = 1920
        raw_centers = [500.0, 500.0, 1200.0, 1200.0, 1200.0]
        scene_cuts = [False, False, False, False, False]

        smoothed = smooth_gimbal_trajectory(raw_centers, scene_cuts, src_w, alpha=0.3)
        self.assertEqual(len(smoothed), 5)
        # Smoothing should gradually transition from 500 toward 1200
        self.assertGreater(smoothed[2], 500.0)
        self.assertLess(smoothed[2], 1200.0)
        self.assertGreater(smoothed[3], smoothed[2])

    def test_scene_cut_instant_reset(self):
        """Verifies scene cuts instantly snap without bleeding across shots."""
        src_w = 1920
        raw_centers = [400.0, 400.0, 1500.0, 1500.0]
        # Hard cut at index 2
        scene_cuts = [False, False, True, False]

        smoothed = smooth_gimbal_trajectory(raw_centers, scene_cuts, src_w, alpha=0.12)
        self.assertEqual(len(smoothed), 4)
        # Pre-cut should be around 400, post-cut should snap to 1500
        self.assertAlmostEqual(smoothed[0], 400.0, places=1)
        self.assertAlmostEqual(smoothed[1], 400.0, places=1)
        self.assertAlmostEqual(smoothed[2], 1500.0, places=1)
        self.assertAlmostEqual(smoothed[3], 1500.0, places=1)

    def test_execute_auto_reframe_bypass_16_9(self):
        """Verifies reframe is bypassed if aspect is 16:9."""
        dummy_path = Path("workspace/dummy.mp4")
        with patch("src.viral.v03b_auto_reframe.get_video_dimensions", return_value=(1920, 1080)):
            res_path, was_reframed = execute_auto_reframe(dummy_path, aspect="16:9")
            self.assertFalse(was_reframed)
            self.assertEqual(res_path, dummy_path)

    def test_execute_auto_reframe_bypass_already_vertical(self):
        """Verifies reframe is bypassed if video is already vertical (1080x1920) in auto mode."""
        dummy_path = Path("workspace/dummy_vert.mp4")
        with patch("src.viral.v03b_auto_reframe.get_video_dimensions", return_value=(1080, 1920)):
            res_path, was_reframed = execute_auto_reframe(dummy_path, aspect="auto")
            self.assertFalse(was_reframed)
            self.assertEqual(res_path, dummy_path)

    @patch("src.viral.v03b_auto_reframe.reframe_split_gameplay")
    def test_execute_auto_reframe_split_gameplay_dispatch(self, mock_split):
        """Verifies split_gameplay mode correctly calls reframe_split_gameplay."""
        dummy_path = Path("workspace/dummy_h.mp4")
        out_target = Path("workspace/out_gameplay.mp4")
        mock_split.return_value = out_target

        with patch("src.viral.v03b_auto_reframe.get_video_dimensions", return_value=(1920, 1080)):
            res_path, was_reframed = execute_auto_reframe(
                dummy_path,
                aspect="9:16",
                reframe_mode="split_gameplay",
                output_path=out_target,
                gameplay_theme="subway"
            )
            self.assertTrue(was_reframed)
            self.assertEqual(res_path, out_target)
            mock_split.assert_called_once_with(dummy_path, out_target, 1920, 1080, "subway")


if __name__ == "__main__":
    unittest.main()
