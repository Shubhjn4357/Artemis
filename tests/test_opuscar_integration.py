"""Integration tests for Lemo-Opuscar 99-style mode-customizable system, ChatCut, Autopilot, Magi-2, RAEA, Antigravity & Qwen."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from src.opuscar_engine import (
    OPUSCAR_MODES,
    build_agent_execution_packs,
    compile_treatment,
    compute_readcheck_hold_sec,
    list_styles,
    render_opuscar_html_page,
    save_custom_style,
)
from src.video_engine.model_router import route_shot_provider
from src.video_engine.providers import list_all_providers
from src.video_engine.schemas import (
    ShotAnimationSpec,
    ShotCameraSpec,
    ShotCharacterSpec,
    ShotContinuitySpec,
    ShotEnvironmentSpec,
    StructuredShotPlan,
)
from src.video_studio.intent_and_config import parse_chat_intent
from src.video_studio.schemas import VideoProductionConfig
from src.web_studio.server import app


def test_opuscar_99_styles_and_modes_loaded():
    styles = list_styles(include_custom=False)
    assert len(styles) == 99
    assert "code_2d" in OPUSCAR_MODES
    assert "code_3d" in OPUSCAR_MODES
    assert "hyper_render_magi2" in OPUSCAR_MODES
    assert "hybrid_2d_3d" in OPUSCAR_MODES


def test_treatment_and_multi_agent_packs():
    treatment = compile_treatment(
        "How Magi-2 and RAEA render 2D/3D reels",
        style_query="blueprint",
        mode="code_2d",
        customizations={"bpm": 128, "palette": ["#18336B", "#E7F0F9", "#EF4444"]},
        duration_sec=36.0,
        aspect_ratio="9:16",
    )
    assert treatment["style"]["slug"] == "blueprint"
    assert treatment["mode"]["id"] == "code_2d"
    assert len(treatment["shot_list"]) >= 6
    assert all(s["duration_sec"] <= 3.1 for s in treatment["shot_list"])
    assert any(s["camera_move"] == "orbit" for s in treatment["shot_list"])
    assert len(treatment["sound_design_table"]) == len(treatment["shot_list"])
    assert compute_readcheck_hold_sec("Hello world") >= 1.8

    packs = build_agent_execution_packs(treatment)
    for agent_key in ("antigravity", "qwen", "magi_2", "raea", "opuscar_canvas"):
        assert agent_key in packs
    assert packs["magi_2"]["model_id"] == "sand-ai/MAGI-2-preview"
    assert packs["raea"]["repo"] == "https://github.com/shinyobjectz/raea.git"
    assert "Qwen/Qwen2.5-1.5B-Instruct" in packs["qwen"]["script_model"]

    html = render_opuscar_html_page(treatment)
    for contract in ("window.READY", "window.render", "window.DUR", "window.EV", "window.TEXTS"):
        assert contract in html


def test_custom_style_and_chat_intent_routing(tmp_path: Path, monkeypatch):
    import src.opuscar_engine.registry as reg

    monkeypatch.setattr(reg, "CUSTOM_STYLES_FILE", tmp_path / "custom_styles.json")
    saved = save_custom_style("impasto", "my-custom-impasto", {"palette": ["#111111", "#FACC15", "#38BDF8"]})
    assert saved["is_custom"] is True
    assert saved["base_style"] == "impasto"

    cfg = VideoProductionConfig()
    updated, _, _, _ = parse_chat_intent("Make a 9:16 reel in blueprint style using magi-2", cfg)
    assert updated.visual_style.video_model == "magi_2"
    assert updated.visual_style.template_id == "opuscar:blueprint"


def test_providers_and_api_endpoints():
    provs = list_all_providers()
    assert "magi_2" in provs
    assert "raea_engine" in provs
    assert provs["magi_2"].get_capabilities().native_audio_generation is True
    assert provs["raea_engine"].get_capabilities().text_to_video is True

    shot = StructuredShotPlan(
        scene_id="s1",
        scene_index=1,
        story_purpose="hook",
        visual_direction="Kinetic blueprint diagram",
        narration="Watch this",
        duration_target=5.0,
        character=ShotCharacterSpec(character_id="c1", action="presenting blueprint"),
        environment=ShotEnvironmentSpec(),
        camera=ShotCameraSpec(shot_type="close_up", movement="push_in"),
        animation=ShotAnimationSpec(primary_action="Drafting lines draw on"),
        continuity=ShotContinuitySpec(),
    )
    dec = route_shot_provider(shot, preferred_model="auto")
    assert dec.selected_provider in provs

    client = TestClient(app)
    r_styles = client.get("/api/opuscar/styles")
    assert r_styles.status_code == 200
    assert r_styles.json()["total"] >= 99

    r_direct = client.post(
        "/api/opuscar/direct",
        json={"topic": "Quantum Tunneling", "style_query": "swiss-motion", "mode": "hybrid_2d_3d"},
    )
    assert r_direct.status_code == 200
    body = r_direct.json()
    assert "antigravity" in body["agent_packs"]
    assert "qwen" in body["agent_packs"]

    r_chat = client.post(
        "/api/chatcut/command",
        json={"clip_id": "clip-1", "prompt": "Apply blueprint style in code_2d mode with antigravity #18336B #E7F0F9"},
    )
    assert r_chat.status_code == 200
    assert r_chat.json()["updated_settings"]["opuscar_style"] == "blueprint"
    assert r_chat.json()["updated_settings"]["render_mode"] == "code_2d"


def test_trend_finder_bridge_and_autopilot_discovery(tmp_path: Path):
    import json
    from src.autopilot.discovery import discover_15_candidates
    from src.autopilot.store import AutopilotStore
    from src.autopilot.trend_finder_bridge import (
        TREND_CATEGORIES,
        evaluate_evidence_corroboration,
        load_approved_feeds,
    )

    assert len(TREND_CATEGORIES) == 8
    assert sum(len(v) for v in TREND_CATEGORIES.values()) == 40

    feeds_file = tmp_path / "approved_feeds.json"
    feeds_file.write_text(
        json.dumps([{"url": "https://nasa.gov/feed/", "name": "NASA", "category_key": "A", "niche": "Space"}]),
        encoding="utf-8",
    )
    loaded = load_approved_feeds(feeds_file)
    assert len(loaded) == 1
    assert loaded[0]["opuscar_style"] == "flat-space-explainer"

    corrob = evaluate_evidence_corroboration([
        {"source_platform": "rss", "url": "https://www.nasa.gov/news/1"},
        {"source_platform": "rss", "url": "https://www.bbc.com/future/2"},
    ])
    assert corrob["evidence_status"] == "multiple_independent_publishers_found"
    assert corrob["independent_publisher_count"] == 2

    store = AutopilotStore(db_path=tmp_path / "ap_test.db")
    cands = discover_15_candidates(store, "cyc-test", offline_mode=True)
    assert len(cands) == 15
    assert all(c["primary_engine"] == "Wan-AI/Wan2.2-TI2V-5B-Diffusers" for c in cands)
    assert all(c["code_engine"] == "shinyobjectz/raea" for c in cands)
    assert all("opuscar_style" in c and "render_mode" in c for c in cands)


def test_duplicate_line_and_script_filter_and_2_3s_director_beats(tmp_path: Path):
    from src.animation_studio.script_tracker import deduplicate_lines, filter_duplicate_script, record_script

    db = tmp_path / "tracker.db"
    lines = [
        "Black holes spin near the speed of light.",
        "Black holes spin near the speed of light!",
        "Tidal forces stretch spacetime around the event horizon.",
    ]
    deduped, changes = deduplicate_lines(lines, topic="Black Holes", db_path=db)
    assert len(deduped) == 3
    assert len(changes) == 1
    assert deduped[0] != deduped[1]

    record_script("ep-1", "test", "Black Holes", deduped, db_path=db)
    res = filter_duplicate_script(
        "Black Holes",
        deduped,
        alternatives=["Neutron Stars"],
        db_path=db,
    )
    assert res["topic"] == "Neutron Stars"
    assert res["unique"] is True

