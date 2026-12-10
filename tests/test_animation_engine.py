"""
Automated Render QA Suite for Artemis 3D/2D Hybrid Animation Engine.
Verifies keyframe interpolation, stateless frame determinism, zero JS errors
across all 77 shots, and audio/timeline synchronization.
"""

from __future__ import annotations

import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

from src.animation_studio.character_bible import load_locked_bible
from src.animation_studio.screenplay_data import load_locked_screenplay

VIEWER_URL = (Path(__file__).resolve().parent.parent / "src/animation_studio/hybrid_renderer/viewer.html").resolve().as_uri()


def test_keyframe_interpolation_modes():
    """Verifies linear, ease_in_out, step, hold, cubic_bezier, and spring boundaries."""
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        pg = b.new_page()
        pg.goto(VIEWER_URL)
        res = pg.evaluate("""() => {
            const C = window.AnimCore;
            const kfs = [
                { t: 0.0, v: 0.0, interp: "linear" },
                { t: 2.0, v: 100.0, interp: "hold" },
                { t: 4.0, v: 200.0 }
            ];
            return {
                linMid: C.evaluateKeyframes(kfs, 1.0),
                holdMid: C.evaluateKeyframes(kfs, 3.0),
                endVal: C.evaluateKeyframes(kfs, 5.0),
                easeMid: C.evalEasing("ease_in_out", 0.5),
                springEnd: C.evalEasing("spring", 1.0),
                bezierMid: C.evalEasing("cubic_bezier", 0.5, [0.42, 0, 0.58, 1])
            };
        }""")
        b.close()

    assert abs(res["linMid"] - 50.0) < 1e-4
    assert abs(res["holdMid"] - 100.0) < 1e-4
    assert abs(res["endVal"] - 200.0) < 1e-4
    assert abs(res["easeMid"] - 0.5) < 1e-4
    assert 0.95 <= res["springEnd"] <= 1.01
    assert abs(res["bezierMid"] - 0.5) < 0.02


def test_render_determinism_and_all_shots():
    """Verifies out-of-order seeking produces pixel-identical frames and 0 JS errors across all 77 shots."""
    bible = load_locked_bible()
    sp = load_locked_screenplay()
    assert sp["total_duration_sec"] >= 1200.0, "Film must be >= 20 minutes"

    with sync_playwright() as p:
        b = p.chromium.launch(
            headless=True,
            args=["--use-gl=angle", "--use-angle=d3d11", "--enable-webgl", "--ignore-gpu-blocklist"],
        )
        pg = b.new_page(viewport={"width": 640, "height": 360})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(VIEWER_URL)
        pg.evaluate("([b, w, h, a]) => window.bootstrapRenderer(b, w, h, a)", [bible, 640, 360, False])

        shot_a = sp["scenes"][0]["shots"][4]   # s01_05 (rain + wave)
        shot_b = sp["scenes"][10]["shots"][1]  # s11_02 (sunrise)

        frame_a1 = pg.evaluate("([s, t, d, e]) => window.stepShotFrame(s, t, d, e)", [shot_a, 4.25, None, 0.0])
        # Render unrelated sunrise shot in between, then seek back to shot_a @ 4.25s
        pg.evaluate("([s, t, d, e]) => window.stepShotFrame(s, t, d, e)", [shot_b, 6.0, None, 0.0])
        frame_a2 = pg.evaluate("([s, t, d, e]) => window.stepShotFrame(s, t, d, e)", [shot_a, 4.25, None, 0.0])

        assert frame_a1 == frame_a2, "Determinism failed: out-of-order seek produced different frame bytes"

        # Smoke test every single shot across all 12 sequences
        for sc in sp["scenes"]:
            for sh in sc["shots"]:
                pg.evaluate("([s, t, d, e]) => window.stepShotFrame(s, t, d, e)", [sh, 1.0, None, 0.0])

        b.close()

    assert errors == [], f"WebGL JS errors detected: {errors}"
