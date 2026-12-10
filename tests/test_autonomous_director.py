"""
Phase J Acceptance Tests (TEST A, B, C) for Autonomous Video Production Studio:
- TEST A: Talking-head scientific educational video (neurons/brain + checkpoints + resume)
- TEST B: Software tutorial ("Open settings, enable automatic backup, and save")
- TEST C: Cinematic storytelling (5-layer subject-aware compositing + MotionReferenceAnalysis + credits)
"""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from src.universal_studio.director_pipeline import (
    AutonomousProductionJob,
    extract_motion_reference,
    run_autonomous_raw_production,
)
from src.universal_studio.lip_sync_and_shaders import list_lip_sync_providers
from src.web_studio.server import app


def test_a_scientific_explainer_and_checkpoint_resume(tmp_path: Path):
    res = run_autonomous_raw_production(
        instruction="Add a 3D brain animation when I discuss neurons",
        narration_text="The human brain contains billions of neurons communicating via synapses.",
        lip_sync_mode="rigged_3d",
        caption_family="kinetic",
        include_external_assets=False,
        job_id="test_a_neurons",
        workspace_root=tmp_path,
    )
    assert res["status"] == "completed"
    assert any(c["entity"] == "human brain neurons" for c in res["concepts"])
    assert any("Neuron" in a["title"] for a in res["reference_board"])
    assert (tmp_path / "studio_projects" / "test_a_neurons" / "credits_manifest.json").exists()

    # Partial regeneration from storyboard only preserves earlier stages
    res2 = run_autonomous_raw_production(
        instruction="Add a 3D brain animation when I discuss neurons",
        narration_text="The human brain contains billions of neurons communicating via synapses.",
        include_external_assets=False,
        job_id="test_a_neurons",
        regenerate_from="storyboard",
        workspace_root=tmp_path,
    )
    assert res2["status"] == "completed"
    assert "ingest" in res2["checkpoints"]["completed_stages"]


def test_b_software_tutorial_workflow_no_hallucination(tmp_path: Path):
    res = run_autonomous_raw_production(
        instruction="Show a full demonstration of the software I am explaining",
        narration_text="Open the application, navigate to settings, enable automatic backup, and save.",
        include_external_assets=False,
        job_id="test_b_software",
        workspace_root=tmp_path,
    )
    assert res["status"] == "completed"
    assert any(c["category"] == "software_tool" for c in res["concepts"])
    assert any(a["asset_type"] == "ui_demonstration" for a in res["reference_board"])


def test_c_cinematic_storytelling_depth_layers_and_lip_sync(tmp_path: Path):
    motion = extract_motion_reference("3D title behind person with fast zoom", fps=24)
    assert motion.depthLayers == 5
    assert motion.cameraMotion == "whip_zoom_in"

    providers = {p["mode"]: p for p in list_lip_sync_providers()}
    assert set(providers.keys()) == {"caption_sync", "viseme_2d", "rigged_3d", "photoreal_face"}

    res = run_autonomous_raw_production(
        instruction="Make this video cinematic with dark atmospheric night forest storytelling",
        narration_text="In the quiet night forest, a shadow moved behind the trees.",
        include_external_assets=False,
        job_id="test_c_cinematic",
        workspace_root=tmp_path,
    )
    assert len(res["compositing"]["compositing"]["layers"]) == 5

    # Cancellation test
    job = AutonomousProductionJob("test_c_cancel", workspace_root=tmp_path)
    job.cancel()
    cancelled = run_autonomous_raw_production("test", job_id="test_c_cancel", workspace_root=tmp_path)
    assert cancelled["status"] == "cancelled"


def test_autonomous_director_api_routes():
    client = TestClient(app)
    r_sh = client.get("/api/universal-studio/shaders")
    assert r_sh.status_code == 200
    assert len(r_sh.json()["shaders"]) == 6
    assert len(r_sh.json()["lip_sync_providers"]) == 4
    assert {"master", "ui_morph", "editorial_comic", "pixel_tech", "launch_film"}.issubset(set(r_sh.json()["skill_tree"].keys()))

    r_as = client.get("/api/universal-studio/assets/search?q=neuron&external=false")
    assert r_as.status_code == 200
    assert len(r_as.json()["assets"]) >= 1
