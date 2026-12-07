"""
Comprehensive Unit Tests for AI Viral Studio Pipeline.
Tests procedural audio synthesis, 3D LUT generation, viral hook scoring, and manifests.
"""

import unittest
from pathlib import Path
import numpy as np

from src.viral.sfx_generator import (
    synthesize_whoosh,
    synthesize_pop,
    synthesize_riser,
    synthesize_bass_drop,
    synthesize_ding,
    synthesize_camera_shutter,
    synthesize_lofi_beat,
)
from src.viral.lut_generator import generate_cube_lut, apply_color_transform
from src.viral.v03_viral_director import score_sentence_virality, analyze_viral_report
from src.viral.v05_motion_graphics import extract_semantic_overlay_events


class TestViralStudio(unittest.TestCase):
    """Test suite for Viral Studio audio, vision, and logic modules."""

    def test_sfx_synthesis(self):
        """Verifies each procedural SFX has valid audio samples."""
        whoosh = synthesize_whoosh(48000)
        self.assertGreater(len(whoosh), 0)
        self.assertFalse(np.all(whoosh == 0))

        pop = synthesize_pop(48000)
        self.assertGreater(len(pop), 0)

        riser = synthesize_riser(48000)
        self.assertGreater(len(riser), 0)

        bass = synthesize_bass_drop(48000)
        self.assertGreater(len(bass), 0)

        ding = synthesize_ding(48000)
        self.assertGreater(len(ding), 0)

        shutter = synthesize_camera_shutter(48000)
        self.assertGreater(len(shutter), 0)

    def test_lofi_beat_synthesis(self):
        """Verifies stereo lo-fi background beat generation."""
        lofi = synthesize_lofi_beat(sample_rate=48000, duration_seconds=2.0)
        self.assertEqual(lofi.ndim, 2)
        self.assertEqual(lofi.shape[1], 2)
        self.assertGreater(np.max(np.abs(lofi)), 0.05)

    def test_3d_lut_generation(self):
        """Verifies Adobe .cube format output and line count."""
        cube_text = generate_cube_lut(lut_size=17, style="teal_orange")
        self.assertIn("TITLE \"teal_orange\"", cube_text)
        self.assertIn("LUT_3D_SIZE 17", cube_text)
        lines = [line for line in cube_text.splitlines() if line and not line.startswith(("#", "TITLE", "LUT", "DOMAIN"))]
        self.assertEqual(len(lines), 17 ** 3)

    def test_viral_hook_scoring(self):
        """Verifies high scores for curiosity gaps and lower scores for plain sentences."""
        score_high = score_sentence_virality("The shocking secret nobody talks about that will 10x your sales!")
        score_low = score_sentence_virality("This is a simple text.")
        self.assertGreater(score_high, score_low)
        self.assertGreaterEqual(score_high, 60)

    def test_viral_report_structure(self):
        """Verifies viral report contains hook score, WPM, and suggested titles."""
        mock_transcript = {
            "duration": 10.0,
            "segments": [
                {"id": 0, "start": 0.0, "end": 4.0, "text": "Stop making this insane mistake right now!"},
                {"id": 1, "start": 4.5, "end": 8.0, "text": "Here is the 1 trick that saved 100% of my time."}
            ],
            "words": [{"word": "w"} for _ in range(25)]
        }
        report = analyze_viral_report(mock_transcript, duration_sec=10.0)
        self.assertIn("hook_strength_score", report)
        self.assertIn("pacing_wpm", report)
        self.assertGreater(len(report["suggested_titles"]), 0)

    def test_motion_graphics_event_extraction(self):
        """Verifies kinetic overlay events are created from transcript triggers."""
        mock_transcript = {
            "duration": 8.0,
            "segments": [
                {"id": 0, "start": 0.5, "end": 3.0, "text": "Welcome to the studio!"},
                {"id": 1, "start": 3.5, "end": 6.5, "text": "We grew by 250% in just 3 days."}
            ]
        }
        events = extract_semantic_overlay_events(mock_transcript, fps=30)
        self.assertGreater(len(events), 0)
        types = [e["type"] for e in events]
        self.assertIn("lower_third", types)
        self.assertIn("callout", types)

    def test_ctranslate2_model_map(self):
        """Verifies CTranslate2 int8 model mapping and language code assignments."""
        from src.transcribe import MODEL_MAP
        self.assertEqual(MODEL_MAP["hinglish"], ("MSpider3/whisper-hindi2hinglish-swift-ct2", "en"))
        self.assertEqual(MODEL_MAP["en"], ("Systran/faster-whisper-small", "en"))
        self.assertEqual(MODEL_MAP["hi"], ("collabora/faster-whisper-small-hindi", "hi"))
        self.assertEqual(MODEL_MAP["auto"], ("Systran/faster-whisper-small", None))


if __name__ == "__main__":
    unittest.main()
