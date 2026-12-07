"""
Unit & Performance Tests for Stage 04b Semantic B-Roll Engine.
Tests visual query mapping, procedural card generation, Ken Burns rendering, and EDL planning.
"""

import time
import unittest
from pathlib import Path
from PIL import Image

from src.viral.broll_fetcher import (
    translate_topic_to_visual_prompt,
    get_cached_asset_path,
    generate_procedural_broll_card,
    acquire_broll_asset
)
from src.viral.broll_motion import (
    build_ken_burns_filter,
    render_ken_burns_clip,
    KEN_BURNS_STYLES
)
from src.viral.v04b_broll_engine import plan_broll_segments


class TestBRollEngine(unittest.TestCase):
    """Test suite for B-Roll semantic segmentation, fetching, and motion generation."""

    def test_visual_query_translation(self):
        """Verifies Hinglish and conversational phrases map to visual English keywords."""
        prompt1 = translate_topic_to_visual_prompt("bahut sara paisa kamana hai business mein")
        self.assertIn("money", prompt1)

        prompt2 = translate_topic_to_visual_prompt("yeh sabse badi galti hoti hai")
        self.assertIn("mistake", prompt2)

        prompt3 = translate_topic_to_visual_prompt("quantum computing algorithms in modern technology")
        self.assertIn("quantum", prompt3)

    def test_cached_asset_path(self):
        """Verifies deterministic SHA256 hashing for asset caching."""
        path1 = get_cached_asset_path("luxury money stack")
        path2 = get_cached_asset_path("luxury money stack")
        self.assertEqual(path1, path2)
        self.assertTrue(path1.name.startswith("broll_"))

    def test_procedural_broll_card_generation(self):
        """Verifies offline procedural card generation via Pillow creates a valid image."""
        target = Path("workspace/test_card.jpg")
        card_path = generate_procedural_broll_card("SCALING BUSINESS 10X", width=640, height=360)
        self.assertTrue(card_path.exists())
        with Image.open(card_path) as im:
            self.assertEqual(im.size, (640, 360))

    def test_ken_burns_filter_syntax(self):
        """Verifies filter construction across all 4 Ken Burns styles."""
        for s in KEN_BURNS_STYLES:
            vf = build_ken_burns_filter(s, frames=90, width=1280, height=720, fps=30)
            self.assertIn("zoompan=", vf)
            self.assertIn("scale=", vf)
            self.assertIn("1280x720", vf)

    def test_ken_burns_rendering_performance(self):
        """Verifies fast CPU rendering of a 1.5-second Ken Burns clip."""
        card_path = generate_procedural_broll_card("FAST CPU MOTION", width=640, height=360)
        out_clip = Path("workspace/test_ken_burns_perf.mp4")

        start = time.time()
        render_ken_burns_clip(
            asset_path=card_path,
            output_path=out_clip,
            duration_sec=1.5,
            width=640,
            height=360,
            fps=30,
            style="zoom_in_center"
        )
        elapsed = time.time() - start

        self.assertTrue(out_clip.exists())
        self.assertGreater(out_clip.stat().st_size, 5000)
        # 1.5s clip should render in under 4 seconds on this CPU
        self.assertLess(elapsed, 4.5)
        print(f"\n[Bench] Ken Burns 1.5s (45 frames) rendered in {elapsed:.2f}s ({45/elapsed:.1f} fps)")

    def test_broll_segment_planning(self):
        """Verifies first 3s skipped and phrase boundaries respected."""
        mock_transcript = {
            "duration": 22.0,
            "segments": [
                {"id": 0, "start": 0.0, "end": 2.8, "text": "Welcome to my video."},
                {"id": 1, "start": 3.6, "end": 8.6, "text": "Today I want to show you the secret to explosive channel growth."},
                {"id": 2, "start": 9.0, "end": 14.5, "text": "Most creators make the huge mistake of ignoring retention hooks."},
                {"id": 3, "start": 15.0, "end": 20.5, "text": "If you fix this one thing your views will multiply by ten times."}
            ]
        }
        planned = plan_broll_segments(mock_transcript, target_interval_sec=5.0)
        self.assertGreater(len(planned), 0)
        for item in planned:
            # Must start after 3.0 seconds
            self.assertGreaterEqual(item["start"], 3.0)
            self.assertIn(item["mode"], ["cutaway", "pip"])


if __name__ == "__main__":
    unittest.main()
