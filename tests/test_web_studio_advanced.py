"""
Unit tests for Web Studio Social Automation, Voice Studio, Batch Exports, and Queue Processing.
"""

import json
from pathlib import Path
import pytest
from starlette.testclient import TestClient

from src.web_studio.server import app


@pytest.fixture
def client():
    return TestClient(app)


# --- SOCIAL AUTOMATION TESTS ---


def test_social_providers(client):
    res = client.get("/api/social/providers")
    assert res.status_code == 200
    data = res.json()
    assert data["enabled"] is True
    assert len(data["providers"]) >= 3
    providers = [p["provider"] for p in data["providers"]]
    assert "youtube" in providers
    assert "tiktok" in providers
    assert "instagram" in providers


def test_social_connections_crud(client):
    # 1. List connections
    res = client.get("/api/social/connections")
    assert res.status_code == 200
    assert "connections" in res.json()

    # 2. Connect TikTok account
    payload = {
        "platform": "tiktok",
        "account_name": "@viral_test_creator",
        "auto_publish": True,
    }
    res = client.post("/api/social/connect", json=payload)
    assert res.status_code == 200
    conn = res.json()["connection"]
    assert conn["platform"] == "tiktok"
    assert conn["account_name"] == "@viral_test_creator"
    conn_id = conn["id"]

    # 3. Disconnect account
    del_res = client.delete(f"/api/social/connections/{conn_id}")
    assert del_res.status_code == 200
    assert del_res.json()["status"] == "disconnected"


def test_social_posts_lifecycle(client):
    # 1. Create scheduled post
    post_data = {
        "clip_id": "test_clip_001",
        "platform": "youtube",
        "title": "Unbelievable AI Hack",
        "caption": "You won't believe what happens next! #Shorts #viral",
        "tags": ["#Shorts", "#viral", "#tech"],
        "scheduled_time": "2026-11-20T17:00:00",
        "status": "scheduled",
    }
    create_res = client.post("/api/social/posts", json=post_data)
    assert create_res.status_code == 200
    post = create_res.json()["post"]
    post_id = post["id"]
    assert post["title"] == "Unbelievable AI Hack"

    # 2. Get post
    get_res = client.get(f"/api/social/posts/{post_id}")
    assert get_res.status_code == 200
    assert get_res.json()["id"] == post_id

    # 3. Update post
    patch_res = client.patch(f"/api/social/posts/{post_id}", json={"title": "Updated Viral Title"})
    assert patch_res.status_code == 200
    assert patch_res.json()["post"]["title"] == "Updated Viral Title"

    # 4. Publish post now
    pub_res = client.post(f"/api/social/posts/{post_id}/publish")
    assert pub_res.status_code == 200
    assert pub_res.json()["status"] == "published"
    assert "publish_receipt" in pub_res.json()["post"]

    # 5. Check calendar
    cal_res = client.get("/api/social/calendar")
    assert cal_res.status_code == 200
    events = cal_res.json()["events"]
    assert any(e["id"] == post_id for e in events)

    # 6. Delete post
    del_res = client.delete(f"/api/social/posts/{post_id}")
    assert del_res.status_code == 200
    assert del_res.json()["status"] == "deleted"


def test_social_optimize_metadata(client):
    meta_req = {
        "title": "How to make $10k with AI",
        "transcript": "In this video I share the exact steps to automate video generation...",
        "platform": "all",
        "niche": "finance",
    }
    res = client.post("/api/social/optimize-metadata", json=meta_req)
    assert res.status_code == 200
    data = res.json()
    assert "youtube" in data
    assert "tiktok" in data
    assert "instagram" in data
    assert len(data["youtube"]["titles"]) >= 2
    assert len(data["tiktok"]["hashtags"]) >= 3
    assert "suggested_schedule_time" in data


# --- VOICE STUDIO TESTS ---


def test_voice_studio_catalog(client):
    res = client.get("/api/voice/voices")
    assert res.status_code == 200
    voices = res.json()["voices"]
    assert len(voices) >= 8
    voice_ids = [v["id"] for v in voices]
    assert "en-US-ChristopherNeural" in voice_ids
    assert "hi-IN-MadhurNeural" in voice_ids
    assert "es-ES-AlvaroNeural" in voice_ids


def test_voice_studio_synthesize(client, tmp_path, monkeypatch):
    import src.web_studio.voice_service as vs_mod
    monkeypatch.setattr(vs_mod, "VOICEOVER_DIR", tmp_path)

    synth_req = {
        "text": "Testing viral video voice studio narration.",
        "voice": "en-US-ChristopherNeural",
        "rate": "+5%",
        "pitch": "+0Hz",
    }
    res = client.post("/api/voice/synthesize", json=synth_req)
    assert res.status_code == 200
    data = res.json()
    assert "id" in data
    assert "duration" in data
    assert data["voice"] == "en-US-ChristopherNeural"
    assert (tmp_path / data["filename"]).exists()

    # Test history
    hist_res = client.get("/api/voice/history")
    assert hist_res.status_code == 200
    assert len(hist_res.json()["history"]) >= 1


# --- EXPORT PRESETS & TASK QUEUE TESTS ---


def test_export_presets_list(client):
    res = client.get("/api/exports/presets")
    assert res.status_code == 200
    presets = res.json()["presets"]
    assert len(presets) >= 5
    ids = [p["id"] for p in presets]
    assert "tiktok_vertical" in ids
    assert "youtube_shorts" in ids
    assert "instagram_reels" in ids
    assert "landscape_master" in ids


def test_export_render_and_batch_queue(client, monkeypatch):
    # Mock the heavy export execution function
    import src.web_studio.routes_exports as re_mod
    monkeypatch.setattr(re_mod, "_execute_export_job", lambda params, cb: {
        "status": "completed",
        "clip_id": params.get("clip_id"),
        "preset": params.get("preset"),
        "output_filename": f"test_{params.get('preset')}.mp4",
    })

    # 1. Enqueue single export
    render_req = {
        "clip_id": "mock_clip_01",
        "preset": "youtube_shorts",
    }
    res = client.post("/api/exports/render", json=render_req)
    assert res.status_code == 200
    job_id = res.json()["job_id"]
    assert res.json()["status"] == "queued"

    # 2. Check job status
    job_res = client.get(f"/api/exports/jobs/{job_id}")
    assert job_res.status_code == 200
    assert job_res.json()["id"] == job_id

    # 3. Enqueue batch export
    batch_req = {
        "clip_ids": ["clip_1", "clip_2"],
        "preset": "tiktok_vertical",
    }
    b_res = client.post("/api/exports/batch", json=batch_req)
    assert b_res.status_code == 200
    b_job_id = b_res.json()["job_id"]

    # 4. Query queue summary
    q_res = client.get("/api/exports/queue")
    assert q_res.status_code == 200
    assert "total_jobs" in q_res.json()

    # 5. Cancel batch job
    c_res = client.delete(f"/api/exports/jobs/{b_job_id}")
    assert c_res.status_code in [200, 400]


def test_memes_endpoints_and_generation(client, monkeypatch, tmp_path):
    from src.web_studio import routes_memes
    dummy_img = tmp_path / "dummy_meme.png"
    dummy_img.write_bytes(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82")

    monkeypatch.setattr(routes_memes.fetcher, "fetch_reddit_meme", lambda subreddit="memes": (dummy_img, "Test Viral Meme"))
    monkeypatch.setattr(routes_memes.fetcher, "fetch_memegen_meme", lambda template, top, bottom: dummy_img)

    # 1. List meme templates
    res = client.get("/api/memes/templates")
    assert res.status_code == 200
    templates = res.json()["templates"]
    assert len(templates) >= 5
    assert any(t["id"] == "drake" for t in templates)

    # 2. Get random meme (mocked)
    rnd = client.get("/api/memes/random?subreddit=memes")
    assert rnd.status_code == 200
    assert "url" in rnd.json()
    assert "title" in rnd.json()

    # 3. Custom generate (mocked)
    gen_req = {"template": "rollsafe", "top_text": "SMART HACK", "bottom_text": "NEVER FAILS"}
    g_res = client.post("/api/memes/generate", json=gen_req)
    assert g_res.status_code == 200
    assert "url" in g_res.json()
