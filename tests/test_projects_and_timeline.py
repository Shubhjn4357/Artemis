"""
Unit Tests for Video Projects Catalog and Timeline Engine.
Verifies project CRUD, status updates, timeline filter construction, and viral rationale generation.
"""

import json
from pathlib import Path
from unittest.mock import patch

from src.web_studio.projects_manager import (
    create_project,
    delete_project,
    get_project,
    list_projects,
    update_project_status,
)
from src.web_studio.service import generate_viral_rationale
from src.web_studio.timeline_engine import build_timeline_filter_graph


def test_projects_crud_lifecycle(tmp_path, monkeypatch):
    """Verifies complete creation, retrieval, update, and deletion lifecycle of projects."""
    import src.web_studio.projects_manager as pm
    monkeypatch.setattr(pm, "WORKSPACE_DIR", tmp_path)
    monkeypatch.setattr(pm, "PROJECTS_FILE", tmp_path / "projects.json")

    # 1. Create project
    proj = create_project(
        title="Top 10 Viral Moments",
        source="YouTube",
        source_path="https://youtube.com/watch?v=123",
        video_type="Viral Clips",
        aspect_ratio="9:16",
        duration=120.0,
    )
    assert proj["title"] == "Top 10 Viral Moments"
    assert proj["status"] == "processing"

    # 2. List projects
    all_proj = list_projects()
    assert len(all_proj) == 1
    assert all_proj[0]["id"] == proj["id"]

    # 3. Get single project
    fetched = get_project(proj["id"])
    assert fetched is not None
    assert fetched["source"] == "YouTube"

    # 4. Update status
    updated = update_project_status(proj["id"], status="completed", progress=100.0, clips_count=4)
    assert updated["status"] == "completed"
    assert updated["progress"] == 100.0
    assert updated["clips_count"] == 4

    # 5. Delete project
    deleted = delete_project(proj["id"])
    assert deleted is True
    assert len(list_projects()) == 0


def test_timeline_filter_graph_standard():
    """Verifies standard 9:16 vertical crop filter construction with ASS burn."""
    fg = build_timeline_filter_graph(
        has_broll=False,
        ass_escaped="C\\:/dummy.ass",
        split_gameplay=False,
        crop_w=1080,
        src_h=1920,
        crop_x=0,
    )
    assert "scale=1080:1920" in fg
    assert "ass='C\\:/dummy.ass'" in fg
    assert "[v_out]" in fg


def test_timeline_filter_graph_split_gameplay():
    """Verifies dual stacked filtergraph with seam line for satisfying gameplay format."""
    fg = build_timeline_filter_graph(
        has_broll=False,
        ass_escaped="C\\:/dummy.ass",
        split_gameplay=True,
        crop_w=1080,
        src_h=960,
        crop_x=420,
    )
    assert "vstack=inputs=2" in fg
    assert "drawbox=y=958" in fg
    assert "scale=1080:960" in fg


def test_generate_viral_rationale_structure():
    """Verifies AI viral rationale contains hook, energy, and bullet reasons."""
    rationale = generate_viral_rationale(score=96.0, hook_score=94.0, pacing_wpm=160.0)
    assert rationale["hook_score"] == 94.0
    assert rationale["pacing_wpm"] == 160.0
    assert len(rationale["why_viral"]) >= 3
    assert any("Curiosity Hook" in pt for pt in rationale["why_viral"])
    assert any("160 WPM" in pt for pt in rationale["why_viral"])
