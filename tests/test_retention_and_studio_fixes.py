"""Regression tests for 48h auto-cleanup retention, empty-research synthesis crash fix, and style GIF URLs."""

from __future__ import annotations

import os
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

from src.asset_retention import cleanup_expired_assets, cleanup_job_scratch
from src.video_studio.schemas import VideoProductionConfig
from src.video_studio.store import VideoStudioStore
from src.web_studio.llm_script_writer import _synthesize_from_research
from src.web_studio.server import app


def test_synthesize_from_research_handles_empty_facts():
    out = _synthesize_from_research(
        topic="How deep sea vents work",
        research={"facts": [], "sources": []},
        style_id="paper_billions_comedy",
        language="English",
        duration_sec=30,
        variation_seed=0,
    )
    assert out["hook"]
    assert len(out["scenes"]) >= 3
    assert len(out["facts"]) >= 1


def test_48h_auto_cleanup_deletes_expired_preserves_fresh_and_marks_chat_version(tmp_path: Path, monkeypatch):
    out_dir = tmp_path / "output"
    ws_dir = tmp_path / "workspace"
    raw_dir = ws_dir / "raw"
    tmp_dir = ws_dir / "nexus_tmp"
    out_dir.mkdir(parents=True)
    raw_dir.mkdir(parents=True)
    tmp_dir.mkdir(parents=True)

    monkeypatch.setattr("src.asset_retention.OUTPUT_DIR", out_dir)
    monkeypatch.setattr("src.asset_retention.WORKSPACE_DIR", ws_dir)
    monkeypatch.setattr("src.asset_retention.RAW_DIR", raw_dir)

    old_mp4 = out_dir / "nexus_old_job.mp4"
    old_mp4.write_bytes(b"\x00" * 8192)
    fresh_mp4 = out_dir / "nexus_fresh_job.mp4"
    fresh_mp4.write_bytes(b"\x00" * 8192)
    running_mp4 = out_dir / "nexus_running_job.mp4"
    running_mp4.write_bytes(b"\x00" * 8192)

    old_ts = time.time() - (49 * 3600)
    os.utime(old_mp4, (old_ts, old_ts))
    os.utime(running_mp4, (old_ts, old_ts))

    # Set up isolated Studio DB + Autopilot DB
    import src.video_studio.store as vs_mod
    import src.autopilot.store as ap_mod

    vs_store = VideoStudioStore(db_path=tmp_path / "studio.db")
    ap_store = ap_mod.AutopilotStore(db_path=tmp_path / "autopilot.db")
    monkeypatch.setattr(vs_mod, "_STUDIO_STORE", vs_store)
    monkeypatch.setattr(ap_mod, "_store_singleton", ap_store)

    proj = vs_store.create_project("Test topic", VideoProductionConfig(), user_id="local_creator")
    vs_store.add_message(proj.id, "user", "Test topic")

    v_old = vs_store.create_version(proj.id, proj.config, {"scenes": [{"narration": "hi"}]}, "old", "full_video")
    old_created = (datetime.now(timezone.utc) - timedelta(hours=50)).isoformat()
    with vs_store._conn() as conn:
        conn.execute(
            "UPDATE project_versions SET status='completed', artifact_path=?, preview_url=?, created_at=? WHERE id=?",
            (str(old_mp4), f"/api/media/{old_mp4.name}", old_created, v_old.id),
        )

    v_run = vs_store.create_version(proj.id, proj.config, {"scenes": [{"narration": "run"}]}, "run", "full_video")
    with vs_store._conn() as conn:
        conn.execute(
            "UPDATE project_versions SET status='running', artifact_path=?, created_at=? WHERE id=?",
            (str(running_mp4), old_created, v_run.id),
        )

    summary = cleanup_expired_assets(max_age_hours=48.0)
    assert summary["ok"] is True
    assert not old_mp4.exists()
    assert fresh_mp4.exists()
    assert running_mp4.exists()

    # Old version marked deleted while conversation messages & story_plan remain intact
    updated_old = vs_store.get_version(v_old.id)
    assert updated_old is not None
    assert updated_old.asset_deleted is True
    assert "48" in (updated_old.asset_deleted_reason or "")
    assert len(vs_store.list_messages(proj.id)) == 1
    assert len(updated_old.story_plan.get("scenes", [])) == 1

    # Requesting expired version stream or media URL returns HTTP 410 Gone
    client = TestClient(app)
    s_res = client.get(f"/api/video-projects/{proj.id}/versions/{v_old.id}/stream")
    assert s_res.status_code == 410
    m_res = client.get(f"/api/media/{old_mp4.name}")
    assert m_res.status_code == 410

    # Immediate scratch cleanup removes intermediate files cleanly
    scratch_a = tmp_dir / "job123_seg_00.mp4"
    scratch_b = tmp_dir / "job123_voice.wav"
    scratch_a.write_bytes(b"123")
    scratch_b.write_bytes(b"456")
    assert cleanup_job_scratch(tmp_dir, "job123") == 2
    assert not scratch_a.exists()
    assert not scratch_b.exists()


def test_styles_registry_has_real_gif_urls_and_retention_endpoints():
    client = TestClient(app)
    st_res = client.get("/api/styles/registry")
    assert st_res.status_code == 200
    styles = st_res.json()["styles"]
    assert len(styles) >= 25
    assert all(str(s.get("preview_image_url", "")).startswith("https://") and ".gif" in s["preview_image_url"] for s in styles)

    ret_res = client.get("/api/system/retention")
    assert ret_res.status_code == 200
    assert ret_res.json()["retention_hours"] >= 1

    # Audio master rejects unknown clips instead of returning synthetic hardcoded metrics
    assert client.post("/api/voice/master", json={"clip_id": "nonexistent_clip_id_xyz"}).status_code == 404


def test_video_model_registry_intent_and_remote_space_payloads():
    from src.video_studio.intent_and_config import parse_chat_intent
    from src.video_studio.remote_video_spaces import _build_gradio_payload, _extract_video_url

    client = TestClient(app)
    m_res = client.get("/api/video-models")
    assert m_res.status_code == 200
    ids = {m["id"] for m in m_res.json()["models"]}
    assert {"minimax_h3", "pi_h3", "ltx_25", "ltx_distilled", "wan22_comfy", "canvas_2d"} <= ids

    base = VideoProductionConfig()
    cfg_h3, _, _, _ = parse_chat_intent("Generate with MiniMax H3 in 16:9", base)
    assert cfg_h3.visual_style.video_model == "minimax_h3"
    cfg_pi, _, _, _ = parse_chat_intent("Switch to pi-H3 fast distilled", base)
    assert cfg_pi.visual_style.video_model == "pi_h3"
    cfg_ltx, _, _, _ = parse_chat_intent("Use LTX 2.5 workflow", base)
    assert cfg_ltx.visual_style.video_model == "ltx_25"

    ep_h3, p_h3 = _build_gradio_payload("minimax_h3", "fox in snow", "9:16", 5.0, "", 42)
    assert ep_h3 == "generate" and p_h3[3] == "544x960 · 9:16 fast" and len(p_h3) == 8

    ep_pi, p_pi = _build_gradio_payload("pi_h3", "fox in snow", "16:9", 4.0, "", 7)
    assert ep_pi == "generate" and p_pi[8] == 3 and len(p_pi) == 10

    ep_ltx25, p_ltx25 = _build_gradio_payload("ltx_25", "fox in snow", "16:9", 3.0, "", 11)
    assert ep_ltx25 == "run" and len(p_ltx25) == 10

    ep_ltxd, p_ltxd = _build_gradio_payload("ltx_distilled", "fox in snow", "16:9", 3.0, "", 11)
    assert ep_ltxd == "text_to_video" and len(p_ltxd) == 13

    assert _extract_video_url([{"video": {"url": "https://example.hf.space/out.mp4"}}], "https://example.hf.space") == "https://example.hf.space/out.mp4"
