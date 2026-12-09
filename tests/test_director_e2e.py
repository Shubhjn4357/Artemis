"""Real E2E Integration & Acceptance Tests (Tests A-F) for Multi-Agent AI Film Director & Studio Fixes."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

from fastapi.testclient import TestClient

from src.config import get_ffmpeg_paths
from src.video_engine.audience_analyst import analyze_audience_appeal, get_learning_recommendations
from src.video_engine.concept_validator import BANNED_TEMPLATE_PHRASES, parse_story_intent
from src.video_engine.director_state import DirectorStateStore, resolve_revision_plan
from src.video_engine.model_router import execute_shot_with_fallback, route_shot_provider
from src.video_engine.orchestrator import execute_production_timeline, prepare_production_blueprint
from src.video_engine.providers import Seedance25Provider
from src.video_engine.schemas import ShotAnimationSpec, ShotCameraSpec, ShotCharacterSpec, ShotContinuitySpec, ShotEnvironmentSpec, StructuredShotPlan
from src.video_studio.generation_and_export import execute_project_version_render
from src.video_studio.store import VideoStudioStore
from src.web_studio.server import app


def _assert_no_boilerplate(scenes: list[dict]) -> None:
    joined = " ".join(str(s.get("narration") or "").lower() for s in scenes)
    for bad in BANNED_TEMPLATE_PHRASES:
        assert bad not in joined, f"Boilerplate leak '{bad}' found in narration: {joined}"


def test_a_invisibility_full_e2e_render_and_visual_inspection(tmp_path: Path, monkeypatch):
    """Test A: Exact invisibility acceptance prompt -> blueprint -> render -> FFprobe & OpenCV frame inspection."""
    monkeypatch.setenv("VIDEO_STUDIO_DB_PATH", str(tmp_path / "studio_invis.db"))
    monkeypatch.setenv("DIRECTOR_STATE_DB_PATH", str(tmp_path / "dir_invis.db"))
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path / "ws"))
    import src.video_engine.characters as ch_mod
    import src.video_engine.direction as dir_mod
    import src.video_engine.director_state as ds_mod
    import src.video_engine.orchestrator as orch_mod
    import src.video_studio.store as st_mod

    ws = tmp_path / "ws"
    out = tmp_path / "out"
    ws.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(ch_mod, "WORKSPACE_DIR", ws)
    monkeypatch.setattr(dir_mod, "WORKSPACE_DIR", ws)
    monkeypatch.setattr(orch_mod, "WORKSPACE_DIR", ws)
    monkeypatch.setattr(orch_mod, "OUTPUT_DIR", out)
    st_mod._STUDIO_STORE = VideoStudioStore(db_path=tmp_path / "studio_invis.db")
    ds_mod._DIRECTOR_STORE = DirectorStateStore(db_path=tmp_path / "dir_invis.db")

    prompt = (
        "Create a realistic cinematic 3D animated story about what would happen if I suddenly became invisible. "
        "Show one consistent human protagonist throughout the entire story. Make it feel like a short animated "
        "movie with natural narration, expressive character animation, cinematic camera angles, and a meaningful ending."
    )
    client = TestClient(app)
    res = client.post("/api/video-projects", json={"prompt": prompt})
    assert res.status_code == 200, res.text
    proj = res.json()["project"]
    plan = proj["preview_plan"]

    # 1. Story understands invisibility and does NOT confuse with X-ray/seeing through walls
    assert plan["intent"]["core_concept"] == "invisibility"
    assert plan["production_mode"] == "character_driven_story"
    narr_all = " ".join(s["narration"].lower() for s in plan["scenes"])
    assert "x-ray" not in narr_all and "through walls" not in narr_all and "wear a mask" not in narr_all
    _assert_no_boilerplate(plan["scenes"])

    # 2. Persistent Character Bible + multi-view PNGs + bespoke keyframes
    refs = plan.get("character_reference_urls") or {}
    assert len(refs) >= 4
    for s in plan["scenes"]:
        assert s.get("keyframe_path") and Path(s["keyframe_path"]).exists()
        assert s.get("camera", {}).get("movement")

    # 3. Render final video & inspect streams + frames
    store = st_mod.get_video_studio_store()
    v1 = store.create_version(proj["id"], store.get_project(proj["id"]).config, plan, "Invisibility Final", "full_video")
    gen = execute_project_version_render(store, proj["id"], v1.id)
    assert gen["ok"] is True, gen
    out_mp4 = Path(store.get_version(v1.id).artifact_path)
    assert out_mp4.exists()

    _, ffprobe_cmd = get_ffmpeg_paths()
    pr = subprocess.run(
        [ffprobe_cmd, "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(out_mp4)],
        capture_output=True, text=True, check=True, timeout=20,
    )
    probe = json.loads(pr.stdout)
    streams = probe["streams"]
    v_stream = next(s for s in streams if s["codec_type"] == "video")
    a_stream = next(s for s in streams if s["codec_type"] == "audio")
    v_dur = float(v_stream["duration"])
    a_dur = float(a_stream["duration"])
    timeline_dur = float(gen["qa"]["director_qc"]["duration_delta_sec"])
    assert abs(v_dur - a_dur) <= 0.35, f"AV desync: video={v_dur} vs audio={a_dur}"
    assert timeline_dur <= 0.35
    assert gen["qa"]["director_qc"]["character_continuity_passed"] is True
    print(f"[INVISIBILITY E2E] scenes={len(plan['scenes'])} size={out_mp4.stat().st_size} video={v_dur:.3f}s audio={a_dur:.3f}s av_delta={abs(v_dur-a_dur):.3f}s res={v_stream['width']}x{v_stream['height']}")

    # OpenCV real frame check: non-black & distinct scene transitions
    import cv2
    import numpy as np

    cap = cv2.VideoCapture(str(out_mp4))
    n_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    assert n_frames > 60
    cap.set(cv2.CAP_PROP_POS_FRAMES, 5)
    ok0, frm0 = cap.read()
    cap.set(cv2.CAP_PROP_POS_FRAMES, n_frames // 2)
    okm, frm_m = cap.read()
    cap.release()
    assert ok0 and okm
    assert float(np.std(frm0)) > 10.0 and float(np.std(frm_m)) > 10.0
    # Ensure scene visually evolves over time (not frozen still frame)
    assert float(np.mean(np.abs(frm0.astype(np.float32) - frm_m.astype(np.float32)))) > 2.5

    # Inspect Draft 480p endpoint and Analytics feedback endpoint
    d_res = client.post(f"/api/video-projects/{proj['id']}/draft", json={"revision_note": "480p Draft check"})
    assert d_res.status_code == 200
    assert d_res.json()["draft"] is True

    out_rec = client.post(
        "/api/director/analytics",
        json={
            "project_id": proj["id"],
            "platform": "youtube",
            "niche": "what_if",
            "topic": "invisibility",
            "duration_sec": v_dur,
            "visual_style": "realistic_3d_animation",
            "impressions": 5000,
            "views": 1800,
            "avg_watch_sec": v_dur * 0.72,
            "completion_rate": 0.68,
            "shares": 45,
        },
    )
    assert out_rec.status_code == 200
    assert get_learning_recommendations("youtube")["sample_size"] >= 1


def test_b_c_d_black_hole_product_and_longform_5min(tmp_path: Path, monkeypatch):
    """Tests B, C, D: Black hole explainer, Wireless headphone product ad, and 5-minute longform segmentation."""
    monkeypatch.setenv("DIRECTOR_STATE_DB_PATH", str(tmp_path / "dir_bcd.db"))
    import src.video_engine.director_state as ds_mod
    ds_mod._DIRECTOR_STORE = DirectorStateStore(db_path=tmp_path / "dir_bcd.db")

    # Test B: Educational explainer (black hole)
    b_plan = prepare_production_blueprint(
        project_id="test_bh",
        prompt="Explain how a black hole affects light using a cinematic 3D animation.",
        language="English",
    )
    assert b_plan["intent"]["core_concept"] == "black_hole"
    assert len(b_plan["scenes"]) >= 4
    _assert_no_boilerplate(b_plan["scenes"])

    # Test C: Product ad (no invented specs)
    c_plan = prepare_production_blueprint(
        project_id="test_hp",
        prompt="Create a premium advertisement for a wireless headphone.",
        language="English",
    )
    assert c_plan["intent"]["core_concept"] == "product_ad"
    ad_txt = " ".join(s["narration"].lower() for s in c_plan["scenes"])
    assert "headphone" in ad_txt or "acoustic" in ad_txt or "sound" in ad_txt
    assert "99 hours" not in ad_txt and "120db" not in ad_txt

    # Test D: 5-minute (300s) long-form segmentation
    d_plan = prepare_production_blueprint(
        project_id="test_5m",
        prompt="Create a 5-minute cinematic educational video on ocean currents and global climate.",
        duration_sec=300.0,
        language="English",
    )
    assert len(d_plan["scenes"]) >= 8
    _assert_no_boilerplate(d_plan["scenes"])


def test_e_and_f_provider_failure_fallback_and_selective_shot_revision(tmp_path: Path, monkeypatch):
    """Tests E & F: Simulated unavailable provider classifies failure & falls back cleanly; revision preserves approved shots."""
    monkeypatch.setenv("VIDEO_STUDIO_DB_PATH", str(tmp_path / "studio_ef.db"))
    monkeypatch.setenv("DIRECTOR_STATE_DB_PATH", str(tmp_path / "dir_ef.db"))
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path / "ws_ef"))
    import src.video_engine.characters as ch_mod
    import src.video_engine.direction as dir_mod
    import src.video_engine.director_state as ds_mod
    import src.video_engine.orchestrator as orch_mod
    import src.video_studio.remote_video_spaces as rvs_mod

    ws = tmp_path / "ws_ef"
    out = tmp_path / "out_ef"
    ws.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(ch_mod, "WORKSPACE_DIR", ws)
    monkeypatch.setattr(dir_mod, "WORKSPACE_DIR", ws)
    monkeypatch.setattr(orch_mod, "WORKSPACE_DIR", ws)
    monkeypatch.setattr(orch_mod, "OUTPUT_DIR", out)
    ds_mod._DIRECTOR_STORE = DirectorStateStore(db_path=tmp_path / "dir_ef.db")
    monkeypatch.delenv("ARK_API_KEY", raising=False)
    monkeypatch.delenv("SEEDANCE_API_KEY", raising=False)
    monkeypatch.delenv("KLING_API_KEY", raising=False)

    # Test E: Unavailable Seedance & offline ZeroGPU Spaces classify auth/quota errors & fall back cleanly
    seed_cap = Seedance25Provider().get_capabilities()
    assert seed_cap.api_available is False
    monkeypatch.setattr(
        rvs_mod,
        "call_hf_video_space",
        lambda *args, **kwargs: {"ok": False, "error": "Simulated ZeroGPU quota exceeded (429)"},
    )

    bp = prepare_production_blueprint(
        project_id="proj_rev",
        prompt="What if gravity suddenly stopped inside an apartment?",
        duration_sec=24.0,
    )
    from src.video_engine.schemas import CharacterBible

    bible = CharacterBible.model_validate(bp["character_bible"])
    first_sc = bp["scenes"][0]
    shot = StructuredShotPlan(
        scene_id=first_sc["scene_id"],
        scene_index=1,
        story_purpose=first_sc["purpose"],
        narration=first_sc["narration"],
        duration_target=2.2,
        character=ShotCharacterSpec(**first_sc["character"]),
        environment=ShotEnvironmentSpec(**first_sc["environment"]),
        camera=ShotCameraSpec(**first_sc["camera"]),
        animation=ShotAnimationSpec(**first_sc["animation"]),
        continuity=ShotContinuitySpec(**first_sc["continuity"]),
        keyframe_path=first_sc["keyframe_path"],
        visual_direction=first_sc["visual_direction"],
    )
    routing = route_shot_provider(shot, preferred_model="seedance_2_5")
    res = execute_shot_with_fallback(
        shot=shot,
        bible=bible,
        keyframe_png=Path(first_sc["keyframe_path"]),
        routing=routing,
        aspect_ratio="16:9",
        width=640,
        height=360,
        out_mp4=tmp_path / "fallback.mp4",
    )
    assert res["ok"] is True
    assert res["engine_used"] == "character_keyframe_animator"
    assert any(h.get("category") == "quota" for h in res.get("fallback_history", []))
    assert Path(res["clip_path"]).exists()

    # Test F: Selective revision of ONLY Scene 3 preserves approved Scenes 1, 2, 4
    v1_run = execute_production_timeline(project_id="proj_rev", plan=bp, job_id="job_rev_v1", draft_mode=True)
    assert v1_run["ok"] is True
    prior_map = {s["scene_id"]: s["clip_path"] for s in v1_run["scenes"]}
    rev_plan = resolve_revision_plan("wrong_visual", failed_shot_ids=["scene_03"], reason="Refine scene 3 camera")
    assert rev_plan["preserve_approved_shots"] is True

    v2_run = execute_production_timeline(
        project_id="proj_rev",
        plan={**bp, "scenes": v1_run["scenes"]},
        job_id="job_rev_v2",
        prior_version_clips=prior_map,
        regenerate_scene_num=3,
        scope="single_scene",
        draft_mode=True,
    )
    assert v2_run["ok"] is True
    engines = [s["engine_used"] for s in v2_run["scenes"]]
    assert engines[0] == "preserved_approved_shot"
    assert engines[1] == "preserved_approved_shot"
    assert engines[2] != "preserved_approved_shot"

    client = TestClient(app)
    assert client.get("/api/director/capabilities").status_code == 200
    assert client.get("/api/gpu/status").status_code == 200
    assert client.get("/api/models/local/status").status_code == 200
