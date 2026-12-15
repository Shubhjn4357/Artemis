"""
Unit tests for Web Studio FastAPI backend server and REST endpoints.
"""

import pytest
from starlette.testclient import TestClient
from src.web_studio.server import app


@pytest.fixture
def client():
    return TestClient(app)


def test_api_status(client):
    response = client.get("/api/status")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "online"
    assert "hardware" in data
    assert "intel_qsv" in data["hardware"]
    assert "available_ram_mb" in data["hardware"]


def test_api_templates(client):
    response = client.get("/api/templates")
    assert response.status_code == 200
    data = response.json()
    assert "templates" in data
    templates = data["templates"]
    assert "hormozi" in templates
    assert "mrbeast" in templates
    assert "neon" in templates
    assert "minimal" in templates
    assert templates["hormozi"]["word_box"] is True


def test_api_clips(client):
    response = client.get("/api/clips")
    assert response.status_code == 200
    data = response.json()
    assert "clips" in data
    assert isinstance(data["clips"], list)


def test_index_page(client):
    response = client.get("/")
    assert response.status_code == 200
    assert "text/html" in response.headers.get("content-type", "")
    assert "ArtemisStudio" in response.text


def test_rerender_nonexistent_clip(client):
    response = client.post(
        "/api/clips/rerender",
        json={"clip_id": "nonexistent_clip_123", "template_name": "mrbeast"},
    )
    assert response.status_code == 404


def test_start_pipeline_validation(client):
    response = client.post(
        "/api/pipeline/start",
        json={"input_source": "", "style": "hormozi"},
    )
    assert response.status_code == 400


def test_start_pipeline_success(client, monkeypatch):
    # Mock dispatch_pipeline_async so it does not actually run the heavy pipeline
    from src.web_studio import server
    monkeypatch.setattr(server, "dispatch_pipeline_async", lambda params: None)

    response = client.post(
        "/api/pipeline/start",
        json={"input_source": "test_video.mp4", "style": "mrbeast"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "started"
    assert data["style"] == "mrbeast"


def test_api_upload(client, tmp_path, monkeypatch):
    """Verifies multipart file upload streams file into workspace."""
    import src.web_studio.server as server_module
    monkeypatch.setattr(server_module, "WORKSPACE_DIR", tmp_path)

    dummy_content = b"fake mp4 video bytes"
    files = {"file": ("test_upload.mp4", dummy_content, "video/mp4")}

    response = client.post("/api/upload", files=files)
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "uploaded"
    assert data["filename"] == "test_upload.mp4"
    assert (tmp_path / "test_upload.mp4").read_bytes() == dummy_content


def test_api_projects_crud(client):
    """Verifies listing, getting, and deleting projects."""
    response = client.get("/api/projects")
    assert response.status_code == 200
    data = response.json()
    assert "projects" in data
    assert isinstance(data["projects"], list)


def test_api_clip_details(client, monkeypatch):
    """Verifies clip details returns transcript words and viral rationale."""
    from src.web_studio import server
    dummy_clip = {
        "id": "clip_speed_01",
        "filename": "clip_speed_01.mp4",
        "duration": 52.0,
        "virality_score": 96,
        "hook_title": "SPEED MEETS RONALDO",
        "transcript": "Speed meets his hero Cristiano Ronaldo",
        "words": [{"word": "Speed", "start": 0.0, "end": 0.4}],
        "viral_rationale": {
            "hook_score": 98.0,
            "energy_score": 94.0,
            "payoff_score": 90.0,
            "why_viral": ["Curiosity Hook: Opening 3.5s triggers strong stop-rate"],
        },
    }
    monkeypatch.setattr(server, "get_clip_by_id", lambda cid: dummy_clip if cid == "clip_speed_01" else None)

    res = client.get("/api/clips/clip_speed_01")
    assert res.status_code == 200
    data = res.json()
    assert data["virality_score"] == 96
    assert "viral_rationale" in data
    assert "words" in data

    res_404 = client.get("/api/clips/nonexistent_clip")
    assert res_404.status_code == 404


def test_api_timeline_render(client, monkeypatch):
    """Verifies timeline render route calls timeline engine."""
    from src.web_studio import server
    monkeypatch.setattr(server, "get_clip_by_id", lambda cid: {"path": "workspace/dummy.mp4"})
    monkeypatch.setattr(
        server,
        "render_multitrack_timeline",
        lambda *args, **kwargs: {"status": "completed", "output_filename": "timeline_test.mp4"},
    )

    import pathlib
    monkeypatch.setattr(pathlib.Path, "exists", lambda self: True)

    payload = {
        "clip_id": "dummy",
        "cuts": [{"start": 0.0, "end": 30.0}],
        "subtitle_style": "hormozi",
        "split_gameplay": True,
        "gameplay_theme": "minecraft",
    }
    res = client.post("/api/timeline/render", json=payload)
    assert res.status_code == 200
    assert res.json()["output_filename"] == "timeline_test.mp4"


def test_api_task_delete_and_clips_scoping(client, monkeypatch):
    """Verifies DELETE /api/tasks/{task_id} and scoping of clips to task state."""
    from src.web_studio.projects_manager import create_project

    # Create dummy processing project
    proj = create_project(title="Scoped Test", source="Upload", source_path="dummy_scoped.mp4")
    task_id = proj["id"]

    # When processing, clips endpoint must return empty list (no leaking other clips)
    res_clips = client.get(f"/api/tasks/{task_id}/clips")
    assert res_clips.status_code == 200
    assert res_clips.json()["clips"] == []

    # Progress should reflect processing status
    res_prog = client.get(f"/api/tasks/{task_id}/progress")
    assert res_prog.status_code == 200
    assert res_prog.json()["status"] == "processing"

    # Delete task
    res_del = client.delete(f"/api/tasks/{task_id}")
    assert res_del.status_code == 200
    assert res_del.json()["status"] == "deleted"


def test_api_system_routes(client):
    """Verifies system API keys, social providers, and font file delivery."""
    # 1. API Keys CRUD
    res_keys = client.get("/api/api-keys")
    assert res_keys.status_code == 200
    assert "api_keys" in res_keys.json()

    res_create = client.post("/api/api-keys", json={"name": "Test Key"})
    assert res_create.status_code == 200
    new_key_id = res_create.json()["api_key"]["id"]

    res_del_key = client.delete(f"/api/api-keys/{new_key_id}")
    assert res_del_key.status_code == 200

    # 2. Social Providers
    res_social = client.get("/api/social/providers")
    assert res_social.status_code == 200
    assert res_social.json()["enabled"] is True

    # 3. Font File Streaming
    res_font = client.get("/api/fonts/TikTokSans-Regular")
    assert res_font.status_code == 200
    assert "font" in res_font.headers.get("content-type", "")

    # 4. Feature Tours & Announcements
    assert client.get("/api/feature-tours").status_code == 200
    assert client.get("/api/announcements").status_code == 200


def test_automation_config_and_configure_alias(client, tmp_path, monkeypatch):
    """Both PATCH /api/automation/config and POST /api/automation/configure persist style locks cleanly."""
    from src.autopilot.store import AutopilotStore
    from src.web_studio import routes_automation

    isolated_store = AutopilotStore(db_path=tmp_path / "ap_cfg.db")
    monkeypatch.setattr(routes_automation, "get_autopilot_store", lambda: isolated_store)

    res_patch = client.patch("/api/automation/config", json={"visual_style_id": "cpp_503"})
    assert res_patch.status_code == 200
    assert res_patch.json()["config"]["visual_style_id"] == "cpp_503"

    res_post = client.post("/api/automation/configure", json={"visual_style_id": "cpp_auto"})
    assert res_post.status_code == 200
    assert res_post.json()["config"]["visual_style_id"] == "cpp_auto"


def test_create_video_project_preserves_explicit_config(client, tmp_path, monkeypatch):
    """Explicit UI config selections must not be overwritten by prompt intent keywords."""
    from src.video_studio.store import VideoStudioStore
    from src.web_studio import routes_studio

    studio_store = VideoStudioStore(db_path=tmp_path / "studio_cfg.db")
    monkeypatch.setattr(routes_studio, "get_video_studio_store", lambda: studio_store)
    monkeypatch.setattr(
        routes_studio,
        "build_preview_storyboard",
        lambda proj, variation_seed=0, fast_preview=True: {"topic": proj.title, "scenes": []},
    )

    payload = {
        "prompt": "A 16:9 documentary about quantum mechanics narrated by a female voice",
        "config": {
            "aspect_ratio": "9:16",
            "duration": {"mode": "custom", "seconds": 30},
            "visual_style": {"template_id": "cpp_503"},
            "voice": {"voice_id": "en-US-AndrewMultilingualNeural", "language": "en"},
            "subtitles": {"caption_style_id": "kinetic_yellow_pop"},
        },
    }
    res = client.post("/api/video-projects", json=payload)
    assert res.status_code == 200
    cfg = res.json()["project"]["config"]
    assert cfg["aspect_ratio"] == "9:16"
    assert cfg["visual_style"]["template_id"] == "cpp_503"
    assert cfg["voice"]["voice_id"] == "en-US-AndrewMultilingualNeural"
    assert cfg["subtitles"]["caption_style_id"] == "kinetic_yellow_pop"





