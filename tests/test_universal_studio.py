"""Tests for Universal Agentic Video Studio (UAVS-001) and its 6 engine adapters."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from src.universal_studio import (
    ENGINE_REGISTRY,
    StudioProjectRequest,
    UniversalVideoStudio,
    classify_and_plan,
    create_engine,
    list_engines_status,
)
from src.web_studio.server import app


def test_all_six_engines_registered_and_instantiable():
    expected = {"remotion", "blender", "threejs", "canvas", "ai_video", "hybrid"}
    assert set(ENGINE_REGISTRY.keys()) == expected
    statuses = list_engines_status()
    assert len(statuses) == 6
    for key in expected:
        eng = create_engine(key)
        assert eng.name == key
        assert len(eng.capabilities()) >= 3


def test_dynamic_art_direction_and_storytelling_vary_by_prompt():
    _, vi_cosmos, sb_cosmos = classify_and_plan(
        StudioProjectRequest(
            prompt="Create a 90-second cinematic 3D animated story about a civilization living inside a black hole",
            platform="youtube",
            duration_sec=90,
        )
    )
    _, vi_horror, _ = classify_and_plan(
        StudioProjectRequest(
            prompt="Create a horror anime short about a person receiving messages from their future self",
            platform="youtube_shorts",
            duration_sec=45,
        )
    )
    _, vi_edu, _ = classify_and_plan(
        StudioProjectRequest(
            prompt="Create a 45-second educational 2D animation explaining quantum entanglement",
            platform="youtube_shorts",
            duration_sec=45,
        )
    )
    assert vi_cosmos.color_tokens["background"] != vi_horror.color_tokens["background"]
    assert vi_cosmos.color_tokens["primary"] != vi_edu.color_tokens["primary"]
    assert sb_cosmos.project["resolution"] == {"width": 1920, "height": 1080}
    assert len(sb_cosmos.scenes) >= 3
    assert abs(sum(scene.end - scene.start for scene in sb_cosmos.scenes) - 90.0) <= 0.01


def test_emotion_library_and_12_voice_pool():
    from src.universal_studio.emotion_voice_library import (
        EMOTION_LIBRARY,
        VOICE_POOL,
        compute_voice_prosody,
        parse_emotion_script,
        pick_random_voice,
    )

    assert len(VOICE_POOL) == 12
    assert len(EMOTION_LIBRARY) >= 12
    clean, emo, spec = parse_emotion_script("he is crying[cry]")
    assert clean == "he is crying"
    assert emo == "cry"
    assert spec["clip"] == "cry_slump"
    assert spec["camera_preset"] == "hero_close"
    v_en = pick_random_voice("en")
    v_hi = pick_random_voice("hinglish")
    assert v_en["lang"] == "en"
    assert v_hi["lang"] == "hinglish"
    prosody = compute_voice_prosody(v_en, spec)
    assert prosody["id"] == v_en["id"]


def test_orchestrator_creates_project_bundle_and_qa_gates(tmp_path: Path):
    studio = UniversalVideoStudio(workspace_root=tmp_path, script_db_path=tmp_path / "script_tracker.db")
    for engine_name in ("remotion", "blender", "threejs", "canvas", "ai_video", "hybrid"):
        result = studio.produce(
            StudioProjectRequest(
                prompt=f"Explain how {engine_name} renders modular scenes",
                preferred_engine=engine_name,
                duration_sec=60,
                allow_render=False,
                project_id=f"test_{engine_name}",
            )
        )
        proj_dir = Path(result["project_dir"])
        assert (proj_dir / "project" / "visual_identity.json").exists()
        assert (proj_dir / "storyboard" / "storyboard.json").exists()
        assert (proj_dir / "reports" / "quality_report.md").exists()
        gates = {g["gate"]: g["status"] for g in result["quality_report"]["gates"]}
        assert gates["A"] == "PASS"
        assert gates["B"] == "PASS"
        assert gates["C"] == "PASS"


def test_universal_studio_api_routes():
    client = TestClient(app)
    r_eng = client.get("/api/universal-studio/engines")
    assert r_eng.status_code == 200
    assert len(r_eng.json()["engines"]) == 6

    r_plan = client.post(
        "/api/universal-studio/plan",
        json={"prompt": "Create a product advertisement for a luxury smartwatch", "platform": "instagram_reels"},
    )
    assert r_plan.status_code == 200
    body = r_plan.json()
    assert body["creative_brief"]["genre"] == "product_ad"
    assert body["visual_identity"]["art_direction"] == "Luxury Product"
