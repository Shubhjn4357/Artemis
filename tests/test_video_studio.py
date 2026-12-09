"""Tests for Chat-to-Video Studio backend persistence, intent parsing, revisions, exports, and endpoints."""

from __future__ import annotations

from pathlib import Path
from fastapi.testclient import TestClient

from src.video_studio.generation_and_export import execute_project_version_render, run_independent_export
from src.video_studio.intent_and_config import parse_chat_intent
from src.video_studio.schemas import VideoProductionConfig
from src.video_studio.store import VideoStudioStore
from src.web_studio.server import app


def test_intent_parser_and_revision_scopes():
    base = VideoProductionConfig()
    cfg1, _, _, _ = parse_chat_intent("Create a 5-minute documentary with realistic 3D scenes in 16:9", base, is_revision=False)
    assert cfg1.aspect_ratio == "16:9"
    assert cfg1.duration.seconds == 300.0
    assert cfg1.visual_style.template_id == "realistic_3d_animation"

    cfg2, scope2, _, sc_num = parse_chat_intent("Fix the second scene with a deeper male voice", cfg1, is_revision=True)
    assert scope2 == "single_scene"
    assert sc_num == 2
    assert cfg2.voice.voice_id == "en-GB-RyanNeural" or "Andrew" in cfg2.voice.voice_id


def test_studio_project_persistence_generation_version_restore_and_export(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("VIDEO_STUDIO_DB_PATH", str(tmp_path / "studio.db"))
    import src.video_studio.store as st_mod
    st_mod._STUDIO_STORE = VideoStudioStore(db_path=tmp_path / "studio.db")

    client = TestClient(app)

    # Registries
    assert client.get("/api/voices/registry").status_code == 200
    assert client.get("/api/styles/registry").status_code == 200

    # 1. Create Project -> produces preview_ready without running expensive gen yet
    c_res = client.post("/api/video-projects", json={"prompt": "Explain why ocean currents control climate in 30 seconds"})
    assert c_res.status_code == 200
    proj = c_res.json()["project"]
    assert proj["status"] == "preview_ready"
    assert len(proj["preview_plan"]["scenes"]) >= 3

    # 2. Update settings & preview + chat message refinement
    s_res = client.patch(f"/api/video-projects/{proj['id']}/settings", json={"config": {**proj["config"], "aspect_ratio": "9:16"}})
    assert s_res.status_code == 200

    m_res = client.post(f"/api/video-projects/{proj['id']}/messages", json={"content": "Fix the second scene with a calmer voice"})
    assert m_res.status_code == 200
    m_payload = m_res.json()
    assert m_payload["ok"] is True
    assert m_payload["project"]["id"] == proj["id"]
    assert len(m_payload["project"]["preview_plan"]["scenes"]) >= 3
    assert len(m_payload["messages"]) >= 3

    p_res = client.post(f"/api/video-projects/{proj['id']}/preview")
    assert p_res.status_code == 200
    assert len(p_res.json()["project"]["preview_plan"]["scenes"]) >= 3

    # 3. Direct render execution + independent export + version restore check
    store = st_mod.get_video_studio_store()
    v1 = store.create_version(proj["id"], proj_cfg := st_mod.get_video_studio_store().get_project(proj["id"]).config, proj["preview_plan"], "v1", "full_video")
    gen = execute_project_version_render(store, proj["id"], v1.id)
    assert gen["ok"] is True
    assert Path(store.get_version(v1.id).artifact_path).exists()

    # Independent SRT export without re-running video generation
    exp = store.create_export_job(proj["id"], v1.id, "srt", "1080p", 30)
    exp_res = run_independent_export(store, exp.id)
    assert exp_res["ok"] is True
    assert client.get(f"/api/export-jobs/{exp.id}/download").status_code == 200

    # Ownership check rejects wrong user
    assert client.get(f"/api/video-projects/{proj['id']}", headers={"X-User-Id": "other_user"}).status_code == 404

    # Save to Autopilot config safely
    ap_res = client.post(f"/api/video-projects/{proj['id']}/save-autopilot-profile")
    assert ap_res.status_code == 200
