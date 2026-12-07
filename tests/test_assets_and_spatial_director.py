"""
Unit tests for Google Drive Asset Catalog API and Smart Asset Director.
Verifies asset indexing, search filtering, spatial placement planning, and pipeline integration.
"""

from pathlib import Path
from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient

from src.config import ASSETS_DIR
from src.viral.smart_asset_director import SmartAssetDirector
from src.viral.v05_motion_graphics import extract_semantic_overlay_events
from src.web_studio.server import app

client = TestClient(app)


def test_asset_catalog_api_pagination_and_total():
    """Verifies GET /api/assets/catalog returns 76+ indexed Google Drive assets."""
    resp = client.get("/api/assets/catalog?limit=50&offset=0")
    assert resp.status_code == 200
    data = resp.json()
    assert "assets" in data
    assert data["total"] >= 76
    assert len(data["assets"]) == 50

    first = data["assets"][0]
    assert "id" in first
    assert "drive_url" in first
    assert "drive.google.com" in first["drive_url"]
    assert "category" in first


def test_asset_catalog_api_search_and_category_filter():
    """Verifies searching and category filtering on external assets."""
    # Filter by category
    resp = client.get("/api/assets/catalog?category=Plugins %26 Scripts")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] > 0
    assert all(a["category"] == "Plugins & Scripts" for a in data["assets"])

    # Search by keyword
    resp_search = client.get("/api/assets/catalog?search=widget")
    assert resp_search.status_code == 200
    search_data = resp_search.json()
    assert search_data["total"] > 0
    assert any("widget" in a["title"].lower() for a in search_data["assets"])


def test_asset_categories_summary_endpoint():
    """Verifies GET /api/assets/categories aggregates categories with non-zero counts."""
    resp = client.get("/api/assets/categories")
    assert resp.status_code == 200
    data = resp.json()
    assert "categories" in data
    assert "total_assets" in data
    assert data["total_assets"] >= 76

    cats = {c["name"]: c["count"] for c in data["categories"]}
    assert "Editing Assets" in cats
    assert "Plugins & Scripts" in cats


def test_asset_details_and_apply_endpoint():
    """Verifies getting single asset by id and applying it to a project."""
    # Lookup by ID
    resp = client.get("/api/assets/100-ui-widgets-pack-animated-interface-elements")
    assert resp.status_code == 200
    asset = resp.json()
    assert asset["id"] == "100-ui-widgets-pack-animated-interface-elements"
    assert "drive_url" in asset

    # Apply asset
    apply_resp = client.post("/api/assets/apply", json={
        "asset_id": "100-ui-widgets-pack-animated-interface-elements",
        "role": "overlay",
        "target_project_id": "demo-proj-001"
    })
    assert apply_resp.status_code == 200
    res_data = apply_resp.json()
    assert res_data["success"] is True
    assert res_data["asset"]["asset_id"] == "100-ui-widgets-pack-animated-interface-elements"


def test_smart_asset_director_planning():
    """Verifies spatial AI planning selects safe-zone coordinates and topic archetypes."""
    director = SmartAssetDirector(stride=10)
    mock_transcript = {
        "duration": 18.0,
        "segments": [
            {"start": 0.5, "end": 4.0, "text": "The secret revenue growth reached 150 percent this month."},
            {"start": 5.0, "end": 9.0, "text": "Warning never make this common mistake in video production."},
            {"start": 10.0, "end": 14.0, "text": "Then look at the next transition effect carefully."},
        ]
    }

    dummy_video = ASSETS_DIR / "fonts" / "THEBOLDFONT.ttf"  # exists on disk
    with patch.object(director.analyzer, "analyze_video_spatial_profile") as mock_spatial:
        mock_spatial.return_value = {
            "best_empty_space": "top_right",
            "speaker_mean_x": 0.35,
            "pointing_events": [
                {"timestamp": 2.0, "target_coord": (0.80, 0.25)}
            ]
        }

        placements = director.analyze_and_plan_placements(
            video_path=dummy_video,
            transcript_data=mock_transcript,
            target_count=3,
            video_width=1080,
            video_height=1920
        )

        assert len(placements) >= 1
        first_p = placements[0]
        assert "asset_type" in first_p
        assert "pixel_x" in first_p
        assert "pixel_y" in first_p
        assert 40 <= first_p["pixel_x"] <= 1080 - 40
        assert 180 <= first_p["pixel_y"] <= 1920 * 0.65


def test_extract_semantic_overlay_events_with_spatial():
    """Verifies extract_semantic_overlay_events incorporates spatial coordinates."""
    mock_transcript = {
        "duration": 12.0,
        "segments": [
            {"start": 0.5, "end": 4.0, "text": "This secret grew revenue by 120% instantly."},
        ]
    }

    dummy_video = ASSETS_DIR / "fonts" / "THEBOLDFONT.ttf"
    with patch("src.viral.v05_motion_graphics.SmartAssetDirector") as MockDirector:
        instance = MockDirector.return_value
        instance.analyze_and_plan_placements.return_value = [
            {
                "asset_type": "widget",
                "title": "UI STAT WIDGET",
                "badge": "+120% REVENUE",
                "color": "#10B981",
                "pack_id": "100-ui-widgets-pack",
                "start": 1.2,
                "duration": 2.5,
                "pixel_x": 580,
                "pixel_y": 240,
                "sfx_cue": "whoosh_pop",
            }
        ]

        events = extract_semantic_overlay_events(
            mock_transcript, fps=30, video_path=dummy_video, width=1080, height=1920
        )

        assert len(events) == 1
        ev = events[0]
        assert ev["pixelX"] == 580
        assert ev["pixelY"] == 240
        assert ev["title"] == "UI STAT WIDGET"
        assert ev["value"] == "+120% REVENUE"
