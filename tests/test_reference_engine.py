"""Tests for Reference-Driven Cinematic Storytelling Engine (reference_engine)."""

from __future__ import annotations

from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from src.reference_engine.analyzers import analyze_camera_direction
from src.reference_engine.dynamic_timeline import CharacterContinuityManager, assemble_dynamic_scene_plan
from src.reference_engine.model_orchestrator import benchmark_magi2_preview, select_best_engine_for_task
from src.reference_engine.natural_narration import authorize_voice_clone_profile, write_conversational_beats
from src.reference_engine.reference_ingestion import DEFAULT_REFERENCE_URLS
from src.reference_engine.reference_profile import (
    build_and_save_reference_profile,
    score_reference_fidelity,
)
from src.reference_engine.schemas import CharacterBible
from src.reference_engine.shorts_and_longform import build_longform_and_shorts_plans
from src.reference_engine.template_generator import generate_reusable_template
from src.web_studio.server import app


def test_reference_profiles_honest_availability_and_fidelity(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("REFERENCE_PROFILES_DIR", str(tmp_path / "profiles"))

    profiles = [build_and_save_reference_profile(url) for url in DEFAULT_REFERENCE_URLS]
    assert len(profiles) == 3
    for prof in profiles:
        assert (tmp_path / "profiles" / f"{prof.profile_id}.json").exists()
        assert "raw_video_frames_requires_user_file" in prof.unavailable_sections
        tpl = generate_reusable_template(prof)
        assert tpl["source_profile_id"] == prof.profile_id

    beats = write_conversational_beats("Cloth Simulation Optimizer", "Programming & Tech", "Why does cloth sim explode?", depth="detailed")
    cams = analyze_camera_direction({"aspect_preference": "9:16"})
    plan = assemble_dynamic_scene_plan(
        story_id="st-01",
        topic="Cloth Simulation Optimizer",
        niche_name="Programming & Tech",
        beats=beats,
        camera_cycle=cams,
        reference_profile_id=profiles[0].profile_id,
    )
    assert len(plan.scenes) == len(beats)
    assert any(s.camera.movement != "static" for s in plan.scenes)

    fidelity = score_reference_fidelity(profiles[0], plan)
    assert fidelity.weighted_score >= 85.0
    assert "subjective visual similarity is excluded" in fidelity.measured_only_disclaimer


def test_voice_clone_authorization_and_character_continuity(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("CHARACTER_BIBLE_DIR", str(tmp_path / "chars"))
    with pytest.raises(PermissionError):
        authorize_voice_clone_profile("authorized_clone", user_authorized=False, reference_wav=None)

    orig = authorize_voice_clone_profile("original_narrator")
    assert orig["mode"] == "original_narrator"

    cm = CharacterContinuityManager()
    bible = CharacterBible(
        character_id="narrator_01",
        appearance="young researcher in dark minimalist studio",
        clothing="slate hoodie",
        facial_features="warm expression, glasses",
        environment="clean lab with rim lighting",
        seed=77,
    )
    cm.save_character(bible)
    chk = cm.verify_reappearance_consistency("narrator_01", seed_used=77, ref_frame_used=None)
    assert chk["consistent"] is True
    bad = cm.verify_reappearance_consistency("narrator_01", seed_used=99, ref_frame_used=None)
    assert bad["consistent"] is False


def test_dynamic_shorts_longform_and_magi2_benchmark():
    cams = analyze_camera_direction({"aspect_preference": "16:9"})
    bundle = build_longform_and_shorts_plans(
        topic="Quantum Diamond Sensors",
        niche_name="What-If Science",
        hook_text="Diamonds can actually feel magnetic fields at room temp.",
        camera_cycle=cams,
        target_minutes=14.0,
    )
    assert bundle["long_form"].aspect_ratio == "16:9"
    assert bundle["long_form"].total_duration_seconds >= 600.0
    assert bundle["short_highlight"].aspect_ratio == "9:16"
    assert len(bundle["long_form"].scenes) >= 30

    magi = benchmark_magi2_preview()
    assert magi.total_params_b == 114.0
    assert magi.active_params_b == 6.0
    route = select_best_engine_for_task("lightweight_broll", magi)
    assert route["selected_engine"] == "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"

    # Regression check: cached Wan2.1 directory must not raise local_dir NameError
    from src.web_studio.hf_gpu_service import run_gpu_video_generation
    fake_cache = Path(__file__).parent / "_tmp_hf_cache"
    (fake_cache / "hub" / "models--Wan-AI--Wan2.1-T2V-1.3B-Diffusers").mkdir(parents=True, exist_ok=True)
    import os, shutil
    old_hf = os.environ.get("HF_HOME")
    os.environ["HF_HOME"] = str(fake_cache)
    try:
        res_wan = run_gpu_video_generation("test scene", auto_download=False)
        assert res_wan["ok"] is True
        assert "model_dir" in res_wan
    finally:
        if old_hf is None:
            os.environ.pop("HF_HOME", None)
        else:
            os.environ["HF_HOME"] = old_hf
        shutil.rmtree(fake_cache, ignore_errors=True)


def test_reference_and_magi2_api_endpoints(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("REFERENCE_PROFILES_DIR", str(tmp_path / "api_profiles"))
    client = TestClient(app)
    r1 = client.get("/api/automation/references")
    assert r1.status_code == 200
    assert len(r1.json()["profiles"]) == 3

    r2 = client.post("/api/automation/references/analyze", json={"source": "Transcript sample for dynamic cadence.", "transcript": "Short punchy hook. Here is what changed next."})
    assert r2.status_code == 200
    assert r2.json()["profile"]["source_type"] == "transcript"

    r3 = client.get("/api/automation/models/benchmark-magi2")
    assert r3.status_code == 200
    assert r3.json()["magi2"]["total_params_b"] == 114.0


def test_non_repeating_bilingual_styles_and_multiscene_render(tmp_path: Path):
    from src.autopilot.store import AutopilotStore
    from src.autopilot.story_engine import build_story_plan
    from src.autopilot.video_producer import _build_multiscene_visual_track

    store = AutopilotStore(db_path=tmp_path / "rotate.db")
    p1 = build_story_plan(store, {"id": "o1", "topic": "Quantum Memory Crystals", "niche_name": "Science & Space", "selected_format": "educational_short"})
    p2 = build_story_plan(store, {"id": "o2", "topic": "Roman Concrete Mystery", "niche_name": "Strange History", "selected_format": "animated_storytelling"})

    assert p1["visual_style"] != p2["visual_style"]
    assert p1["language"] != p2["language"]
    lines1 = [s["narration"].strip().lower() for s in p1["scenes"]]
    assert len(lines1) == len(set(lines1))

    stitched = _build_multiscene_visual_track(p1["scenes"][:3], [], tmp_path, "jtest", 1080, 1920)
    assert stitched is not None and stitched.exists()
