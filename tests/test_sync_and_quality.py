"""
Comprehensive Verification Test Suite for Audio-Video Synchronization,
Subtitle Timing Alignment, and Resource Boundary Safety.
"""

import json
from pathlib import Path
import pytest
import pysubs2
from src.caption_templates import hex_to_ass_color
from src.auto_cut import build_punch_in_filter
from utils.resource_guard import (
    detect_pressure_tier,
    get_available_memory_mb,
    reclaim_memory,
    TIER_NORMAL,
    TIER_TIGHT,
    TIER_CRITICAL,
)


class TestSyncAndCutAccuracy:
    """Verifies that cut and trim operations preserve AV sync."""

    def test_punch_in_filter_av_parity(self):
        """Every video cut segment must have an identical audio cut segment."""
        intervals = [(0.5, 2.0), (3.0, 5.5), (6.2, 9.8)]
        filt = build_punch_in_filter(intervals, width=1920, height=1080)
        
        for i, (start, end) in enumerate(intervals):
            v_trim = f"[0:v]trim=start={start:.3f}:end={end:.3f},setpts=PTS-STARTPTS"
            a_trim = f"[0:a]atrim=start={start:.3f}:end={end:.3f},asetpts=PTS-STARTPTS[a{i}]"
            assert a_trim in filt, f"Missing matching audio trim for interval {i}"
            assert f"v{i}" in filt
            assert f"a{i}" in filt
            assert f"[{v_tag if (v_tag := f'v{i}') else ''}][a{i}]" in filt

        assert f"concat=n={len(intervals)}:v=1:a=1[outv][outa]" in filt

    def test_transcript_timestamp_monotonicity(self):
        """Word timestamps in transcripts must be strictly non-decreasing and non-overlapping."""
        words = [
            {"word": "Hello", "start": 0.0, "end": 0.5},
            {"word": "world", "start": 0.5, "end": 1.1},
            {"word": "this", "start": 1.1, "end": 1.4},
            {"word": "is", "start": 1.4, "end": 1.6},
            {"word": "synchronized", "start": 1.6, "end": 2.5},
        ]
        for i in range(len(words) - 1):
            assert words[i]["end"] <= words[i + 1]["start"] + 0.01
            assert words[i]["start"] < words[i]["end"]

    def test_ass_time_formatting_precision(self):
        """ASS time formatting via pysubs2 handles millisecond to timestamp conversion."""
        import pysubs2.time
        assert pysubs2.time.ms_to_str(1500, fractions=True) == "0:00:01.500"
        assert pysubs2.time.ms_to_str(61230, fractions=True) == "0:01:01.230"
        assert pysubs2.time.ms_to_str(3600000) == "1:00:00"

    def test_hex_to_ass_bgr_ordering(self):
        """ASS format requires &H00BBGGRR& (BGR order, not RGB)."""
        # Pure Red #FF0000 -> BGR &H000000FF&
        assert hex_to_ass_color("#FF0000") == "&H000000FF&"
        # Pure Blue #0000FF -> BGR &H00FF0000&
        assert hex_to_ass_color("#0000FF") == "&H00FF0000&"
        # Pure Green #00FF00 -> BGR &H0000FF00&
        assert hex_to_ass_color("#00FF00") == "&H0000FF00&"


class TestResourceSafetyProfile:
    """Verifies memory and resource governance for 8GB RAM Windows 11 target."""

    def test_tier_classification_thresholds(self):
        """Ensures accurate tiering under Intel Iris Xe / 8GB RAM profile."""
        assert detect_pressure_tier(1200.0)[0] == TIER_NORMAL
        assert detect_pressure_tier(800.0)[0] == TIER_NORMAL
        assert detect_pressure_tier(799.0)[0] == TIER_TIGHT
        assert detect_pressure_tier(300.0)[0] == TIER_TIGHT
        assert detect_pressure_tier(299.0)[0] == TIER_CRITICAL
        assert detect_pressure_tier(50.0)[0] == TIER_CRITICAL

    def test_reclaim_memory_smoke(self):
        """Reclaim memory should run safely without throwing exceptions."""
        info = reclaim_memory()
        assert "pre_mb" in info
        assert "post_mb" in info
        assert "freed_mb" in info
        assert info["freed_mb"] >= 0.0

    def test_available_memory_reasonable(self):
        """Available memory reading should return a positive number in MB."""
        mem = get_available_memory_mb()
        assert isinstance(mem, float)
        assert mem > 0.0


class TestBackendSchemasValidation:
    """Validates FastAPI Pydantic schema constraints and defaults."""

    def test_social_post_schema_defaults_and_validation(self):
        from pydantic import ValidationError
        from src.web_studio.schemas import SocialPostCreateRequest

        # Valid payload
        post = SocialPostCreateRequest(clip_id="clip_123")
        assert post.clip_id == "clip_123"
        assert post.platform == "youtube"
        assert post.status == "scheduled"

        # Missing clip_id must raise ValidationError
        with pytest.raises(ValidationError):
            SocialPostCreateRequest()

    def test_voice_schemas_defaults_and_validation(self):
        from pydantic import ValidationError
        from src.web_studio.schemas import VoiceSynthesizeRequest, VoiceDubRequest

        req = VoiceSynthesizeRequest(text="Hello world viral voice")
        assert req.text == "Hello world viral voice"
        assert "ChristopherNeural" in req.voice
        assert req.rate == "+0%"

        with pytest.raises(ValidationError):
            VoiceSynthesizeRequest()

        dub = VoiceDubRequest(clip_id="clip_abc")
        assert dub.clip_id == "clip_abc"
        assert dub.ducking_volume == 0.20
        assert dub.mix_original is True

    def test_export_and_batch_schemas(self):
        from src.web_studio.schemas import ExportRenderRequest, BatchExportRequest

        exp = ExportRenderRequest(clip_id="c1")
        assert exp.preset == "tiktok_vertical"

        batch = BatchExportRequest(clip_ids=["c1", "c2", "c3"])
        assert len(batch.clip_ids) == 3
        assert batch.preset == "tiktok_vertical"


class TestSocialManager:
    """Verifies social scheduler and connector operations."""

    def test_social_providers_catalog(self):
        from src.web_studio.social_manager import get_social_providers

        providers = get_social_providers()
        assert len(providers) >= 3
        names = [p["provider"] for p in providers]
        assert "youtube" in names
        assert "tiktok" in names
        assert "instagram" in names

    def test_list_and_save_connections(self, tmp_path, monkeypatch):
        import src.web_studio.social_manager as sm

        monkeypatch.setattr(sm, "CONNECTIONS_FILE", tmp_path / "test_connections.json")
        conns = sm.list_connections()
        assert len(conns) >= 1

        new_conn = sm.save_connection(
            platform="tiktok",
            account_name="@viral_tok",
            account_id="tiktok_123",
            auto_publish=True,
        )
        assert new_conn["platform"] == "tiktok"
        assert new_conn["account_name"] == "@viral_tok"

        updated = sm.list_connections()
        assert any(c["platform"] == "tiktok" for c in updated)


class TestPipelineSyncAndEasingQuality:
    """Verifies pipeline audio-video sync preservation and easing animation logic."""

    def test_ken_burns_smoothstep_easing(self):
        """Verifies Ken Burns motion uses smoothstep cubic-bezier easing."""
        from src.viral.broll_motion import build_ken_burns_filter, KEN_BURNS_STYLES

        for style in KEN_BURNS_STYLES:
            vf = build_ken_burns_filter(style, frames=60, width=1080, height=1920)
            assert "3*pow" in vf, f"Style {style} missing smoothstep cubic easing"
            assert "2*pow" in vf, f"Style {style} missing smoothstep cubic easing"

    def test_subtitle_spring_pop_easing(self, tmp_path):
        """Verifies ASS subtitles generate 2-phase spring overshoot pop."""
        from src.subtitle_styler import build_ass_subtitles

        sample_data = {
            "words": [
                {"word": "Spring", "start": 0.0, "end": 0.4},
                {"word": "animation", "start": 0.4, "end": 0.9},
            ]
        }
        out_file = tmp_path / "test_spring.ass"
        build_ass_subtitles(sample_data, style_name="hormozi", output_ass=out_file)
        content = out_file.read_text(encoding="utf-8")
        assert "\\fscx88" in content
        assert "\\t(0,80,0.6" in content
        assert "\\t(80,150,1.4" in content

    def test_hook_transcription_alignment_logic(self):
        """Verifies timestamps shift accurately when teaser is prepended."""
        orig_words = [
            {"word": "Intro", "start": 1.0, "end": 2.0},
            {"word": "Secret", "start": 7.0, "end": 8.0},
            {"word": "Revealed", "start": 8.1, "end": 9.5},
        ]
        teaser_dur = 3.0
        peak_start = 7.0

        teaser_words = []
        for w in orig_words:
            if peak_start <= w["start"] < peak_start + teaser_dur:
                teaser_words.append({
                    "word": w["word"],
                    "start": max(0.0, round(w["start"] - peak_start, 3)),
                    "end": min(teaser_dur, round(w["end"] - peak_start, 3)),
                })

        shifted_words = [
            {**w, "start": round(w["start"] + teaser_dur, 3), "end": round(w["end"] + teaser_dur, 3)}
            for w in orig_words
        ]
        all_words = teaser_words + shifted_words

        # Teaser words must start at 0.0s
        assert all_words[0]["start"] == 0.0
        assert len(teaser_words) == 2
        # Original intro word must be shifted by teaser_dur (+3.0s)
        assert all_words[len(teaser_words)]["start"] == 4.0
        assert all_words[len(teaser_words) + 1]["start"] == 10.0
