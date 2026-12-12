"""Five-role, evidence-backed review team for autonomous video delivery.

The reviewers are deliberately independent deterministic checks. A cache-only
local coder model may add diagnosis on failures, but never controls a PASS or
edits application source code. All roles cross-audit the other role reports.
"""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path
from typing import Any, Dict, List
from urllib.parse import urlsplit


ROLE_NAMES = (
    "Director",
    "Producer",
    "Audio Analyst",
    "Video Analyst",
    "Coder",
)


def _probe(path: Path) -> Dict[str, Any]:
    if not path.is_file():
        return {}
    try:
        from src.config import get_ffmpeg_paths
        _, ffprobe = get_ffmpeg_paths()
        result = subprocess.run(
            [ffprobe, "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(path)],
            capture_output=True,
            text=True,
            timeout=25,
            check=False,
        )
        return json.loads(result.stdout) if result.returncode == 0 else {}
    except (OSError, subprocess.SubprocessError, ValueError):
        return {}


def _loudness(path: Path) -> Dict[str, float | None]:
    if not path.is_file():
        return {"mean_db": None, "max_db": None}
    try:
        from src.config import get_ffmpeg_paths
        ffmpeg, _ = get_ffmpeg_paths()
        proc = subprocess.run(
            [ffmpeg, "-hide_banner", "-i", str(path), "-af", "volumedetect", "-f", "null", "-"],
            capture_output=True,
            text=True,
            timeout=35,
            check=False,
        )
        report = proc.stderr
        values: Dict[str, float | None] = {"mean_db": None, "max_db": None}
        for line in report.splitlines():
            for key, marker in (("mean_db", "mean_volume:"), ("max_db", "max_volume:")):
                if marker in line:
                    raw = line.split(marker, 1)[1].replace("dB", "").strip().split()[0]
                    try:
                        values[key] = float(raw)
                    except ValueError:
                        pass
        return values
    except (OSError, subprocess.SubprocessError):
        return {"mean_db": None, "max_db": None}


def _inspect_scene_visual_diversity(path: Path, scenes: List[Dict[str, Any]], duration: float) -> tuple[bool, str]:
    """Sample each authored scene without captions and reject repeated backdrop-only renders."""
    valid_scenes = [scene for scene in scenes if isinstance(scene, dict)]
    if len(valid_scenes) < 3 or duration <= 0:
        return False, f"authored scenes={len(valid_scenes)}; at least 3 timed scenes are required"
    try:
        import cv2
        import numpy as np
        from src.config import get_ffmpeg_paths

        ffmpeg, _ = get_ffmpeg_paths()
        planned = []
        cursor = 0.0
        for scene in valid_scenes:
            try:
                start = float(scene.get("start_sec", cursor))
                span = float(scene.get("duration_sec") or scene.get("duration") or 0.0)
            except (TypeError, ValueError):
                start, span = cursor, 0.0
            if span <= 0:
                return False, "one or more authored scenes have no positive duration"
            planned.append((start, span))
            cursor = max(cursor, start + span)
        scale = duration / max(cursor, 0.001)
        samples = []
        for start, span in planned:
            stamp = min(duration - 0.05, max(0.05, (start + span * 0.5) * scale))
            proc = subprocess.run(
                [ffmpeg, "-v", "error", "-ss", f"{stamp:.3f}", "-i", str(path), "-frames:v", "1", "-f", "image2pipe", "-vcodec", "mjpeg", "-"],
                capture_output=True,
                timeout=18,
                check=False,
            )
            if proc.returncode != 0 or not proc.stdout:
                return False, f"could not decode scene midpoint at {stamp:.2f}s"
            frame = cv2.imdecode(np.frombuffer(proc.stdout, dtype=np.uint8), cv2.IMREAD_COLOR)
            if frame is None:
                return False, f"could not read scene midpoint at {stamp:.2f}s"
            # Ignore subtitles: they can make an unchanged background appear different.
            scene_area = frame[: max(1, int(frame.shape[0] * 0.78)), :]
            samples.append(cv2.resize(cv2.cvtColor(scene_area, cv2.COLOR_BGR2GRAY), (64, 64), interpolation=cv2.INTER_AREA))
        diffs = [float(np.abs(samples[i].astype(np.float32) - samples[i + 1].astype(np.float32)).mean()) for i in range(len(samples) - 1)]
        changed = sum(value >= 1.5 for value in diffs)
        required = max(1, int(np.ceil(len(diffs) * 0.8)))
        ok = changed >= required
        return ok, f"scene midpoint changes={changed}/{len(diffs)} (need {required}); caption-free grayscale differences={[round(value, 2) for value in diffs]}"
    except Exception as exc:
        return False, f"scene midpoint inspection failed: {type(exc).__name__}: {exc}"


def _check(ok: bool, evidence: str, fix: str = "") -> Dict[str, Any]:
    return {"status": "PASS" if ok else "FAIL", "evidence": evidence, "fix": "" if ok else fix}


def _role(name: str, checks: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    failures = [f"{key}: {item['evidence']}" for key, item in checks.items() if item["status"] != "PASS"]
    return {
        "role": name,
        "status": "FAIL" if failures else "PASS",
        "checks": checks,
        "findings": failures,
        "repair_actions": sorted({item["fix"] for item in checks.values() if item.get("fix")}),
    }


def _story_evidence_coverage(story_plan: Dict[str, Any]) -> tuple[bool, str]:
    mode = str(story_plan.get("story_mode") or "auto").strip().lower()
    identity = " ".join((
        str(story_plan.get("topic") or ""),
        str(story_plan.get("niche_name") or ""),
        str(story_plan.get("title") or ""),
    )).lower()
    requires_evidence = mode == "real_story" or (
        mode not in {"original_fiction", "fantasy"}
        and re.search(r"\b(true story|real story|real person|real-life|real life|biograph(?:y|ical))\b", identity) is not None
    )
    if not requires_evidence:
        return True, "research citations are not required for this declared story mode"
    facts = story_plan.get("facts") if isinstance(story_plan.get("facts"), list) else []
    sources = story_plan.get("research_sources") if isinstance(story_plan.get("research_sources"), list) else []
    domains = set()
    for source in sources:
        raw = str(source.get("url") or "") if isinstance(source, dict) else str(source or "")
        for url in re.findall(r"https?://[^\s)\]}>,]+", raw):
            try:
                domain = (urlsplit(url).hostname or "").lower().removeprefix("www.")
                if domain:
                    domains.add(domain)
            except ValueError:
                continue
    passed = len(facts) >= 3 and len(domains) >= 2
    return passed, f"facts={len(facts)}/3 minimum; independent source domains={len(domains)}/2 minimum"


def _scene_audio_sync(render_metadata: Dict[str, Any] | None, story_plan: Dict[str, Any], renderer: str) -> tuple[bool, str]:
    """Validate per-scene speech/caption timing when the renderer exposes it."""
    sync = (render_metadata or {}).get("scene_audio_sync")
    rows = sync.get("scenes") if isinstance(sync, dict) else None
    scenes = story_plan.get("scenes") if isinstance(story_plan.get("scenes"), list) else []
    required = renderer.startswith("threejs_webgl")
    if not isinstance(rows, list) or not rows:
        return (not required, "scene audio/caption timing manifest missing" if required else "renderer does not expose scene cue timing")
    if len(rows) != len(scenes):
        return False, f"scene audio/caption rows={len(rows)}; storyboard scenes={len(scenes)}"
    checked = 0
    for index, (row, scene) in enumerate(zip(rows, scenes)):
        if not isinstance(row, dict) or not isinstance(scene, dict):
            return False, f"scene timing row {index + 1} is malformed"
        try:
            scene_start = float(row.get("scene_start_sec"))
            scene_duration = float(row.get("scene_duration_sec"))
            speech_start = float(row.get("dialogue_start_sec"))
            speech_end = float(row.get("dialogue_end_sec"))
        except (TypeError, ValueError):
            return False, f"scene timing row {index + 1} contains invalid timestamps"
        if scene_duration <= 0 or speech_start < scene_start - 0.03 or speech_end > scene_start + scene_duration + 0.03 or speech_end < speech_start:
            return False, f"scene timing row {index + 1} places dialogue outside its scene"
        cue_text = re.sub(r"\s+", " ", str(row.get("caption_text") or "")).strip().casefold()
        expected_text = re.sub(r"\s+", " ", str(scene.get("caption_text") or scene.get("narration") or "")).strip().casefold()
        if not cue_text or cue_text != expected_text:
            return False, f"scene timing row {index + 1} caption does not match its narration"
        for cue in row.get("visual_cues") or []:
            if not isinstance(cue, dict):
                return False, f"scene timing row {index + 1} contains a malformed visual cue"
            try:
                at_sec = float(cue.get("at_sec"))
            except (TypeError, ValueError):
                return False, f"scene timing row {index + 1} contains an invalid visual cue time"
            if not 0 <= at_sec <= scene_duration:
                return False, f"scene timing row {index + 1} has a visual cue outside its duration"
        checked += 1
    return True, f"dialogue/caption and visual cues fit their scenes: {checked}/{len(scenes)}"


def run_five_agent_review(
    story_plan: Dict[str, Any],
    file_path: str,
    automated_qa: Dict[str, Any],
    universal_quality: Dict[str, Any] | None = None,
    render_metadata: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    """Run five specialist reviews and an all-to-all review-contract audit."""
    path = Path(file_path)
    info = _probe(path)
    streams = info.get("streams") if isinstance(info.get("streams"), list) else []
    video = next((s for s in streams if s.get("codec_type") == "video"), {})
    audio = next((s for s in streams if s.get("codec_type") == "audio"), {})
    try:
        duration = float((info.get("format") or {}).get("duration") or 0)
        v_duration = float(video.get("duration") or duration)
        a_duration = float(audio.get("duration") or duration)
        av_delta = abs(v_duration - a_duration)
    except (TypeError, ValueError):
        duration, av_delta = 0.0, float("inf")
    scenes = story_plan.get("scenes") if isinstance(story_plan.get("scenes"), list) else []
    narration = [str(s.get("narration") or "").strip() for s in scenes if isinstance(s, dict)]
    visual_directions = [
        str(s.get("action") or s.get("visual_direction") or s.get("visual_prompt") or "").strip()
        for s in scenes if isinstance(s, dict)
    ]
    captions = [str(s.get("caption_text") or s.get("narration") or "").strip() for s in scenes if isinstance(s, dict)]
    scene_specificity = [
        bool(str(scene.get("action") or "").strip() or str(scene.get("location") or "").strip() or (scene.get("props") or []))
        or (len(visual_directions[idx]) >= 18 and visual_directions[idx].casefold() != narration[idx].casefold())
        for idx, scene in enumerate(scenes)
        if isinstance(scene, dict) and idx < len(visual_directions) and idx < len(narration)
    ]
    qa_checks = automated_qa.get("checks") if isinstance(automated_qa.get("checks"), dict) else {}
    qa_probe = automated_qa.get("probe") if isinstance(automated_qa.get("probe"), dict) else {}
    aspect = str(story_plan.get("aspect_ratio") or "9:16")
    expected_ratio = {"9:16": 9 / 16, "16:9": 16 / 9, "1:1": 1.0, "4:5": 4 / 5}.get(aspect, 9 / 16)
    try:
        actual_ratio = float(video.get("width") or 0) / max(1, int(video.get("height") or 0))
    except (TypeError, ValueError):
        actual_ratio = 0.0
    ratio_ok = actual_ratio > 0 and abs(actual_ratio - expected_ratio) < 0.025
    fps_ok = bool(video.get("avg_frame_rate")) and video.get("avg_frame_rate") == video.get("r_frame_rate")
    visual_report: Dict[str, Any]
    try:
        from src.universal_studio.qa_gates import _inspect_video_frames
        visual_report = _inspect_video_frames(path) if path.is_file() else {"ok": False, "error": "render file missing"}
    except Exception as exc:  # Keep unavailable inspection visible as a failure.
        visual_report = {"ok": False, "error": f"frame inspection unavailable: {type(exc).__name__}"}
    loudness = _loudness(path)
    mean_db, peak_db = loudness.get("mean_db"), loudness.get("max_db")
    audio_level_ok = mean_db is not None and -55.0 < mean_db < -1.0 and peak_db is not None and peak_db < 0.0
    universal_gates = universal_quality.get("gates", []) if isinstance(universal_quality, dict) else []
    universal_ok = bool(universal_quality) and bool(universal_gates) and all(
        isinstance(g, dict) and g.get("status") == "PASS" for g in universal_gates
    )
    renderer = str((render_metadata or {}).get("renderer") or "")
    scene_sync_ok, scene_sync_evidence = _scene_audio_sync(render_metadata, story_plan, renderer)
    scene_diversity_ok, scene_diversity_evidence = _inspect_scene_visual_diversity(path, scenes, duration)
    rendered_scenes = (render_metadata or {}).get("rendered_scene_plan")
    rendered_scenes = rendered_scenes if isinstance(rendered_scenes, list) else []
    expected_visual_scenes = len(scenes)
    if renderer.startswith("threejs_webgl"):
        scene_rows_ok = len(rendered_scenes) >= expected_visual_scenes and all(
            isinstance(row, dict)
            and bool(row.get("environment"))
            and row.get("camera_preset") in {"wide", "establishing", "full_body"}
            and bool(row.get("action"))
            and (not (story_plan.get("scenes", [])[idx].get("props") or []) or bool(row.get("props")))
            for idx, row in enumerate(rendered_scenes[:expected_visual_scenes])
            if idx < expected_visual_scenes and isinstance(story_plan.get("scenes", [])[idx], dict)
        )
        scene_visual_evidence = (
            scene_rows_ok,
            f"story/render scene coverage={min(len(rendered_scenes), expected_visual_scenes)}/{expected_visual_scenes}; "
            f"authored environment, contextual camera, action and requested prop representation checked",
        )
    else:
        scene_visual_evidence = (True, f"scene plan evidence is not exposed by renderer {renderer or 'unknown'}")

    roles: List[Dict[str, Any]] = [
        _role("Director", {
            "hook_and_story_structure": _check(bool(str(story_plan.get("winning_hook") or "").strip()) and len(scenes) >= 4,
                f"hook present={bool(str(story_plan.get('winning_hook') or '').strip())}; scenes={len(scenes)} (minimum 4)", "repair_story_structure"),
            "scene_visual_context": _check(bool(visual_directions) and all(visual_directions),
                f"scene-specific action/visual direction present for {sum(bool(v) for v in visual_directions)}/{len(scenes)} scenes", "repair_visual_directions"),
            "visuals_match_story_beats": _check(bool(scene_specificity) and all(scene_specificity),
                f"visually directed story beats={sum(scene_specificity)}/{len(scenes)}; narration-only directions do not count", "repair_visual_directions"),
            "caption_tracks_narration": _check(bool(narration) and len(captions) == len(narration) and all(captions),
                f"narration/caption beats: {sum(bool(c) for c in captions)}/{len(narration)}", "repair_caption_tracks"),
            "real_story_research_support": _check(*_story_evidence_coverage(story_plan), "research_story_evidence"),
        }),
        _role("Producer", {
            "artifact_ready": _check(path.is_file() and path.stat().st_size > 1024 if path.exists() else False,
                f"rendered artifact exists and exceeds 1 KB: {path.is_file() if path.exists() else False}", "rerender_artifact"),
            "licensed_assets": _check(bool(qa_checks.get("rights_verified")),
                f"asset licensing verification={bool(qa_checks.get('rights_verified'))}", "replace_unlicensed_assets"),
            "story_render_alignment": _check(universal_ok,
                f"universal storyboard/render gates contain no FAIL: {universal_ok}", "repair_failed_storyboard_gate"),
        }),
        _role("Audio Analyst", {
            "audio_stream": _check(bool(audio), f"audio stream present={bool(audio)}", "repair_audio_stream"),
            "dialogue_caption_beats": _check(bool(narration) and len(captions) == len(narration) and all(captions),
                f"caption/dialogue coverage={sum(bool(c) for c in captions)}/{len(narration)}", "repair_caption_tracks"),
            "loudness_and_clipping": _check(audio_level_ok,
                f"mean={mean_db} dB; peak={peak_db} dB; target mean -55..-1 dB and peak below 0 dB", "remix_audio"),
            "audio_video_duration_sync": _check(av_delta <= 0.45,
                f"audio/video stream duration delta={av_delta:.3f}s (limit 0.45s)", "repair_audio_video_timing"),
            "scene_timing_and_caption_sync": _check(scene_sync_ok, scene_sync_evidence, "repair_scene_audio_timing"),
        }),
        _role("Video Analyst", {
            "video_stream": _check(bool(video), f"video stream present={bool(video)}", "rerender_video_stream"),
            "frame_decode_and_motion": _check(bool(visual_report.get("ok")),
                f"sampled frame inspection={visual_report}", "rerender_visual_track"),
            "scene_visual_diversity": _check(scene_diversity_ok, scene_diversity_evidence, "repair_scene_visual_coverage"),
            "story_scene_visual_coverage": _check(*scene_visual_evidence, "repair_scene_visual_coverage"),
            "aspect_ratio": _check(ratio_ok,
                f"requested {aspect}; rendered {video.get('width')}x{video.get('height')}", "repair_frame_composition"),
            "duration": _check(duration >= 4.0 and duration <= 7200.0,
                f"rendered duration={duration:.3f}s", "repair_video_duration"),
        }),
        _role("Coder", {
            "container_parse": _check(bool(info), f"ffprobe parsed container={bool(info)}", "rerender_container"),
            "codec_and_frame_rate": _check(bool(video) and bool(video.get("codec_name")) and fps_ok,
                f"video codec={video.get('codec_name')}; CFR={fps_ok}; average fps={video.get('avg_frame_rate')}", "repair_encode_settings"),
            "technical_qa": _check(bool(automated_qa.get("passed")),
                f"technical QA passed={bool(automated_qa.get('passed'))}; failures={automated_qa.get('failures', [])}", "repair_technical_qa"),
        }),
    ]

    # Each role independently re-evaluates every colleague's verdict against
    # the observed story/media facts. Reviewer reports are never accepted as
    # their own ground truth; the five specialist checks above are recomputed
    # here from the underlying plan, FFprobe, frame inspection, and QA data.
    expected_statuses: Dict[str, Dict[str, bool]] = {
        "Director": {
            "hook_and_story_structure": bool(str(story_plan.get("winning_hook") or "").strip()) and len(scenes) >= 4,
            "scene_visual_context": bool(visual_directions) and all(visual_directions),
            "visuals_match_story_beats": bool(scene_specificity) and all(scene_specificity),
            "caption_tracks_narration": bool(narration) and len(captions) == len(narration) and all(captions),
            "real_story_research_support": _story_evidence_coverage(story_plan)[0],
        },
        "Producer": {
            "artifact_ready": path.is_file() and path.stat().st_size > 1024 if path.exists() else False,
            "licensed_assets": bool(qa_checks.get("rights_verified")),
            "story_render_alignment": universal_ok,
        },
        "Audio Analyst": {
            "audio_stream": bool(audio),
            "dialogue_caption_beats": bool(narration) and len(captions) == len(narration) and all(captions),
            "loudness_and_clipping": audio_level_ok,
            "audio_video_duration_sync": av_delta <= 0.45,
            "scene_timing_and_caption_sync": scene_sync_ok,
        },
        "Video Analyst": {
            "video_stream": bool(video),
            "frame_decode_and_motion": bool(visual_report.get("ok")),
            "scene_visual_diversity": scene_diversity_ok,
            "story_scene_visual_coverage": scene_visual_evidence[0],
            "aspect_ratio": ratio_ok,
            "duration": duration >= 4.0 and duration <= 7200.0,
        },
        "Coder": {
            "container_parse": bool(info),
            "codec_and_frame_rate": bool(video) and bool(video.get("codec_name")) and fps_ok,
            "technical_qa": bool(automated_qa.get("passed")),
        },
    }
    peer_reviews: List[Dict[str, Any]] = []
    for reviewer in roles:
        for target in roles:
            if reviewer["role"] == target["role"]:
                continue
            checks = target.get("checks") or {}
            expected = expected_statuses.get(str(target["role"]), {})
            mismatches = [
                key for key, expected_ok in expected.items()
                if key not in checks or checks[key].get("status") != ("PASS" if expected_ok else "FAIL")
            ]
            verdict_matches = bool(checks) and target.get("status") == ("PASS" if all(c.get("status") == "PASS" for c in checks.values()) else "FAIL")
            findings_match = target.get("findings") == [f"{key}: {item['evidence']}" for key, item in checks.items() if item.get("status") != "PASS"]
            passed = verdict_matches and findings_match and not mismatches
            peer_reviews.append({
                "reviewer": reviewer["role"],
                "reviewed_role": target["role"],
                "status": "PASS" if passed else "FAIL",
                "checks_verified": len(expected),
                "mismatches": mismatches,
                "evidence": "Colleague verdicts match independently recomputed story/media facts." if passed else "Colleague verdict or findings disagree with independently recomputed story/media facts.",
            })

    failed_roles = [role["role"] for role in roles if role["status"] != "PASS"]
    peer_failures = [review for review in peer_reviews if review["status"] != "PASS"]
    repairs = sorted({action for role in roles for action in role.get("repair_actions", [])})
    return {
        "team": list(ROLE_NAMES),
        "status": "PASS" if not failed_roles and not peer_failures else "FAIL",
        "roles": roles,
        "peer_reviews": peer_reviews,
        "failed_roles": failed_roles,
        "peer_review_failures": peer_failures,
        "repair_queue": repairs,
        "evidence": {
            "output_path": str(path),
            "duration_sec": round(duration, 3),
            "frame_inspection": visual_report,
            "loudness": loudness,
            "av_delta_sec": round(av_delta, 3) if av_delta != float("inf") else None,
        },
    }


def run_optional_local_coder_diagnosis(review: Dict[str, Any], story_plan: Dict[str, Any], file_path: str) -> Dict[str, Any]:
    """Attach a cache-only Qwen Coder diagnosis on a ZeroGPU worker, if available.

    This is an advisory sub-agent: deterministic role verdicts remain authoritative.
    It does not download weights or modify application source code.
    """
    coder_id = "Qwen/Qwen2.5-Coder-1.5B-Instruct"
    try:
        from src.web_studio.hf_gpu_service import get_configured_local_model, get_storage_bucket_info, inspect_cached_model
        from utils.hw_accel import fast_cuda_probe

        coder_id = get_configured_local_model("code_repair_llm") or coder_id
        storage = get_storage_bucket_info()
        integrity = inspect_cached_model(coder_id)
        local_cuda, _ = fast_cuda_probe()
        if not storage.get("zerogpu_available") and not local_cuda:
            result = {"status": "skipped", "model_id": coder_id, "reason": "No active ZeroGPU or local CUDA device."}
        elif not integrity.get("complete"):
            result = {"status": "skipped", "model_id": coder_id, "reason": "Complete local coder snapshot is not cached; no download attempted."}
        else:
            from src.web_studio.hf_gpu_service import diagnose_render_failure

            findings = [
                f"{role.get('role')}: {finding}"
                for role in review.get("roles", [])
                for finding in role.get("findings", [])
            ]
            diagnostic = diagnose_render_failure(
                "; ".join(findings)[:3000],
                context={"story_topic": story_plan.get("topic"), "review": review.get("evidence"), "repair_queue": review.get("repair_queue")},
            )
            result = {
                "status": "completed" if diagnostic.get("ok") else "failed",
                "model_id": coder_id,
                "diagnostic": diagnostic.get("diagnostic"),
                "error": diagnostic.get("error"),
            }
    except Exception as exc:
        result = {"status": "failed", "model_id": coder_id, "reason": f"Local coder diagnosis failed: {type(exc).__name__}: {exc}"}
    review["local_coder_diagnosis"] = result
    return review


def apply_quality_repairs(story_plan: Dict[str, Any], review: Dict[str, Any]) -> List[str]:
    """Apply safe, bounded fixes to the next render attempt and report what changed."""
    actions = set(review.get("repair_queue") or [])
    applied: List[str] = []
    scenes = story_plan.get("scenes") if isinstance(story_plan.get("scenes"), list) else []
    if "repair_visual_directions" in actions:
        changed = False
        for scene in scenes:
            if not isinstance(scene, dict):
                continue
            direction = str(scene.get("visual_direction") or "").strip()
            narration = str(scene.get("narration") or "").strip()
            if direction and direction.casefold() != narration.casefold():
                continue
            parts = [
                str(scene.get("action") or "").strip(),
                f"at {scene.get('location')}" if scene.get("location") else "",
                f"show {', '.join(str(p) for p in scene.get('props', [])[:3])}" if scene.get("props") else "",
            ]
            repaired_direction = "; ".join(part for part in parts if part)
            if repaired_direction:
                scene["visual_direction"] = repaired_direction
                changed = True
        if changed:
            applied.append("repaired_missing_visual_directions_from_story_action_and_props")
    if "repair_caption_tracks" in actions:
        changed = False
        for scene in scenes:
            if isinstance(scene, dict) and not str(scene.get("caption_text") or "").strip() and str(scene.get("narration") or "").strip():
                scene["caption_text"] = scene["narration"]
                changed = True
        if changed:
            applied.append("restored_caption_text_from_spoken_dialogue")
    if "remix_audio" in actions:
        current_gain = float(story_plan.get("audio_gain_db") or 0.0)
        mean_db = (review.get("evidence") or {}).get("loudness", {}).get("mean_db")
        peak_db = (review.get("evidence") or {}).get("loudness", {}).get("max_db")
        delta = 3.0 if mean_db is not None and mean_db <= -20.0 else -2.0 if peak_db is not None and peak_db >= -0.1 else 1.0
        story_plan["audio_gain_db"] = round(max(-6.0, min(9.0, current_gain + delta)), 1)
        applied.append(f"remixed_audio_gain_to_{story_plan['audio_gain_db']}_dB")
    if actions & {"rerender_artifact", "rerender_visual_track", "rerender_video_stream", "repair_frame_composition", "repair_technical_qa", "rerender_container", "repair_encode_settings", "repair_scene_audio_timing", "repair_scene_visual_coverage"}:
        story_plan["render_seed_offset"] = int(story_plan.get("render_seed_offset") or 0) + 1009
        applied.append("rerendered_visual_track_with_alternate_seed_and_contextual_scene_composition")
    if actions & {"rerender_visual_track", "rerender_video_stream"}:
        if str(story_plan.get("animation_mode") or "") != "canvas_2d_character":
            story_plan["animation_mode"] = "canvas_2d_character"
            applied.append("switched_failed_motion_render_to_internal_procedural_canvas_engine")
    if "repair_audio_video_timing" in actions:
        story_plan["audio_sync_repair"] = True
        applied.append("rerendered_audio_and_video_to_story_timeline")
    if "repair_scene_audio_timing" in actions:
        changed = False
        for scene in scenes:
            if isinstance(scene, dict) and str(scene.get("narration") or "").strip():
                if str(scene.get("caption_text") or "").strip() != str(scene.get("narration") or "").strip():
                    scene["caption_text"] = scene["narration"]
                    changed = True
        story_plan["audio_sync_repair"] = True
        applied.append("rebuilt_scene_dialogue_caption_and_visual_cue_timing" if changed else "rebuilt_scene_audio_caption_timing")
    if "tighten_captions" in actions:
        story_plan["max_words_per_beat"] = 2
        applied.append("tightened_caption_beats_to_two_words")
    story_plan["quality_repair_history"] = [
        *(story_plan.get("quality_repair_history") or []),
        {"failed_roles": review.get("failed_roles", []), "actions": applied, "findings": [f for role in review.get("roles", []) for f in role.get("findings", [])]},
    ]
    feedback_parts = [f for role in review.get("roles", []) for f in role.get("findings", [])]
    coder_diagnosis = review.get("local_coder_diagnosis", {}).get("diagnostic") if isinstance(review.get("local_coder_diagnosis"), dict) else None
    if isinstance(coder_diagnosis, dict):
        feedback_parts.append(f"Local coder diagnosis: {coder_diagnosis.get('likely_cause') or coder_diagnosis.get('diagnosis') or ''}; suggested safe action: {coder_diagnosis.get('safe_next_action') or ''}")
    feedback = "; ".join(part for part in feedback_parts if part)[:1000]
    if feedback:
        for scene in scenes:
            if isinstance(scene, dict):
                scene["quality_feedback"] = feedback
    return applied

