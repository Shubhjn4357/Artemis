"""
Unit Tests for Intel Iris Xe Hardware Acceleration Module.
Verifies QSV detection, DirectML provider availability, and fallback execution.
"""

import unittest
from pathlib import Path
from utils.hw_accel import (
    detect_hw_accel,
    get_video_encoder_args,
    run_ffmpeg_with_qsv_fallback,
    test_qsv_encoder as check_qsv_fn,
    test_directml_provider as check_dml_fn,
    QSV_ENCODER_ARGS,
    CPU_ENCODER_ARGS
)
from src.config import FFMPEG_BIN, WORKSPACE_DIR


class TestHardwareAcceleration(unittest.TestCase):
    """Test suite for Intel Iris Xe QSV and DirectML acceleration."""

    def test_detection_structure(self):
        """Verifies detect_hw_accel returns complete hardware profile."""
        info = detect_hw_accel()
        self.assertIn("qsv_available", info)
        self.assertIn("directml_available", info)
        self.assertIn("active_encoder", info)
        self.assertIn("encoder_args", info)
        self.assertIsInstance(info["qsv_available"], bool)
        self.assertIsInstance(info["directml_available"], bool)

    def test_directml_available_on_windows(self):
        """Verifies onnxruntime-directml is loaded and exposes DmlExecutionProvider."""
        has_dml = check_dml_fn()
        self.assertTrue(has_dml, "DirectML execution provider should be active.")

    def test_qsv_encoder_test(self):
        """Verifies test_qsv_encoder executes cleanly."""
        has_qsv = check_qsv_fn()
        self.assertTrue(has_qsv, "Intel Quick Sync Video (h264_qsv) should be active.")

    def test_get_video_encoder_args(self):
        """Verifies encoder args selection and fallback flags."""
        args_prefer = get_video_encoder_args(prefer_qsv=True)
        self.assertEqual(args_prefer, QSV_ENCODER_ARGS)

        args_cpu = get_video_encoder_args(prefer_qsv=False)
        self.assertEqual(args_cpu, CPU_ENCODER_ARGS)

    def test_run_ffmpeg_with_qsv_fallback(self):
        """Verifies 1-frame dummy transcode completes with QSV or CPU fallback."""
        out_test = WORKSPACE_DIR / "test_hw_dummy.mp4"
        out_test.parent.mkdir(parents=True, exist_ok=True)

        def build_cmd(enc_args: list[str]) -> list[str]:
            return [
                str(FFMPEG_BIN), "-y",
                "-f", "lavfi",
                "-i", "color=c=black:s=640x360:d=0.1",
                *enc_args,
                "-f", "mp4",
                str(out_test)
            ]

        res = run_ffmpeg_with_qsv_fallback(build_cmd, desc="unit test dummy encode")
        self.assertEqual(res.returncode, 0)
        self.assertTrue(out_test.exists())
        self.assertGreater(out_test.stat().st_size, 100)
        out_test.unlink(missing_ok=True)


if __name__ == "__main__":
    unittest.main()
