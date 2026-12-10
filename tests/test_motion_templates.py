"""Tests for AwesomeClaude 17-style customizable motion templates and API routes."""

import numpy as np
from fastapi.testclient import TestClient

from src.universal_studio.effects_engine import EFFECT_REGISTRY, easing_value, plan_dynamic_effects_for_video, search_effects
from src.universal_studio.effects_renderer import (
    apply_chromatic_aberration,
    apply_duotone,
    apply_dutch_angle_frame,
    apply_film_grain,
    apply_halation_bloom,
    apply_handheld_frame,
    apply_ken_burns_frame,
    apply_vhs_crt,
    apply_vignette,
    blend_transition_frames,
)
from src.universal_studio.motion_templates import get_motion_template, list_motion_templates
from src.web_studio.server import app


def test_all_17_awesomeclaude_templates_listed():
    templates = list_motion_templates()
    assert len(templates) == 17
    ids = {t["id"] for t in templates}
    assert {"swiss_grid", "flat_vector", "dark_keynote", "living_screencast", "vertical_captions"} <= ids
    for t in templates:
        assert "palette" in t and "rules" in t and "avoid" in t and "customizable_props" in t


def test_get_motion_template_fallback_and_exact():
    dk = get_motion_template("dark_keynote")
    assert dk["id"] == "dark_keynote"
    assert dk["palette"]["accent"] == "#ff5a1f"
    fb = get_motion_template("nonexistent_style")
    assert fb["id"] == "swiss_grid"


def test_templates_api_endpoint():
    client = TestClient(app)
    res = client.get("/api/universal-studio/templates")
    assert res.status_code == 200
    data = res.json()
    assert len(data["templates"]) == 17


def test_effects_engine_registry_math_and_api():
    assert easing_value("linear", 0.5) == 0.5
    assert easing_value("spring", 1.0) == 1.0
    assert len(search_effects(category="camera")) >= 2
    plan = plan_dynamic_effects_for_video(25.7, [2.1, 14.92, 16.82, 21.46], "FreeVideo AI")
    assert plan["total_beats"] >= 8
    client = TestClient(app)
    r = client.get("/api/universal-studio/effects?category=subject_aware")
    assert r.status_code == 200
    assert any(e["id"] == "text_behind_subject" for e in r.json()["effects"])
    rt = client.get("/api/universal-studio/reel-templates")
    assert rt.status_code == 200
    assert any(t["id"] == "studio_slate_reel" for t in rt.json()["reel_templates"])


def test_all_seven_effect_families_and_renderers():
    cats = {e.category for e in EFFECT_REGISTRY}
    assert cats == {"camera", "depth_3d", "transitions", "motion_graphics", "typography", "vfx", "subject_aware"}
    frame_a = np.full((120, 90, 3), 120, dtype=np.uint8)
    frame_b = np.full((120, 90, 3), 220, dtype=np.uint8)
    for fn in (
        apply_ken_burns_frame(frame_a, 0.5),
        apply_dutch_angle_frame(frame_a, 0.5),
        apply_handheld_frame(frame_a, 1.0),
        apply_film_grain(frame_a, 3),
        apply_chromatic_aberration(frame_a, 3),
        apply_vhs_crt(frame_a, 9),
        apply_halation_bloom(frame_b),
        apply_vignette(frame_a),
        apply_duotone(frame_a),
        blend_transition_frames(frame_a, frame_b, 0.5, "circle_reveal"),
        blend_transition_frames(frame_a, frame_b, 0.5, "linear_wipe"),
        blend_transition_frames(frame_a, frame_b, 0.5, "rgb_split_transition"),
    ):
        assert fn.shape == frame_a.shape and fn.dtype == np.uint8
