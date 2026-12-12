"""
End-to-End Integration Tests for NEXUS Viral Autopilot (Phases 1-12).
Verifies 15-candidate discovery, 3-stage tournament, kill switch, idempotency,
real FFmpeg 1080x1920 MP4 rendering + FFprobe QA, learning feedback, and API routes.
"""

from __future__ import annotations

from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from src.autopilot.coordinator import disable_autopilot, enable_autopilot, run_autopilot_cycle
from src.autopilot.discovery import discover_15_candidates
from src.autopilot.learning import get_niche_learning_weights, record_performance_snapshot
from src.autopilot.models_orchestrator import benchmark_installed_models
from src.autopilot.publisher import publish_artifact_idempotent
from src.autopilot.qa_and_metadata import generate_platform_metadata, run_automated_qa
from src.autopilot.store import AutopilotStore
from src.autopilot.tournament import run_three_stage_tournament, score_candidate_100
from src.autopilot.story_engine import build_story_plan
from src.web_studio.server import app
from src.web_studio import routes_automation


def test_discovery_and_three_stage_tournament(tmp_path: Path):
    store = AutopilotStore(db_path=tmp_path / "autopilot_test.db")
    candidates = discover_15_candidates(store, "cyc-1", offline_mode=True)
    assert len(candidates) == 15
    assert len([c for c in candidates if c["batch"] == "A"]) == 5
    assert len([c for c in candidates if c["batch"] == "B"]) == 5
    assert len([c for c in candidates if c["batch"] == "C"]) == 5

    # Hard copyright gate rejects unauthorized sources even if popular
    blocked = score_candidate_100({"rights_cleared": False, "measured_views": 1000000})
    assert blocked["eligible"] is False and blocked["total_score"] == 0.0

    t_res = run_three_stage_tournament(store, "cyc-1", candidates)
    assert len(t_res["stage1_finalists"]) == 9
    assert len(t_res["stage2_top3"]) == 3
    assert t_res["winner"]["niche_name"]
    assert len(t_res["alternatives"]) == 2
    assert len(t_res["opportunity"]["alternatives"]) == 2


def test_duplicate_story_is_rejected_before_rendering(tmp_path: Path, monkeypatch):
    store = AutopilotStore(db_path=tmp_path / "duplicate_story.db")
    tracker = __import__("src.animation_studio.script_tracker", fromlist=["script_tracker"])
    from src.video_engine import orchestrator as video_orchestrator
    seeded = {"value": False}

    def seed_history():
        seeded["value"] = True

    def repeated_topic(topic, lines, **_kwargs):
        assert seeded["value"], "published history must be seeded before duplicate validation"
        assert lines, "the generated narration must be checked before rendering"
        return True, "Exact script already exists"

    def fixture_blueprint(**kwargs):
        return {
            "topic": kwargs["prompt"],
            "winning_hook": "A lighthouse moves inland while its shadow stays on the cliff.",
            "generation_backend": "local_test_fixture",
            "research_sources": [],
            "scenes": [
                {
                    "purpose": f"beat_{idx}",
                    "duration_sec": 6,
                    "narration": f"A unique story beat number {idx} advances the lighthouse mystery.",
                    "action": f"The keeper investigates clue {idx}",
                    "location": f"coastal room {idx}",
                    "props": [f"clue {idx}"],
                }
                for idx in range(5)
            ],
        }

    monkeypatch.setattr(tracker, "seed_from_published_records", seed_history)
    monkeypatch.setattr(tracker, "is_repetitive", repeated_topic)
    monkeypatch.setattr(video_orchestrator, "prepare_production_blueprint", fixture_blueprint)

    with pytest.raises(RuntimeError, match="before rendering: Exact script already exists"):
        build_story_plan(
            store,
            {
                "id": "duplicate-opportunity",
                "topic": "A previously published story",
                "niche_name": "Test",
                "selected_format": "educational_short",
                "alternatives": [{"title": "An angle label is not a new topic"}],
            },
        )


def test_continuous_loop_retries_after_duplicate_topic(monkeypatch):
    class FakeStore:
        def __init__(self):
            self.events = []

        def get_config(self):
            return {"enabled": True, "research_interval_hours": 6}

        def log_event(self, stage, message, **kwargs):
            self.events.append((stage, message))

    store = FakeStore()
    outcomes = iter(({"status": "duplicate_skipped"}, {"status": "completed"}))
    calls = []

    def fake_cycle(*args, **kwargs):
        calls.append(kwargs)
        result = next(outcomes)
        if result["status"] == "completed":
            routes_automation._cycle_wake.set()
        return result

    monkeypatch.setattr(routes_automation, "get_autopilot_store", lambda: store)
    monkeypatch.setattr(routes_automation, "run_autopilot_cycle", fake_cycle)
    routes_automation._run_cycle_bg(continuous=True)

    assert len(calls) == 2
    assert any(stage == "DUPLICATE_RETRY" for stage, _ in store.events)


def test_full_cycle_ffmpeg_render_ffprobe_qa_and_kill_switch(tmp_path: Path, monkeypatch):
    # Keep this integration fixture focused on render/QA/kill-switch behavior.
    # The story is explicitly original fantasy, so no fabricated research or
    # source citations can accidentally make a true story appear verified.
    from src.autopilot import coordinator as coordinator_module
    from src.animation_studio import script_tracker

    # The end-to-end fixture intentionally repeats the same authored script on
    # repeated local runs. Give this test its own history DB so only production
    # history, not a prior pytest invocation, controls duplicate protection.
    tracker_db = tmp_path / "script-tracker.db"
    monkeypatch.setattr(
        coordinator_module,
        "record_script_if_unique",
        lambda *args, **kwargs: script_tracker.record_script_if_unique(
            *args, **kwargs, db_path=tracker_db
        ),
    )

    def fixture_fantasy_story(_store, opportunity, target_duration=42):
        scenes = [
            ("hook", "At midnight, the lighthouse moves inland, but its shadow stays on the cliff.", "The keeper spots the moving tower through a brass telescope", "storm cliff", ["lighthouse", "telescope"]),
            ("clue", "Each flash lands on a different rock, while the keeper's map marks one fixed point.", "He compares the beacon sweep with a hand-drawn island map", "lamp room", ["beacon", "island map"]),
            ("escalation", "He pins the stars above the map, and the coastline slips beneath every mark.", "He aligns a star chart over the shifting shoreline", "chart table", ["star chart", "compass"]),
            ("reveal", "The island is drifting under the waves; the tower never left its foundation.", "He watches the island model slide while the lighthouse base stays anchored", "model workshop", ["island model", "foundation marker"]),
            ("payoff", "At dawn, he redraws the coast, and the beam finds tomorrow's shore first.", "He updates the logbook as dawn reveals the new coastline", "lighthouse balcony", ["logbook", "coastline"]),
        ]
        duration = float(target_duration or 45) / len(scenes)
        return {
            "id": "fixture-original-fantasy-story",
            "opportunity_id": opportunity["id"],
            "topic": "The Lighthouse That Moved Inland",
            "niche_name": "Original Fantasy",
            "format_type": "hybrid_2d_3d_story",
            "visual_style": "hybrid_2d_3d_story",
            "production_mode": "character_driven_story",
            "story_backend": "local_test_story_fixture",
            "generation_backend": "local_test_story_fixture",
            "story_mode": "fantasy",
            "winning_hook": scenes[0][1],
            "aspect_ratio": "9:16",
            "language": "en",
            "voice_id": "en-US-GuyNeural",
            "caption_style_id": "kinetic_yellow_pop",
            "character_profile": "A lighthouse keeper in a mustard raincoat, dark curly hair, and blue trousers.",
            "character_preset": "paper_billions_hero",
            "animation_mode": "auto_character_first",
            "video_model": "auto",
            "research_sources": [],
            "facts": [],
            "total_duration_sec": duration * len(scenes),
            "scenes": [
                {
                    "scene_index": idx,
                    "start_sec": duration * (idx - 1),
                    "duration_sec": duration,
                    "purpose": purpose,
                    "narration": narration,
                    "caption_text": narration,
                    "action": action,
                    "visual_direction": f"{action}; {location}; interact with {', '.join(props)}",
                    "location": location,
                    "props": props,
                    "emotion": "curious",
                    "camera": {"movement": "push_in" if idx == 1 else "tracking"},
                }
                for idx, (purpose, narration, action, location, props) in enumerate(scenes, start=1)
            ],
        }

    monkeypatch.setattr(coordinator_module, "build_story_plan", fixture_fantasy_story)
    store = AutopilotStore(db_path=tmp_path / "autopilot_full.db")

    # 1. Kill switch blocks cycle when disabled unless forced
    res_paused = run_autopilot_cycle(store, offline_research=True, skip_publish=True, force_run=False)
    assert res_paused["status"] == "paused"

    # 2. Enable and run full cycle including real FFmpeg 1080x1920 MP4 + FFprobe QA
    enable_autopilot(store)
    result = run_autopilot_cycle(store, offline_research=True, skip_publish=True)
    assert result["status"] == "completed"
    assert result["qa"]["passed"] is True
    assert result["qa"]["probe"]["width"] == 1080
    assert result["qa"]["probe"]["height"] == 1920
    assert Path(result["artifact"]["file_path"]).exists()

    meta = generate_platform_metadata(result["qa"] and {"niche_name": result["winner"]["niche_name"], "topic": result["opportunity"]["topic"], "winning_hook": "Test hook"})
    assert "youtube" in meta and "instagram" in meta

    # 3. Disable (kill switch) prevents queued publishing from running
    disable_autopilot(store)
    pub_blocked = publish_artifact_idempotent(
        store,
        artifact_id=result["artifact"]["artifact_id"],
        file_path=result["artifact"]["file_path"],
        metadata=result["metadata"],
        platforms={"youtube": True, "instagram": True},
    )
    assert pub_blocked[0]["status"] == "aborted_kill_switch"

    # 4. Learning feedback updates niche weights
    record_performance_snapshot(store, "Human Psychology", "curiosity_gap", "educational_short", "youtube", views=5000, retention_pct=78.0, shares=40)
    weights = get_niche_learning_weights(store)
    assert weights["Human Psychology"] > 0

    # 5. Model benchmark records all installed/recommended models (including Magi-2)
    from src.web_studio.hf_gpu_service import RECOMMENDED_MODELS

    bms = benchmark_installed_models(store, run_live_load=False)
    assert len(bms) == len(RECOMMENDED_MODELS)
    assert len(bms) >= 5


def test_automation_api_routes():
    client = TestClient(app)
    for path in (
        "/api/automation/status",
        "/api/automation/research/latest",
        "/api/automation/research/candidates",
        "/api/automation/ideas",
        "/api/automation/videos",
        "/api/automation/publishing",
        "/api/automation/events",
        "/api/automation/models/health",
        "/api/automation/performance",
    ):
        r = client.get(path)
        assert r.status_code == 200, f"{path} failed: {r.text}"

    assert client.post("/api/automation/disable").status_code == 200
    assert client.post("/api/automation/models/benchmark").status_code == 200

    sync_res = client.post(
        "/api/automation/sync-tokens",
        json={
            "connections": [
                {
                    "platform": "youtube",
                    "username": "testchannel",
                    "account_id": "UC123",
                    "access_token": "ya29.test_token",
                    "refresh_token": "1//test_refresh",
                }
            ]
        },
    )
    assert sync_res.status_code == 200
    assert "youtube" in sync_res.json()["synced"]



def test_magi2_preview_registered_and_engine_router():
    from src.web_studio.hf_gpu_service import RECOMMENDED_MODELS, run_gpu_video_generation
    from src.autopilot.engine_router import get_pipeline_engine_map
    from src.autopilot.qa_and_metadata import build_ffmpeg_seo_metadata_args

    ids = {m["id"] for m in RECOMMENDED_MODELS}
    assert "sand-ai/MAGI-2-preview" in ids

    bad = run_gpu_video_generation("test prompt", model_id="invalid/model")
    assert bad["ok"] is False

    engine_map = get_pipeline_engine_map()
    assert engine_map["ok"] is True
    assert "editing_and_encoding" in engine_map["stages"]
    assert "ai_video_generation" in engine_map["stages"]
    assert engine_map["stages"]["ai_video_generation"]["primary"] == "Wan 2.2 Diffusers (internal local runtime)"
    assert "No ComfyUI" in engine_map["stages"]["ai_video_generation"]["notes"]
    assert "paid video API is used" in engine_map["stages"]["ai_video_generation"]["notes"]

    meta_args = build_ffmpeg_seo_metadata_args({
        "title": "Test Viral Short",
        "description": "Auto-generated reel",
        "tags": ["ai", "shorts", "viral"],
    })
    assert "-metadata" in meta_args
    assert "title=Test Viral Short" in meta_args
    assert "keywords=ai, shorts, viral" in meta_args



def test_multi_branch_queueing(tmp_path: Path):
    from src.autopilot.discovery import discover_15_candidates
    from src.autopilot.tournament import run_three_stage_tournament
    from src.autopilot.video_producer import resolve_aspect_dimensions

    store = AutopilotStore(db_path=tmp_path / "autopilot_branches.db")
    cands = discover_15_candidates(store, "cyc-branch", offline_mode=True)
    res = run_three_stage_tournament(store, "cyc-branch", cands)
    assert len(res["branch_winners"]) == 3
    with store._conn() as conn:
        queued_count = conn.execute("SELECT COUNT(*) FROM content_opportunities WHERE status='queued'").fetchone()[0]
    assert queued_count >= 2
    assert resolve_aspect_dimensions("16:9") == (1920, 1080)
    assert resolve_aspect_dimensions("1:1") == (1080, 1080)
    assert resolve_aspect_dimensions("9:16") == (1080, 1920)
