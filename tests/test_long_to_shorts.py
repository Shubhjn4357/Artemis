"""
Unit Tests for Long-Form Video to Viral Shorts Pack Orchestrator.
Tests candidate windowing, multi-signal scoring, NMS moment selection,
and upload plan generation.
"""

import unittest
from pathlib import Path
import numpy as np
import soundfile as sf

from src.viral.shorts_scorer import (
    find_candidate_windows,
    score_hook_strength,
    score_vocal_energy,
    score_narrative_payoff,
    score_candidate_windows,
    select_top_moments_nms
)
from src.viral.v00_long_to_shorts import generate_upload_plan


class TestLongToShorts(unittest.TestCase):
    """Test suite for 00_long_to_shorts candidate scoring and planning."""

    def setUp(self):
        self.test_audio_path = Path("workspace/test_scorer_audio.wav")
        self.test_audio_path.parent.mkdir(parents=True, exist_ok=True)
        # Create a 60-second 16kHz test WAV
        sr = 16000
        t = np.linspace(0, 60, sr * 60, endpoint=False)
        # Varying energy signal
        samples = (0.2 * np.sin(2 * np.pi * 440 * t) * (1.0 + 0.5 * np.sin(2 * np.pi * 0.5 * t))).astype(np.float32)
        sf.write(str(self.test_audio_path), samples, sr)

    def tearDown(self):
        if self.test_audio_path.exists():
            self.test_audio_path.unlink(missing_ok=True)

    def test_find_candidate_windows(self):
        """Verifies candidate windows snap to sentence boundaries within 45s-60s."""
        # 10 segments of 10s each = 100s total
        segments = [
            {"start": i * 10.0, "end": (i + 1) * 10.0, "text": f"Sentence number {i}."}
            for i in range(10)
        ]
        candidates = find_candidate_windows(segments, target_duration=50.0, min_duration=45.0, max_duration=60.0)
        self.assertGreater(len(candidates), 0)
        for c in candidates:
            self.assertGreaterEqual(c["duration"], 45.0)
            self.assertLessEqual(c["duration"], 60.0)
            self.assertEqual(c["start"] % 10.0, 0.0)
            self.assertEqual(c["end"] % 10.0, 0.0)

    def test_hook_scoring_triggers(self):
        """Verifies viral triggers and curiosity gaps yield significantly higher scores."""
        strong_hook = "The secret mistake nobody tells you about building an audience."
        weak_hook = "Yesterday I was sitting at my desk looking at some files."

        strong_score = score_hook_strength(strong_hook)
        weak_score = score_hook_strength(weak_hook)

        self.assertGreater(strong_score, weak_score)
        self.assertGreaterEqual(strong_score, 70.0)
        self.assertLessEqual(weak_score, 45.0)

    def test_narrative_payoff_scoring(self):
        """Verifies resolving conclusions score higher than trailing transitions."""
        resolving_end = "Therefore, remember to always test your assumptions first."
        dangling_end = "And then we decided to talk about something else, but"

        res_score = score_narrative_payoff(resolving_end)
        dang_score = score_narrative_payoff(dangling_end)

        self.assertGreater(res_score, dang_score)
        self.assertGreaterEqual(res_score, 75.0)
        self.assertLessEqual(dang_score, 40.0)

    def test_vocal_energy_scoring(self):
        """Verifies speaking rate and RMS variance scoring."""
        # Optimal speaking rate: 135-175 WPM
        score_opt = score_vocal_energy(self.test_audio_path, 0.0, 50.0, word_count=125, duration=50.0)
        # Slow monotone rate: <100 WPM
        score_slow = score_vocal_energy(self.test_audio_path, 0.0, 50.0, word_count=50, duration=50.0)

        self.assertGreater(score_opt, score_slow)
        self.assertGreaterEqual(score_opt, 70.0)

    def test_nms_non_overlap(self):
        """Verifies Non-Maximum Suppression enforces >= 60-second spacing between clips."""
        candidates = [
            {"start": 10.0, "end": 65.0, "duration": 55.0, "viral_score": 92.0, "text": "Top viral moment."},
            {"start": 20.0, "end": 75.0, "duration": 55.0, "viral_score": 88.0, "text": "Overlapping moment."},
            {"start": 120.0, "end": 175.0, "duration": 55.0, "viral_score": 85.0, "text": "Second distinct moment."},
            {"start": 220.0, "end": 275.0, "duration": 55.0, "viral_score": 79.0, "text": "Third distinct moment."},
            {"start": 320.0, "end": 375.0, "duration": 55.0, "viral_score": 74.0, "text": "Fourth distinct moment."}
        ]

        selected = select_top_moments_nms(candidates, top_k=3, min_gap_seconds=60.0)
        self.assertEqual(len(selected), 3)
        # First selected should be start=10 (score 92)
        # start=20 should be suppressed because abs(20-10) < 60
        starts = [s["start"] for s in selected]
        self.assertIn(10.0, starts)
        self.assertNotIn(20.0, starts)
        self.assertIn(120.0, starts)
        self.assertIn(220.0, starts)

    def test_generate_upload_plan(self):
        """Verifies UPLOAD_PLAN.md creation with tables and hashtags."""
        pack_dir = Path("workspace/test_pack")
        pack_dir.mkdir(parents=True, exist_ok=True)
        shorts_meta = [
            {
                "index": 1,
                "video_filename": "short_01_viral.mp4",
                "cover_filename": "short_01_cover.jpg",
                "start": 15.0,
                "end": 72.0,
                "duration": 57.0,
                "viral_score": 89.5,
                "hook_score": 92.0,
                "energy_score": 85.0,
                "payoff_score": 90.0,
                "suggested_title": "The Real Secret Nobody Told You",
                "text": "The secret mistake nobody tells you about creator growth."
            }
        ]
        plan_path = generate_upload_plan(shorts_meta, pack_dir, "test_podcast")
        self.assertTrue(plan_path.exists())
        content = plan_path.read_text(encoding="utf-8")
        self.assertIn("Viral Shorts Upload Plan", content)
        self.assertIn("short_01_viral.mp4", content)
        self.assertIn("89.5/100", content)
        self.assertIn("#Shorts", content)
        # Cleanup
        plan_path.unlink(missing_ok=True)
        pack_dir.rmdir()


if __name__ == "__main__":
    unittest.main()
