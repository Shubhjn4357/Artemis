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


def test_all_seven_engines_registered_and_instantiable():
    expected = {"cpp3d", "remotion", "blender", "threejs", "canvas", "ai_video", "hybrid"}
    assert set(ENGINE_REGISTRY.keys()) == expected
    statuses = list_engines_status()
    assert len(statuses) == 7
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


def test_every_visual_palette_provides_required_semantic_color_tokens():
    from src.universal_studio.planner import PALETTE_PRESETS, derive_visual_identity

    required = {"background", "surface", "primary", "text_primary"}
    for direction in PALETTE_PRESETS:
        identity = derive_visual_identity(direction, "hybrid")
        assert required.issubset(identity.color_tokens), direction
        assert identity.color_tokens["primary"]
        assert identity.color_tokens["text_primary"]


def test_threejs_routes_story_locations_to_dedicated_reusable_sets():
    from src.universal_studio.engines.threejs_engine import _choose_environment

    assert _choose_environment("storm cliff") == "coastal_cliff"
    assert _choose_environment("lamp room") == "lighthouse_interior"
    assert _choose_environment("chart table") == "map_room"
    assert _choose_environment("model workshop") == "workshop"
    assert _choose_environment("archive display") == "archive_room"


def test_video_analyst_fails_character_story_when_render_plan_crops_or_omits_context(tmp_path: Path, monkeypatch):
    from src.universal_studio import quality_team

    artifact = tmp_path / "story.mp4"
    artifact.write_bytes(b"fixture")
    monkeypatch.setattr(quality_team, "_probe", lambda _path: {
        "format": {"duration": "40"},
        "streams": [
            {"codec_type": "video", "codec_name": "h264", "width": 1080, "height": 1920, "duration": "40", "avg_frame_rate": "30/1", "r_frame_rate": "30/1"},
            {"codec_type": "audio", "codec_name": "aac", "duration": "40"},
        ],
    })
    monkeypatch.setattr(quality_team, "_loudness", lambda _path: {"mean_db": -18.0, "max_db": -1.0})
    monkeypatch.setattr("src.universal_studio.qa_gates._inspect_video_frames", lambda _path: {"ok": True, "decoded_frames": 8})
    story = {
        "story_mode": "original_fiction",
        "winning_hook": "The lighthouse moved inland.",
        "aspect_ratio": "9:16",
        "scenes": [
            {"narration": f"Beat {i} advances the mystery.", "caption_text": f"Beat {i} advances the mystery.", "action": f"The keeper reveals clue {i}.", "location": "storm cliff", "props": ["lighthouse"]}
            for i in range(4)
        ],
    }
    qa = {"passed": True, "checks": {"rights_verified": True}, "probe": {}}
    gates = {"gates": [{"gate": key, "status": "PASS"} for key in "ABCDE"]}
    metadata = {
        "renderer": "threejs_webgl_playwright_ffmpeg",
        "rendered_scene_plan": [
            {"scene_id": f"scene_{i}", "environment": "coastal_cliff", "camera_preset": "medium_close_up", "action": f"reveal {i}", "props": [{"label": "lighthouse", "type": "lighthouse"}]}
            for i in range(4)
        ],
    }

    review = quality_team.run_five_agent_review(story, str(artifact), qa, gates, metadata)
    video_role = next(role for role in review["roles"] if role["role"] == "Video Analyst")
    assert video_role["checks"]["story_scene_visual_coverage"]["status"] == "FAIL"
    assert review["status"] == "FAIL"


def test_scene_audio_sync_gate_checks_caption_text_scene_bounds_and_visual_cues():
    from src.universal_studio.quality_team import _scene_audio_sync

    story = {"scenes": [
        {"narration": "The keeper spots the lighthouse.", "caption_text": "The keeper spots the lighthouse."},
        {"narration": "The coast moves beneath the island.", "caption_text": "The coast moves beneath the island."},
    ]}
    metadata = {"scene_audio_sync": {"scenes": [
        {"scene_start_sec": 0, "scene_duration_sec": 4, "dialogue_start_sec": 0.2, "dialogue_end_sec": 2.4, "caption_text": story["scenes"][0]["narration"], "visual_cues": [{"at_sec": 1.2}]},
        {"scene_start_sec": 4, "scene_duration_sec": 4, "dialogue_start_sec": 4.2, "dialogue_end_sec": 6.1, "caption_text": story["scenes"][1]["narration"], "visual_cues": [{"at_sec": 3.8}]},
    ]}}
    assert _scene_audio_sync(metadata, story, "threejs_webgl_playwright_ffmpeg")[0]

    metadata["scene_audio_sync"]["scenes"][1]["visual_cues"][0]["at_sec"] = 4.2
    ok, evidence = _scene_audio_sync(metadata, story, "threejs_webgl_playwright_ffmpeg")
    assert not ok
    assert "visual cue outside its duration" in evidence


def test_real_person_story_gate_rejects_thin_sources_and_accepts_traceable_research():
    from copy import deepcopy

    from src.universal_studio.qa_gates import run_quality_gates
    from src.universal_studio.schemas import EngineRenderResult

    request = StudioProjectRequest(
        prompt="Tell the true story of Ada Lovelace's first published algorithm",
        title="Ada Lovelace's First Algorithm",
        story_mode="real_story",
        duration_sec=30,
    )
    plan = {
        "topic": request.prompt,
        "story_mode": "real_story",
        "generation_backend": "local_test_model",
        "facts": [
            "Ada Lovelace translated an article about the Analytical Engine.",
            "Her notes included a method for calculating Bernoulli numbers.",
            "The notes were published in 1843 under her initials.",
        ],
        "research_sources": [],
        "scenes": [
            {"purpose": "hook", "duration_sec": 6, "narration": "A set of notes changed how people imagined machines.", "action": "Opens the annotated translation", "location": "archive desk", "props": ["notebook"]},
            {"purpose": "context", "duration_sec": 6, "narration": "Lovelace translated an article about the Analytical Engine.", "action": "Compares the source article and translation", "location": "reading room", "props": ["article", "translation"]},
            {"purpose": "evidence", "duration_sec": 6, "narration": "Her notes described a method for calculating Bernoulli numbers.", "action": "Traces the calculation across a page", "location": "writing table", "props": ["calculation"]},
            {"purpose": "turn", "duration_sec": 6, "narration": "The method made the machine's potential more concrete.", "action": "Feeds punched instructions into a model", "location": "engine workshop", "props": ["instruction cards"]},
            {"purpose": "payoff", "duration_sec": 6, "narration": "The notes appeared in print in 1843 under her initials.", "action": "Sets the published volume beside the machine", "location": "archive display", "props": ["published volume"]},
        ],
    }

    def gate_story(story_plan):
        brief, identity, storyboard = classify_and_plan(request, prepared_plan=story_plan)
        return run_quality_gates(
            brief,
            identity,
            storyboard,
            EngineRenderResult(engine_name="hybrid", status="prepared", duration_sec=30),
        )

    thin = gate_story(plan)
    thin_a = next(g for g in thin.gates if g.gate == "A")
    assert thin_a.status == "FAIL"
    assert any("across 0 source domains" in detail for detail in thin_a.details)

    sourced = deepcopy(plan)
    sourced["research_sources"] = [
        "Primary archive (https://archive.example.org/ada-notes)",
        "University biography (https://history.example.edu/lovelace)",
    ]
    sourced_a = next(g for g in gate_story(sourced).gates if g.gate == "A")
    assert sourced_a.status == "PASS"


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
    assert len(r_eng.json()["engines"]) == 7

    r_plan = client.post(
        "/api/universal-studio/plan",
        json={"prompt": "Create a product advertisement for a luxury smartwatch", "platform": "instagram_reels"},
    )
    assert r_plan.status_code == 200
    body = r_plan.json()
    assert body["creative_brief"]["genre"] == "product_ad"
    assert body["visual_identity"]["art_direction"] == "Luxury Product"
