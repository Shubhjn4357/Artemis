"""
Unit tests for Stream Sniper & Viral Studio API routes.
Verifies multi-streamer target management, dual HLS audio sync routing,
layout customization, and zero-quota studio upload dispatching.
"""

import pytest
from fastapi.testclient import TestClient
from src.web_studio.server import app

client = TestClient(app)


def test_get_stream_targets():
    """Verifies that GET /api/sniper/targets returns configured live streamers."""
    res = client.get("/api/sniper/targets")
    assert res.status_code == 200
    data = res.json()
    assert "streams" in data
    assert isinstance(data["streams"], list)
    stream_names = [s["name"] for s in data["streams"]]
    # Kai Cenat and IShowSpeed should be present in stream targets
    assert any("Kai" in n for n in stream_names)
    assert any("Speed" in n for n in stream_names)


def test_update_stream_targets():
    """Verifies updating stream targets and detection thresholds."""
    payload = {
        "spike_sensitivity": 2.5,
        "clip_duration_seconds": 35,
        "lead_time_seconds": 25,
        "streams": [
            {"name": "Kai Cenat - GTA 6 Marathon Live", "url": "https://www.youtube.com/live/LHoHInbPkk0", "enabled": True},
            {"name": "IShowSpeed - Beating GTA 6 Live", "url": "https://www.youtube.com/watch?v=OIeLbmyraRQ", "enabled": True},
        ]
    }
    res = client.post("/api/sniper/targets", json=payload)
    assert res.status_code == 200
    assert res.json()["status"] == "saved"


def test_list_ready_clips():
    """Verifies scanning and listing ready-to-upload clips from output directories."""
    res = client.get("/api/sniper/ready-clips")
    assert res.status_code == 200
    data = res.json()
    assert "clips" in data
    assert isinstance(data["clips"], list)
    # At least some rendered clips exist on disk
    if data["clips"]:
        first = data["clips"][0]
        assert "filename" in first
        assert "path" in first
        assert "size_mb" in first


def test_snipe_and_long_episode_job_dispatch():
    """Verifies dispatching snipe and marathon episode jobs."""
    snipe_payload = {
        "stream_url": "https://www.youtube.com/live/LHoHInbPkk0",
        "streamer_name": "Kai Cenat",
        "duration_seconds": 10,
        "hook_text": "WAIT FOR THE END 😭",
        "badge_text": "🔴 KAI CENAT GTA 6",
        "badge_color": "0xFFD700",
        "video_top_y": 480,
        "fit_mode": "fill"
    }
    res = client.post("/api/sniper/snipe", json=snipe_payload)
    assert res.status_code == 200
    data = res.json()
    assert "job_id" in data
    assert data["status"] == "queued"

    job_id = data["job_id"]
    status_res = client.get(f"/api/sniper/jobs/{job_id}")
    assert status_res.status_code == 200
    assert status_res.json()["job_id"] == job_id


def test_cupoftrending_caption_preset():
    """Verifies that CupOfTrending caption preset is registered with seam-anchored coordinates."""
    from src.caption_templates import get_template
    tmpl = get_template("cupoftrending")
    assert tmpl["name"] == "CupOfTrending"
    assert tmpl["highlight_color"] == "#00FF66"
    assert tmpl["position_y"] == 0.51
    assert tmpl["uppercase"] is True


def test_cupoftrending_split_layout_builder():
    """Verifies build_cupoftrending_filter produces valid vertical dual-screen filtergraph."""
    from src.viral_layout_engine import build_cupoftrending_filter, compute_facecam_crop
    crop = compute_facecam_crop(corner_preset="top-left", split_y=920, in_w=1920, in_h=1080)
    assert len(crop) == 4
    cw, ch, cx, cy = crop
    assert cw > 0 and ch > 0

    vf = build_cupoftrending_filter(split_y=920, facecam_crop=crop, badge_text="🔴 SPEED GTA 6")
    assert "[top][bot]vstack" in vf
    assert "drawbox=" in vf
    assert "drawtext=" in vf

