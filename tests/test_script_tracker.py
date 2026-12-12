from pathlib import Path
from fastapi.testclient import TestClient

from src.animation_studio.script_tracker import (
    filter_duplicate_script,
    is_repetitive,
    pick_unique_topic,
    record_script,
    record_script_if_unique,
)
from src.web_studio.server import app


def test_script_tracker_blocks_repetitive_topics_and_scripts(tmp_path: Path):
    db = tmp_path / "tracker.db"
    lines = [
        "Earth spins at 1,670 kilometers per hour right now.",
        "Suddenly, the planet brakes to a dead stop.",
        "Everything launches sideways at supersonic speed.",
    ]
    rep0, _ = is_repetitive("What If Earth Stopped Spinning?", lines, db_path=db)
    assert rep0 is False

    record_script("ep_1", "what_if", "What If Earth Stopped Spinning?", lines, db_path=db)

    # 1. Exact topic duplicate
    rep1, reason1 = is_repetitive("what if earth stopped spinning", ["Completely new line."], db_path=db)
    assert rep1 is True and "already used" in reason1

    # 2. Near-duplicate script (>=78% overlap)
    rep2, reason2 = is_repetitive(
        "Different Title",
        [
            "Earth spins at 1,670 kilometers per hour right now.",
            "Suddenly, the planet brakes to a dead stop!",
            "Everything launches sideways at supersonic speed.",
        ],
        db_path=db,
    )
    assert rep2 is True and ("similar" in reason2 or "Exact script" in reason2)

    # 3. Fresh topic passes
    chosen = pick_unique_topic(["What If Earth Stopped Spinning?", "What If Clouds Were Solid?"], db_path=db)
    assert chosen == "What If Clouds Were Solid?"

    # The same person/topic can support a different story; exact and
    # near-duplicate scripts still remain blocked.
    fresh_angle = [
        "A young performer practiced character voices alone after school.",
        "Small animation roles taught him how timing changes a performance.",
        "Years later, a cast recording connected those early experiments to a larger audience.",
    ]
    reused_topic = filter_duplicate_script(
        "What If Earth Stopped Spinning?",
        fresh_angle,
        db_path=db,
        allow_topic_reuse=True,
    )
    assert reused_topic["unique"] is True
    repeated_script = filter_duplicate_script(
        "What If Earth Stopped Spinning?",
        lines,
        db_path=db,
        allow_topic_reuse=True,
    )
    assert repeated_script["unique"] is False


def test_atomic_record_rechecks_duplicate_script_before_delivery(tmp_path: Path):
    db = tmp_path / "autopilot_atomic_tracker.db"
    lines = [
        "A glass lighthouse appears beyond the storm clouds.",
        "Each flash reveals another ship following the same impossible route.",
        "The keeper discovers the beam is tracing a map under the sea.",
    ]

    first, first_reason = record_script_if_unique(
        "story-1", "autopilot", "The lighthouse beneath the sea", lines, db, allow_topic_reuse=True
    )
    second, second_reason = record_script_if_unique(
        "story-2", "autopilot", "The lighthouse beneath the sea", lines, db, allow_topic_reuse=True
    )

    assert first is True and first_reason == "Recorded"
    assert second is False and "Exact script" in second_reason


def test_api_script_history_seeded_from_published():
    c = TestClient(app)
    r = c.get("/api/blocktoon/script-history")
    assert r.status_code == 200
    hist = r.json()["history"]
    assert isinstance(hist, list)
    assert all({"id", "episode_id", "mode", "topic", "script_hash", "created_at"} <= set(row) for row in hist)
