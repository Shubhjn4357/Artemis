"""Tests for Kokoro TTS pipeline caching and warning-free synthesis in voice_synthesizer."""

from __future__ import annotations

import sys
import types
from pathlib import Path
from unittest.mock import patch

import numpy as np

from src.autopilot import voice_synthesizer


def test_kokoro_pipeline_cached_and_uses_explicit_repo_id(tmp_path: Path):
    init_calls: list[tuple[str, str | None]] = []

    class FakePipeline:
        def __init__(self, lang_code: str, repo_id: str | None = None):
            init_calls.append((lang_code, repo_id))
            self.lang_code = lang_code

        def __call__(self, text: str, voice: str, speed: float = 1.0):
            yield ("gs", "ps", np.zeros(2400, dtype=np.float32))

    fake_kokoro = types.ModuleType("kokoro")
    fake_kokoro.KPipeline = FakePipeline

    def fake_ffmpeg(cmd, **kwargs):
        out_path = Path(cmd[-1])
        out_path.write_bytes(b"RIFF" + b"\x00" * 2048)

        class Result:
            returncode = 0

        return Result()

    voice_synthesizer._KOKORO_PIPELINES.clear()
    try:
        with (
            patch.dict(sys.modules, {"kokoro": fake_kokoro}),
            patch("src.autopilot.voice_synthesizer.get_ffmpeg_paths", return_value=("ffmpeg", "ffprobe")),
            patch("src.autopilot.voice_synthesizer.subprocess.run", side_effect=fake_ffmpeg),
        ):
            out1 = tmp_path / "one.wav"
            out2 = tmp_path / "two.wav"
            out3 = tmp_path / "three.wav"

            assert voice_synthesizer._synthesize_kokoro("Hello world", "english", out1) is True
            assert voice_synthesizer._synthesize_kokoro("Second line", "english", out2) is True
            assert voice_synthesizer._synthesize_kokoro("Kya haal hai", "hinglish", out3) is True

            assert init_calls == [
                ("a", "hexgrad/Kokoro-82M"),
                ("h", "hexgrad/Kokoro-82M"),
            ]
            assert not out1.with_suffix(".kokoro.wav").exists()
            assert not out2.with_suffix(".kokoro.wav").exists()
            assert not out3.with_suffix(".kokoro.wav").exists()
    finally:
        voice_synthesizer._KOKORO_PIPELINES.clear()
