"""
Quality Control Gates A-E for Universal Agentic Video Studio (UAVS-001 Section 12).
Validates Story, Art, Animation, Audio, and Final Render (FFprobe when MP4 exists).
"""

from __future__ import annotations

import json
import re
import subprocess
import tempfile
from urllib.parse import urlsplit
from pathlib import Path
from typing import Any, Dict, List

from src.universal_studio.schemas import (
    CreativeBrief,
    EngineRenderResult,
    QualityGateItem,
    QualityGateReport,
    UniversalStoryboard,
    VisualIdentity,
)


def _probe_video(mp4_path: Path) -> Dict[str, Any]:
    """Inspect rendered MP4 streams with ffprobe."""
    if not mp4_path.exists():
        return {}
    try:
        from src.config import get_ffmpeg_paths

        _, ffprobe = get_ffmpeg_paths()
        res = subprocess.run(
            [ffprobe, "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(mp4_path)],
            capture_output=True,
            text=True,
            timeout=25,
            check=False,
        )
    except (OSError, subprocess.SubprocessError, RuntimeError):
        return {}
    if res.returncode != 0:
        return {}
    try:
        return json.loads(res.stdout)
    except Exception:
        return {}


def _inspect_video_frames(mp4_path: Path) -> Dict[str, Any]:
    """Decode representative frames and reject black, static, or content-free exports."""
    try:
        from src.config import get_ffmpeg_paths

        ffmpeg, _ = get_ffmpeg_paths()
    except (ImportError, RuntimeError, OSError):
        return {"ok": False, "error": "FFmpeg is not available through the configured runtime"}
    probe = _probe_video(mp4_path)
    try:
        duration = float(probe.get("format", {}).get("duration", 0))
    except (TypeError, ValueError):
        duration = 0.0
    if duration <= 0:
        return {"ok": False, "error": "video duration is unavailable"}
    try:
        from PIL import Image, ImageFilter, ImageStat

        signatures = []
        brightness = []
        edge_detail = []
        # Dense early samples catch renderers that emit their page background
        # while WebGL initializes; evenly spaced samples cover later scene cuts.
        timestamps = sorted({
            min(max(0.05, duration - 0.05), value)
            for value in (0.15, 0.65, 1.5, 2.5, 4.0, duration * 0.25,
                          duration * 0.5, duration * 0.75, duration - 0.15)
        })
        with tempfile.TemporaryDirectory(prefix="uavs-frame-qc-") as tmp:
            for index, timestamp in enumerate(timestamps):
                frame = Path(tmp) / f"frame-{index}.png"
                result = subprocess.run(
                    [ffmpeg, "-v", "error", "-ss", f"{timestamp:.3f}", "-i", str(mp4_path), "-frames:v", "1", str(frame)],
                    capture_output=True,
                    timeout=20,
                    check=False,
                )
                if result.returncode != 0 or not frame.is_file():
                    return {"ok": False, "error": f"could not decode sample frame {index + 1}"}
                with Image.open(frame) as im:
                    rgb = im.convert("RGB").resize((64, 64))
                    stat = ImageStat.Stat(rgb)
                    mean = sum(stat.mean) / 3.0
                    if mean < 2.0:
                        return {"ok": False, "error": f"sample frame {index + 1} is nearly black", "mean_luma": round(mean, 2)}
                    brightness.append(round(mean, 2))
                    signatures.append(rgb.tobytes())
                    # Ignore the lower caption band; measure edges in the
                    # actual scene area so text alone cannot make an empty
                    # gradient or background pass as rendered visual content.
                    scene = im.convert("L").resize((128, 227)).crop((0, 0, 128, 165))
                    edges = ImageStat.Stat(scene.filter(ImageFilter.FIND_EDGES)).mean[0]
                    edge_detail.append(round(float(edges), 2))
        distinct = len(set(signatures))
        low_detail = [idx for idx, score in enumerate(edge_detail) if score < 5.0]
        repeated_empty = any(b == a + 1 for a, b in zip(low_detail, low_detail[1:]))
        ok = distinct > 1 and not repeated_empty
        return {
            "ok": ok,
            "sampled_frames": len(timestamps),
            "distinct_frames": distinct,
            "mean_rgb_luma": brightness,
            "scene_edge_detail": edge_detail,
            "low_detail_sample_indexes": low_detail,
            "error": "consecutive sampled frames contain only a low-detail scene/background" if repeated_empty else "sampled frames are identical" if distinct <= 1 else "",
        }
    except Exception as exc:
        return {"ok": False, "error": f"frame inspection failed: {type(exc).__name__}: {exc}"}


def _real_story_research_status(brief: CreativeBrief, storyboard: UniversalStoryboard) -> tuple[bool, str]:
    """Require traceable evidence before a real-person / true-story treatment can pass Gate A."""
    plan = storyboard.production_plan if isinstance(storyboard.production_plan, dict) else {}
    story_mode = str(storyboard.project.get("story_mode") or "auto").strip().lower()
    identity = " ".join((brief.title, brief.genre, brief.narrative_structure, str(plan.get("niche_name") or ""))).lower()
    fiction_mode = story_mode in {"original_fiction", "fantasy"}
    real_story = not fiction_mode and (
        story_mode == "real_story"
        or re.search(r"\b(true story|real story|real person|real-life|real life|biograph(?:y|ical))\b", identity) is not None
    )
    if not real_story:
        return True, "not a real-person / true-story treatment"

    facts = plan.get("facts")
    if not isinstance(facts, list):
        research = plan.get("research") if isinstance(plan.get("research"), dict) else {}
        facts = research.get("facts") if isinstance(research.get("facts"), list) else []
    sources = plan.get("research_sources")
    if not isinstance(sources, list):
        research = plan.get("research") if isinstance(plan.get("research"), dict) else {}
        sources = research.get("sources") if isinstance(research.get("sources"), list) else []

    domains = set()
    for source in sources:
        text = str(source.get("url") or "") if isinstance(source, dict) else str(source or "")
        for url in re.findall(r"https?://[^\s)\]}>,]+", text):
            try:
                domain = (urlsplit(url).hostname or "").lower().removeprefix("www.")
                if domain:
                    domains.add(domain)
            except ValueError:
                continue

    passed = len(facts) >= 3 and len(domains) >= 2
    detail = f"real-story evidence: {len(facts)} fact candidates across {len(domains)} source domains; need at least 3 facts and 2 domains"
    return passed, detail


def run_quality_gates(
    brief: CreativeBrief,
    visual_identity: VisualIdentity,
    storyboard: UniversalStoryboard,
    render_result: EngineRenderResult,
) -> QualityGateReport:
    """Evaluate Quality Control Gates A-E and return structured PASS/FAIL/NEEDS_REVIEW report."""
    gates: List[QualityGateItem] = []

    # Gate A: Story approval
    has_scenes = len(storyboard.scenes) >= 3
    has_hook = bool(storyboard.scenes and storyboard.scenes[0].narration.strip())
    narration_text = [s.narration.strip() for s in storyboard.scenes]
    full_narration = " ".join(narration_text).lower()
    placeholder_markers = (
        "the notes on ",
        "fictional thought experiment: imagine following ",
        "honest ending for ",
        "testable next step, not an invented real-world claim",
        "hides one mechanism that changes how you see the whole picture",
        "traces back to how energy and structure interact step by step",
        "isn't memorizing trivia — it's spotting the quiet rule",
        "the collected material gives us no second verified detail",
        "without another independent detail",
        "follow the cited details, and keep the unanswered parts open",
        "instead of filling them with guesswork",
    )
    is_creative_story = any(
        token in f"{brief.genre} {brief.narrative_structure} {brief.title}".lower()
        for token in ("story", "mystery", "thriller", "horror", "fantasy", "fiction")
    )
    placeholder_story = is_creative_story and any(marker in full_narration for marker in placeholder_markers)
    story_mode = str(storyboard.project.get("story_mode") or "auto").lower()
    story_backend = str(storyboard.project.get("story_backend") or "unknown")
    fiction_without_writer = story_mode in {"original_fiction", "fantasy"} and story_backend == "premise_story_architect"
    spoken_words = sum(len(line.split()) for line in narration_text)
    # Keep the script budget aligned with the deterministic speech-duration
    # estimate used during story validation. Three words/second allowed scripts
    # to pass here while their synthesized narration ran far past the requested
    # reel duration.
    speech_budget = max(1.0, float(brief.target_duration_sec or 0.0)) * 2.4
    speech_fits = spoken_words <= speech_budget
    research_ok, research_detail = _real_story_research_status(brief, storyboard)
    story_status = "PASS" if (has_scenes and has_hook and not placeholder_story and not fiction_without_writer and speech_fits and research_ok) else "FAIL"
    gates.append(QualityGateItem(
        gate="A",
        name="Story Approval",
        status=story_status,
        details=[
            f"Narrative structure: {brief.narrative_structure}",
            f"Scene count: {len(storyboard.scenes)}",
            f"Fallback placeholder prose absent: {not placeholder_story}",
            f"Story mode/backend: {story_mode} / {story_backend}; model-backed fiction: {not fiction_without_writer}",
            f"Spoken-word budget: {spoken_words} / {speech_budget:.0f} ({speech_fits})",
            research_detail,
        ],
    ))

    # Gate B: Art approval
    required_tokens = {"background", "surface", "primary", "text_primary"}
    has_tokens = required_tokens.issubset(set(visual_identity.color_tokens.keys()))
    has_typo = bool(visual_identity.typography.get("headline") and visual_identity.typography.get("body"))
    art_status = "PASS" if (has_tokens and has_typo) else "FAIL"
    gates.append(QualityGateItem(
        gate="B",
        name="Art Approval",
        status=art_status,
        details=[
            f"Art direction: {visual_identity.art_direction}",
            f"Animation category: {visual_identity.animation_category}",
        ],
    ))

    # Gate C: Animation approval (frame-exact monotonic bounds + contiguous timing + anti-slop)
    monotonic = all(
        s.end > s.start and s.end_frame(brief.fps) > s.start_frame(brief.fps)
        for s in storyboard.scenes
    )
    contiguous = all(
        abs(storyboard.scenes[i].start - storyboard.scenes[i - 1].end) <= 0.05
        for i in range(1, len(storyboard.scenes))
    )
    slop_terms = {"blink_indicator", "rec_blink", "fake_pulse_dot"}
    no_blink_slop = not any(
        slop_terms & {str(t.get("style", "")).lower() for t in s.text}
        for s in storyboard.scenes
    )
    anim_status = "PASS" if (monotonic and contiguous and no_blink_slop) else "FAIL"
    gates.append(QualityGateItem(
        gate="C",
        name="Animation Approval",
        status=anim_status,
        details=[
            f"FPS timebase: {brief.fps}",
            f"Frame-exact contiguous scenes: {monotonic and contiguous}",
            f"Zero blink-indicator AI slop: {no_blink_slop}",
        ],
    ))

    # Gate D: Audio approval
    has_audio_plan = all(bool(s.narration.strip()) for s in storyboard.scenes)
    audio_status = "PASS" if has_audio_plan else "NEEDS_REVIEW"
    gates.append(QualityGateItem(
        gate="D",
        name="Audio Approval",
        status=audio_status,
        details=[f"Language: {brief.language}", f"Narration beats present: {has_audio_plan}"],
    ))

    # Gate E: Final rendering approval (codecs + CFR frame uniformity)
    if render_result.output_path and Path(render_result.output_path).exists():
        probe = _probe_video(Path(render_result.output_path))
        streams = probe.get("streams", [])
        v_streams = [s for s in streams if s.get("codec_type") == "video"]
        a_streams = [s for s in streams if s.get("codec_type") == "audio"]
        cfr_ok = True
        if v_streams:
            avg_fr = v_streams[0].get("avg_frame_rate")
            r_fr = v_streams[0].get("r_frame_rate")
            cfr_ok = bool(avg_fr and r_fr and avg_fr == r_fr)
        ok_render = bool(v_streams and a_streams and cfr_ok)
        format_duration = float(probe.get("format", {}).get("duration") or 0.0)
        target_duration = float(brief.target_duration_sec or 0.0)
        duration_tolerance = max(1.0, target_duration * 0.05)
        duration_ok = target_duration <= 0 or abs(format_duration - target_duration) <= duration_tolerance
        av_delta = 0.0
        if v_streams and a_streams:
            try:
                av_delta = abs(float(v_streams[0].get("duration") or format_duration) - float(a_streams[0].get("duration") or format_duration))
            except (TypeError, ValueError):
                av_delta = float("inf")
        av_sync_ok = av_delta <= 0.15
        frame_report = _inspect_video_frames(Path(render_result.output_path)) if ok_render else {"ok": False, "error": "video/audio/CFR checks did not pass"}
        sync_report = render_result.metadata.get("scene_audio_sync") if isinstance(render_result.metadata, dict) else None
        scene_sync_ok = True
        scene_sync_detail = "scene audio/caption manifest not supplied"
        if isinstance(sync_report, dict):
            sync_scenes = sync_report.get("scenes") or []
            scene_sync_ok = bool(sync_scenes) and all(
                float(row.get("dialogue_start_sec", -1)) >= float(row.get("scene_start_sec", 0))
                and float(row.get("dialogue_end_sec", float("inf"))) <= float(row.get("scene_start_sec", 0)) + float(row.get("scene_duration_sec", 0)) + 0.03
                and bool(str(row.get("caption_text") or "").strip())
                for row in sync_scenes
            )
            scene_sync_detail = f"scene narration/caption timing: {scene_sync_ok} ({len(sync_scenes)} scenes)"
        ok_render = ok_render and bool(frame_report.get("ok")) and duration_ok and av_sync_ok and scene_sync_ok
        e_status = "PASS" if ok_render else "FAIL"
        e_details = [
            f"Output: {render_result.output_path}",
            f"Video streams: {len(v_streams)}, Audio streams: {len(a_streams)}, CFR uniform: {cfr_ok}",
            f"Requested duration: {target_duration:.3f}s, rendered: {format_duration:.3f}s, within tolerance: {duration_ok}",
            f"Audio/video stream duration delta: {av_delta:.3f}s, synchronized: {av_sync_ok}",
            scene_sync_detail,
            f"Frame inspection: {frame_report}",
        ]
    elif render_result.status == "prepared":
        e_status = "NEEDS_REVIEW"
        e_details = [f"Engine '{render_result.engine_name}' prepared project artifacts; final MP4 render not yet executed."]
    else:
        e_status = "FAIL"
        e_details = [render_result.error or render_result.missing_dependency or f"Status: {render_result.status}"]

    gates.append(QualityGateItem(gate="E", name="Final Rendering Approval", status=e_status, details=e_details))

    score_map = {"PASS": 2.0, "NEEDS_REVIEW": 1.2, "FAIL": 0.0}
    total_score = round(sum(score_map.get(g.status, 0.0) for g in gates), 2)

    if any(g.status == "FAIL" for g in gates):
        overall = "FAIL"
    elif any(g.status == "NEEDS_REVIEW" for g in gates):
        overall = "NEEDS_REVIEW"
    else:
        overall = "PASS"

    return QualityGateReport(overall_status=overall, gates=gates, score=total_score)


def render_quality_markdown(report: QualityGateReport) -> str:
    """Format QualityGateReport as `quality_report.md`."""
    lines = [f"# Quality Assurance Report ({report.overall_status} — Score {report.score}/10.0)", ""]
    for g in report.gates:
        lines.append(f"## Gate {g.gate}: {g.name} — **{g.status}**")
        for d in g.details:
            lines.append(f"- {d}")
        lines.append("")
    return "\n".join(lines)
