"""Integration tests for C++20 3D Styles catalog, Cpp3DEngine, planner routing, and API."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from src.cpp_3d_styles.catalog import (
    extract_cpp_style,
    get_cpp_facets,
    get_cpp_sample_path,
    get_cpp_still_path,
    get_cpp_style,
    recommend_cpp_style,
    resolve_cpp_style_id,
    search_cpp_styles,
)
from src.cpp_3d_styles.parametric_stage import generate_parametric_cpp_source
from src.universal_studio.engines.cpp3d_engine import Cpp3DEngine
from src.universal_studio.schemas import (
    CreativeBrief,
    StoryboardScene,
    UniversalStoryboard,
    VisualIdentity,
)
from src.web_studio.server import app


def test_cpp_3d_styles_catalog_lookup_facets_and_extraction(tmp_path: Path):
    facets = get_cpp_facets()
    assert len(facets["mood"]) >= 5
    assert len(facets["light"]) >= 5

    res = search_cpp_styles("wet neon streets", limit=5)
    assert res["total"] >= 1
    assert any(item["number"] == 503 for item in res["items"])

    style_503 = get_cpp_style("cpp_503")
    assert style_503 is not None
    assert style_503["number"] == 503
    assert style_503["style_id"] == "cpp_503"
    assert len(style_503["palette"]) >= 5

    assert get_cpp_still_path(503) is not None
    assert get_cpp_sample_path(503) is not None

    rec = recommend_cpp_style("a tram sweeps its headlamp across wet streets at night")
    assert rec["number"] >= 1

    resolved = resolve_cpp_style_id("neon_cyberpunk")
    assert resolved["style_id"].startswith("cpp_")

    extracted = extract_cpp_style(503, tmp_path / "study_503")
    assert (extracted / "run.sh").is_file()
    assert (extracted / "recipe.json").is_file()


def test_parametric_cpp_source_generation_and_engine_render_mocked(tmp_path: Path):
    style_503 = get_cpp_style(503)
    assert style_503 is not None
    cpp_src = generate_parametric_cpp_source(
        style_503,
        [
            {"duration_sec": 3.0, "purpose": "hook"},
            {"duration_sec": 4.0, "purpose": "twist"},
            {"duration_sec": 3.0, "purpose": "payoff"},
        ],
        width=540,
        height=960,
        fps=24,
        total_frames=240,
    )
    assert "_O_BINARY" in cpp_src
    assert "std::fwrite" in cpp_src
    assert "NUM_BEATS = 3" in cpp_src

    engine = Cpp3DEngine()
    brief = CreativeBrief(
        project_id="test_cpp3d",
        title="Wet Neon Pier",
        genre="mystery_thriller",
        storytelling_format="Mystery",
        narrative_structure="3-beat",
        audience="General",
        emotional_objective="Wonder",
        platform="youtube_shorts",
        aspect_ratio="9:16",
        width=1080,
        height=1920,
        fps=24,
        target_duration_sec=10.0,
        language="en",
        selected_engine="cpp3d",
        engine_rationale="test",
    )
    vi = VisualIdentity(
        art_direction="cpp_503",
        animation_category="3d_cpp_procedural_rasterizer",
        color_tokens={"background": "#111827", "surface": "#1f2937", "primary": "#38bdf8", "text_primary": "#f8fafc"},
        typography={"headline": "Inter", "body": "Inter"},
        lighting_model="Night",
        camera_language="Locked",
        motion_language="Turn",
        environment_design="pier",
        character_design="none",
        transition_language="cut",
    )
    sb = UniversalStoryboard(
        project={"id": "test_cpp3d", "cpp_style_id": "cpp_503"},
        scenes=[
            StoryboardScene(id="s1", start=0.0, end=3.3, purpose="hook", narration="", visual={}, camera={}, animation={}),
            StoryboardScene(id="s2", start=3.3, end=6.6, purpose="twist", narration="", visual={}, camera={}, animation={}),
            StoryboardScene(id="s3", start=6.6, end=10.0, purpose="payoff", narration="", visual={}, camera={}, animation={}),
        ],
    )

    def fake_render_mp4(exe_cmd, **kwargs):
        out_p = Path(kwargs["out_mp4"])
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_bytes(b"ftypmp42" + b"\x00" * 2048)
        return {"ok": True, "output_path": str(out_p), "frames": kwargs["total_frames"], "fps": 24, "width": 1080, "height": 1920}

    def fake_swap(video_path, output_path, **kwargs):
        output_path.write_bytes(b"ftypmp42" + b"\x00" * 4096)
        return {"ok": True, "output_path": str(output_path)}

    with (
        patch.object(Cpp3DEngine, "is_available", return_value=True),
        patch("src.universal_studio.engines.cpp3d_engine.compile_cpp_binary", return_value={"ok": True, "compiler": "clang++", "binary_path": "render_shot"}),
        patch("src.universal_studio.engines.cpp3d_engine.render_binary_to_mp4", side_effect=fake_render_mp4),
        patch("src.video_engine.lumreels_audio.synthesize_layered_soundtrack", return_value={"ok": False}),
        patch("src.video_engine.lumreels_audio.swap_video_audio", side_effect=fake_swap),
    ):
        res = engine.render(tmp_path / "proj", brief, vi, sb)

    assert res.status == "rendered"
    assert res.metadata["renderer"] == "cpp3d_software_rasterizer"
    assert res.metadata["cpp_style_id"] == "cpp_503"
    assert Path(res.output_path).is_file()


def test_cpp_styles_api_routes():
    client = TestClient(app)
    r_status = client.get("/api/cpp-styles/status")
    assert r_status.status_code == 200
    assert r_status.json()["total_styles"] == 630

    r_facets = client.get("/api/cpp-styles/facets")
    assert r_facets.status_code == 200
    assert "mood" in r_facets.json()["facets"]

    r_list = client.get("/api/cpp-styles?q=503&limit=5")
    assert r_list.status_code == 200
    assert r_list.json()["items"][0]["number"] == 503

    r_detail = client.get("/api/cpp-styles/503")
    assert r_detail.status_code == 200
    assert r_detail.json()["style"]["style_id"] == "cpp_503"

    r_still = client.get("/api/cpp-styles/503/still")
    assert r_still.status_code == 200
    assert r_still.headers["content-type"].startswith("image/webp")

    r_sample = client.get("/api/cpp-styles/503/sample")
    assert r_sample.status_code == 200
    assert r_sample.headers["content-type"].startswith("video/mp4")

    r_atlas = client.get("/api/cpp-styles/atlas")
    assert r_atlas.status_code == 200
    atlas_json = r_atlas.json()
    assert atlas_json["total"] == 630
    assert len(atlas_json["items"]) == 630
    assert "facets" in atlas_json
    assert atlas_json["sprite"]["url"] == "/api/cpp-styles/sprite-sheet"

    r_sheet = client.get("/api/cpp-styles/sprite-sheet")
    assert r_sheet.status_code == 200
    assert r_sheet.headers["content-type"].startswith("image/webp")
    assert len(r_sheet.content) > 50_000

    r_similar = client.get("/api/cpp-styles/503/similar?limit=6")
    assert r_similar.status_code == 200
    similar_items = r_similar.json()["items"]
    assert len(similar_items) == 6
    assert all(item["number"] != 503 for item in similar_items)

    r_source = client.get("/api/cpp-styles/503/source")
    assert r_source.status_code == 200
    source_json = r_source.json()
    assert source_json["number"] == 503
    assert len(source_json["files"]) >= 1


def test_autopilot_store_migrates_legacy_lumreels_config(tmp_path: Path):
    import json
    from src.autopilot.store import AutopilotStore, utc_now_iso

    store = AutopilotStore(db_path=tmp_path / "legacy_ap.db")
    with store._conn() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO automation_config (id, config_json, updated_at) VALUES (?, ?, ?)",
            (
                "default",
                json.dumps(
                    {
                        "visual_style_id": "lumreels_145",
                        "animation_skill": "stickman-video-director",
                        "animation_mode": "auto_character_first",
                        "video_model": "auto",
                    }
                ),
                utc_now_iso(),
            ),
        )
    migrated = store.get_config()
    assert migrated["visual_style_id"] == "cpp_auto"
    assert migrated["animation_skill"] == "cpp-3d-styles"
    assert migrated["animation_mode"] == "cpp3d"
    assert migrated["video_model"] == "cpp3d"


def test_native_renderer_take_detection_and_scene_selection(tmp_path: Path):
    from src.cpp_3d_styles.native_renderer import _detect_take_arg, select_scene_styles

    s503 = get_cpp_style(503)
    s100 = get_cpp_style(100)
    assert s503 and s100

    ext_503 = extract_cpp_style(503, tmp_path / "s503")
    assert _detect_take_arg(ext_503, s503) == "a"

    ext_100 = extract_cpp_style(100, tmp_path / "s100")
    assert _detect_take_arg(ext_100, s100) == s100["code"][-1]

    varied = select_scene_styles(
        s503,
        [
            {"purpose": "hook", "action": "wet neon tram"},
            {"purpose": "escalation", "action": "deep underwater kelp luminescence"},
            {"purpose": "payoff", "action": "golden canyon morning shadows"},
        ],
        auto_vary=True,
        topic="Nocturnal rain",
    )
    assert len(varied) == 3
    assert varied[0]["number"] == 503
    assert len({item["number"] for item in varied}) >= 2

    locked = select_scene_styles(
        s503,
        [{"purpose": "hook"}, {"purpose": "payoff"}],
        auto_vary=False,
        topic="Locked style",
    )
    assert all(item["number"] == 503 for item in locked)


def test_create_film_timeline_routes_to_cpp3d_when_available(tmp_path: Path):
    from src.video_engine import orchestrator

    fake_audio = type("AudioSpec", (), {"narration_wav_path": str(tmp_path / "voice.wav"), "segments": [], "model_dump": lambda self: {}})()
    (tmp_path / "voice.wav").write_bytes(b"RIFF" + b"\x00" * 64)
    fake_timeline = type("Timeline", (), {"total_duration_sec": 10.0, "video_track": [], "model_dump": lambda self: {}})()
    fake_bible = type("Bible", (), {"canonical_prompt_block": "hero", "model_dump": lambda self: {}})()
    sentinel = {"ok": True, "file_path": str(tmp_path / "out.mp4"), "model_history": [{"actual_engine": "cpp3d_software_rasterizer"}]}

    plan = {
        "topic": "Nocturnal street study",
        "format_type": "cpp_503",
        "visual_style": "cpp_503",
        "aspect_ratio": "9:16",
        "language": "English",
        "video_model": "auto",
        "total_duration_sec": 10.0,
        "scenes": [{"scene_index": 1, "scene_id": "s1", "narration": "Rain falls.", "duration_sec": 5.0}],
    }
    with (
        patch.object(orchestrator, "build_character_bible", return_value=fake_bible),
        patch.object(orchestrator, "_hydrate_shots_from_plan", return_value=[]),
        patch.object(orchestrator, "synthesize_aligned_scene_narration", return_value=fake_audio),
        patch.object(orchestrator, "write_synced_ass_and_subtitles", return_value=(tmp_path / "cap.ass", [])),
        patch.object(orchestrator, "build_master_timeline", return_value=fake_timeline),
        patch("src.universal_studio.engines.cpp3d_timeline.render_timeline_with_cpp3d", return_value=sentinel) as mock_cpp3d,
    ):
        res = orchestrator.execute_production_timeline(project_id="p1", plan=plan, job_id="j1", draft_mode=True)

    assert mock_cpp3d.called
    assert res["model_history"][0]["actual_engine"] == "cpp3d_software_rasterizer"



