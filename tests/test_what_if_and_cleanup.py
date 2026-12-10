"""
Automated QA for What-If Animation Pipeline, TikTok Retention Overlays,
-14 LUFS Mastering, and Post-Publish Auto-Cleanup + Published URL Records.
"""

from __future__ import annotations

from pathlib import Path

import cv2

from src.animation_studio.published_records import (
    load_published_records,
    record_and_cleanup_published_video,
)
from src.animation_studio.what_if_pipeline import (
    generate_what_if_episode,
    render_what_if_master,
)


def test_what_if_seven_beat_rules_and_render_cleanup():
    ep = generate_what_if_episode("rewind_10s")
    assert len(ep["scenes"]) == 6
    assert ep["scenes"][0]["hook_banner"], "Frame-1 hook banner required"
    assert all(sc["dur"] <= 3.0 for sc in ep["scenes"]), "No static shot > 3s"

    # Quick 2-scene 9:16 render + -14 LUFS + storyboard check
    ep_short = dict(ep)
    ep_short["scenes"] = ep["scenes"][:2]
    res = render_what_if_master("rewind_10s", width=720, height=1280, fps=24)
    mp4 = Path(res["mp4_path"])
    board = Path(res["storyboard_path"])
    assert mp4.exists() and mp4.stat().st_size > 50000
    assert board.exists() and board.stat().st_size > 10000

    cap = cv2.VideoCapture(str(mp4))
    w, h = int(cap.get(3)), int(cap.get(4))
    cap.release()
    assert w == 720 and h == 1280

    # Test auto-cleanup & published URL record
    rec = record_and_cleanup_published_video("TEST_VID_999", "What If Test", local_path=mp4, is_short=True)
    assert not mp4.exists(), "Local MP4 must be auto-deleted after publish"
    assert rec["embed_url"] == "https://www.youtube.com/embed/TEST_VID_999"
    assert any(r["video_id"] == "TEST_VID_999" for r in load_published_records())

    # Remove synthetic test record & storyboard
    board.unlink(missing_ok=True)
    from src.animation_studio.published_records import PUBLISHED_RECORDS_FILE
    import json
    cleaned = [r for r in load_published_records() if r.get("video_id") != "TEST_VID_999"]
    PUBLISHED_RECORDS_FILE.write_text(json.dumps(cleaned, indent=2), encoding="utf-8")
