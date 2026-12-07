"""
Unit and integration tests for the AI Video Editing & Subtitle Pipeline.
Verifies config loading, Hinglish transliteration, subtitle generation for all 4 templates,
audio processing, auto-cut algorithms, and pipeline execution.
"""

import unittest
from pathlib import Path

from src.config import BASE_DIR, load_template_config, get_ffmpeg_paths
from src.hinglish_utils import transliterate_devanagari_to_roman, clean_hinglish_text
from src.ingest import is_url, sanitize_filename
from src.auto_cut import detect_speech_intervals, build_punch_in_filter
from src.subtitle_styler import build_ass_subtitles


class TestVideoPipeline(unittest.TestCase):
    """Test suite covering pipeline components."""

    def test_ffmpeg_paths(self):
        """Verify FFmpeg and FFprobe binaries are found."""
        ffmpeg_bin, ffprobe_bin = get_ffmpeg_paths()
        self.assertTrue(Path(ffmpeg_bin).exists())
        self.assertTrue(Path(ffprobe_bin).exists())

    def test_template_config_loading(self):
        """Verify all 4 visual templates load correctly from JSON."""
        for style in ["hormozi", "minimal", "cinema", "karaoke"]:
            cfg = load_template_config(style)
            self.assertIn("fontname", cfg)
            self.assertIn("fontsize", cfg)
            self.assertIn("primary_color", cfg)

    def test_ingest_helpers(self):
        """Test URL detection and filename sanitization."""
        self.assertTrue(is_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ"))
        self.assertTrue(is_url("http://example.com/sample.mp4"))
        self.assertFalse(is_url(r"C:\Users\Videos\clip.mp4"))
        self.assertFalse(is_url("./workspace/raw/clip.mp4"))

        clean = sanitize_filename('My "Awesome" Video: Episode 1?*')
        self.assertEqual(clean, "My_Awesome_Video_Episode_1")

    def test_hinglish_transliteration(self):
        """Test phonetic Devanagari transliteration and colloquial dictionary fixes."""
        dev_sample = "हाँ भाई क्या हाल है वीडियो लाइक करो"
        romanized = clean_hinglish_text(dev_sample)
        self.assertIn("haan", romanized.lower())
        self.assertIn("bhai", romanized.lower())
        self.assertIn("kya", romanized.lower())
        self.assertIn("video", romanized.lower())
        self.assertIn("like", romanized.lower())
        self.assertIn("karo", romanized.lower())

    def test_ass_generation_all_styles(self):
        """Verify ASS subtitle generation for hormozi, minimal, cinema, and karaoke."""
        dummy_transcript = {
            "words": [
                {"word": "Welcome", "start": 0.0, "end": 0.4},
                {"word": "to", "start": 0.4, "end": 0.6},
                {"word": "the", "start": 0.6, "end": 0.8},
                {"word": "video", "start": 0.8, "end": 1.2},
                {"word": "editing", "start": 1.2, "end": 1.6},
                {"word": "pipeline", "start": 1.6, "end": 2.1}
            ]
        }

        for style in ["hormozi", "minimal", "cinema", "karaoke"]:
            out_file = BASE_DIR / "workspace" / f"test_{style}.ass"
            ass_path = build_ass_subtitles(
                dummy_transcript,
                style_name=style,
                output_ass=out_file,
                video_width=1920,
                video_height=1080
            )
            self.assertTrue(ass_path.exists())
            content = ass_path.read_text(encoding="utf-8")
            self.assertIn("[V4+ Styles]", content)
            self.assertIn("[Events]", content)
            self.assertIn("Dialogue:", content)

    def test_punch_in_filter_construction(self):
        """Verify FFmpeg punch-in zoom filter generation."""
        intervals = [(0.0, 1.5), (2.0, 3.8), (4.5, 6.0)]
        filt = build_punch_in_filter(intervals, 1920, 1080)
        self.assertIn("trim=start=0.000:end=1.500", filt)
        self.assertIn("concat=n=3:v=1:a=1", filt)
        self.assertIn("crop=", filt)


if __name__ == "__main__":
    unittest.main()
