"""Automated Filmmaking Quality Control Gates (Script, Character, Visuals, Audio Sync & FFprobe Contract)."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List

import cv2
import numpy as np

from src.config import get_ffmpeg_paths
from src.video_engine.characters import validate_character_continuity
from src.video_engine.concept_validator import find_concept_confusions, validate_concept_truth
from src.video_engine.schemas import (
    AudioTimelineSpec,
    CharacterBible,
    MasterTimeline,
    QualityValidationReport,
    StoryIntent,
    StructuredShotPlan,
)


def run_full_quality_control(
    *,
    mp4_path: Path,
    timeline: MasterTimeline,
    intent: StoryIntent,
    shots: List[StructuredShotPlan],
    bible: CharacterBible,
    clip_records: List[Dict[str, Any]],
    audio_spec: AudioTimelineSpec,
) -> QualityValidationReport:
    """Validates script/concept, character continuity, audio-caption alignment, and FFprobe stream contract."""
    failures: List[str] = []
    warnings: List[str] = []

    truth = validate_concept_truth(intent)
    full_script = " ".join(s.narration for s in shots)
    concept_hits = find_concept_confusions(full_script, truth)
    concept_ok = len(concept_hits) == 0
    if not concept_ok:
        failures.extend(concept_hits)

    # Visual relevance check in Mode A
    visual_ok = True
    abstract_bad = ("abstract galaxy", "color dust particles", "random particle", "network graph only")
    for s in shots:
        vis_low = f"{s.visual_direction} {s.character.action}".lower()
        if any(b in vis_low for b in abstract_bad) or len(s.character.action.strip()) < 10:
            visual_ok = False
            failures.append(f"Shot {s.scene_id} visual action lacks grounded protagonist action.")
            break

    # Character continuity comparison across rendered clips
    char_qc = validate_character_continuity(bible, clip_records, threshold=0.38)
    char_ok = bool(char_qc.get("passed")) if clip_records else False
    if not char_ok and intent.production_mode == "character_driven_story":
        warnings.append(f"Character continuity mean={char_qc.get('mean_similarity', 0.0)} below strict threshold")

    # Audio & caption sync check
    audio_sync_ok = True
    if not audio_spec.segments or len(audio_spec.segments) != len(shots):
        audio_sync_ok = False
        failures.append("Narration segments count does not match shot count.")
    for cap in timeline.caption_track:
        if cap.start_sec < -0.05 or cap.end_sec > timeline.total_duration_sec + 0.35:
            audio_sync_ok = False
            failures.append(f"Caption {cap.entry_id} extends beyond timeline bounds ({cap.end_sec}s > {timeline.total_duration_sec}s).")
            break

    # FFprobe technical stream contract check (video == audio == timeline within tight tolerance)
    render_ok = mp4_path.exists() and mp4_path.stat().st_size > 2048
    delta_sec = 0.0
    if not render_ok:
        failures.append(f"Rendered output missing or empty: {mp4_path}")
    else:
        ffmpeg_cmd, ffprobe_cmd = get_ffmpeg_paths()
        pr = subprocess.run(
            [ffprobe_cmd, "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(mp4_path)],
            capture_output=True, text=True, timeout=20,
        )
        if pr.returncode != 0:
            render_ok = False
            failures.append("FFprobe failed to parse final MP4 container.")
        else:
            info = json.loads(pr.stdout or "{}")
            streams = info.get("streams", [])
            vs = next((s for s in streams if s.get("codec_type") == "video"), None)
            aus = next((s for s in streams if s.get("codec_type") == "audio"), None)
            if not vs or not aus:
                render_ok = False
                failures.append("Final MP4 missing required video or audio stream.")
            else:
                v_dur = float(vs.get("duration") or info.get("format", {}).get("duration") or 0.0)
                a_dur = float(aus.get("duration") or v_dur)
                delta_sec = round(abs(v_dur - a_dur), 3)
                vw, vh = int(vs.get("width") or 0), int(vs.get("height") or 0)
                if vw != timeline.width or vh != timeline.height:
                    render_ok = False
                    failures.append(f"Dimensions mismatch {vw}x{vh} != {timeline.width}x{timeline.height}")
                if delta_sec > 0.35:
                    render_ok = False
                    failures.append(f"Audio/video duration mismatch ({a_dur:.2f}s vs {v_dur:.2f}s, delta={delta_sec:.2f}s)")
                if abs(v_dur - timeline.total_duration_sec) > 0.45:
                    render_ok = False
                    failures.append(f"Timeline contract mismatch (MP4={v_dur:.2f}s vs Timeline={timeline.total_duration_sec:.2f}s)")

        # Black-frame check via OpenCV
        if render_ok:
            cap = cv2.VideoCapture(str(mp4_path))
            total_f = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
            non_black = 0
            for idx in (0, max(0, total_f // 2), max(0, total_f - 2)):
                cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
                ok_f, frm = cap.read()
                if ok_f and frm is not None and float(np.std(frm)) > 4.0:
                    non_black += 1
            cap.release()
            if non_black == 0:
                render_ok = False
                failures.append("Rendered video appears to be pure solid/black frames.")

    passed = len(failures) == 0 and concept_ok and visual_ok and audio_sync_ok and render_ok
    return QualityValidationReport(
        passed=passed,
        script_scores={
            "concept_accuracy": 1.0 if concept_ok else 0.0,
            "visual_relevance": 1.0 if visual_ok else 0.0,
            "audio_alignment": 1.0 if audio_sync_ok else 0.0,
        },
        concept_truth_passed=concept_ok,
        visual_relevance_passed=visual_ok,
        character_continuity_score=float(char_qc.get("mean_similarity", 1.0)),
        character_continuity_passed=char_ok or intent.production_mode != "character_driven_story",
        audio_sync_passed=audio_sync_ok,
        render_contract_passed=render_ok,
        duration_delta_sec=delta_sec,
        failures=failures,
        warnings=warnings,
    )
