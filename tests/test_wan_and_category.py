"""Unit tests for Wan 2.2 GGUF animation pipeline, 10+ voices/language, style cards, and Autopilot Research Category + run-once."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from src.autopilot.discovery import discover_15_candidates
from src.autopilot.publisher import publish_artifact_idempotent
from src.autopilot.store import AutopilotStore
from src.autopilot.story_engine import build_story_plan
from src.autopilot.tournament import run_three_stage_tournament
from src.video_studio.comedy_canvas_renderer import render_character_anchor_png
from src.video_studio.registries import CAPTION_STYLES, VOICE_REGISTRY, resolve_tts_voice
from src.video_studio.schemas import VisualStyleConfig
from src.video_studio.template_recipes import STYLE_TEMPLATES, get_template_recipe
from src.video_studio.wan_animator import (
    build_comfyui_wan22_workflow,
    build_wan22_5layer_prompt,
    build_wan22_negative_prompt,
    enforce_4n_plus_1_frames,
    resolve_character_anchor_prompt,
    split_scene_into_chunks,
)
from src.web_studio.server import app


def test_wan22_4n_plus_1_and_workflow(tmp_path: Path):
    assert enforce_4n_plus_1_frames(5.0) == 81
    assert enforce_4n_plus_1_frames(15.0) == 81
    for dur in (2.1, 3.2, 4.4, 5.0):
        frames = enforce_4n_plus_1_frames(dur)
        assert frames <= 81 and (frames - 1) % 4 == 0

    assert split_scene_into_chunks(9.0) == [5.0, 4.0]
    assert "3D render" in build_wan22_negative_prompt("paper_billions_comedy")
    assert "utility jacket" in resolve_character_anchor_prompt("cel_anime_hero").lower()

    p, n = build_wan22_5layer_prompt(
        topic="Indus Valley",
        style_id="paper_billions_comedy",
        character_profile="2D Chibi Explorer",
        environment_context="Misty ancient brickwork ruins",
        narration="The city drainage beat medieval Europe by centuries.",
        purpose="hook",
        camera_movement="dolly_in",
        scene_idx=1,
    )
    assert "Medium close-up" in p and "2D Chibi Explorer" in p

    wf = build_comfyui_wan22_workflow(image_filename="anchor.png", prompt=p, negative_prompt=n, num_frames=81)
    assert wf["1"]["class_type"] == "UnetLoaderGGUF"
    assert wf["8"]["inputs"]["length"] == 81
    assert wf["10"]["inputs"]["cfg"] == 1.0

    anchor = render_character_anchor_png(
        tmp_path / "anchor.png",
        640,
        360,
        get_template_recipe("paper_billions_comedy"),
        caption="Anchor sheet check",
    )
    assert anchor is not None and anchor.exists() and anchor.stat().st_size > 1000


def test_voices_10_plus_per_language_and_clean_style_names():
    for lang in ("English", "Hinglish", "Hindi", "Spanish", "French", "German", "Japanese"):
        matches = [v for v in VOICE_REGISTRY if v["language"].lower().startswith(lang.lower())]
        assert len(matches) >= 10, f"Expected >= 10 voices for {lang}, got {len(matches)}"
    for v in VOICE_REGISTRY:
        speaker, rate, pitch = resolve_tts_voice(v["voice_id"])
        assert speaker.endswith("Neural")
        assert rate and pitch

    assert len(CAPTION_STYLES) >= 30
    banned_brand_names = ("paper billions", "geoglobe", "historychapter", "kurzgesagt", "oversimplified")
    for st in STYLE_TEMPLATES:
        low_name = st["name"].lower()
        assert not any(b in low_name for b in banned_brand_names), f"Brand leaked in style name: {st['name']}"


def test_visual_style_config_defaults():
    cfg = VisualStyleConfig()
    assert cfg.animation_mode == "auto_character_first"
    custom = VisualStyleConfig(
        animation_mode="wan22_i2v_comfy",
        character_preset="cel_anime_hero",
        negative_prompt="morphing face, frozen frame",
    )
    assert custom.character_preset == "cel_anime_hero"


def test_autopilot_research_category_and_run_once_publish(tmp_path: Path, monkeypatch):
    import src.autopilot.store as ap_store_mod
    import src.web_studio.routes_automation as routes_auto

    db_path = tmp_path / "autopilot_cat.db"
    st = AutopilotStore(db_path=db_path)
    monkeypatch.setattr(ap_store_mod, "_store_singleton", st)
    monkeypatch.setattr(routes_auto, "get_autopilot_store", lambda: st)

    client = TestClient(app)
    res = client.patch(
        "/api/automation/config",
        json={
            "research_category": "ancient civilization",
            "animation_mode": "canvas_2d_character",
            "character_preset": "geoglobe_mascot",
            "negative_prompt": "frozen frame, static b-roll",
        },
    )
    assert res.status_code == 200
    cfg = res.json()["config"]
    assert cfg["research_category"] == "ancient civilization"
    assert cfg["animation_mode"] == "canvas_2d_character"

    cands = discover_15_candidates(st, "cyc-anc", offline_mode=True)
    assert len(cands) == 15
    assert all("ancient civilization" in c["category"].lower() for c in cands)

    tourn = run_three_stage_tournament(st, "cyc-anc", cands)
    opp = tourn["opportunity"]
    assert "ancient civilization" in opp["topic"].lower()

    plan = build_story_plan(st, opp, target_duration=35)
    assert plan["research_category"] == "ancient civilization"
    assert plan["animation_mode"] == "canvas_2d_character"
    assert plan["character_preset"] == "geoglobe_mascot"
    assert plan["negative_prompt"] == "frozen frame, static b-roll"
    assert len(plan["scenes"]) >= 4

    # Master switch is OFF by default; run-once (force_publish=True) must NOT abort at kill switch
    pub_forced = publish_artifact_idempotent(
        st,
        artifact_id="art-test",
        file_path=str(tmp_path / "missing.mp4"),
        metadata={"youtube": {"title": "Test"}, "instagram": {"caption": "Test"}},
        platforms={"youtube": False, "instagram": False},
        force_publish=True,
    )
    assert not any(p.get("status") == "aborted_kill_switch" for p in pub_forced)


def test_category_relevance_filter_rejects_offtopic_trends():
    from src.autopilot.discovery import _is_relevant_to_category
    assert _is_relevant_to_category("Ben 10 Omnitrix Alien Transformation Guide", "Cartoon ben10") is True
    assert _is_relevant_to_category("Dafne Keen X-23 Casting Update", "Cartoon ben10") is False


def test_safe_float_sec_and_storyboard_resilience():
    from src.video_studio.generation_and_export import _safe_float_sec
    assert _safe_float_sec("5s") == 5.0
    assert _safe_float_sec("approx 4.5 seconds") == 4.5
    assert _safe_float_sec(None, default=6.0) == 6.0
