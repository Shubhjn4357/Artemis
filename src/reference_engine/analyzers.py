"""Audiovisual, Camera, Narration, Animation, and Editing Analyzers for Reference DNA."""

from __future__ import annotations

import json
import re
import statistics
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import get_ffmpeg_paths
from src.reference_engine.schemas import CameraSpec


def analyze_video_with_qwen_vl(media_path: Optional[Path], metadata: Dict[str, Any]) -> Dict[str, Any]:
    """Measure observable reference-video traits; use cached Qwen-VL only as an optional visual interpreter."""
    width = int(metadata.get("width") or 0)
    height = int(metadata.get("height") or 0)
    is_short_url = "shorts" in str(metadata.get("url") or "").lower()
    aspect_preference = "9:16" if is_short_url or (width > 0 and height > width) else ("16:9" if width > 0 and height > 0 else None)
    blueprint: Dict[str, Any] = {
        "aspect_preference": aspect_preference,
        "animation_type": None,
        "scene_composition": None,
        "lighting": None,
        "color_palette": [],
        "typography": None,
        "qwen_vl_analyzed": False,
        "analysis_provenance": {},
    }

    if not media_path or not media_path.exists():
        blueprint["analysis_note"] = "Derived structural blueprint from permitted metadata; no raw video file provided."
        return blueprint

    samples: List[Any] = []
    frame_paths: List[str] = []
    measurements: Dict[str, Any] = {}
    try:
        import cv2
        import numpy as np
        from PIL import Image

        cap = cv2.VideoCapture(str(media_path))
        duration = max(0.0, float(metadata.get("duration_seconds") or 0.0))
        sample_times = [i * 0.5 for i in range(min(120, max(1, int(duration * 2))))]
        prev_hist = None
        cut_times: List[float] = []
        motion_x: List[float] = []
        motion_y: List[float] = []
        luminance: List[float] = []
        palette_pixels: List[Any] = []
        for index, at_sec in enumerate(sample_times):
            cap.set(cv2.CAP_PROP_POS_MSEC, at_sec * 1000)
            ok, frame = cap.read()
            if not ok:
                continue
            frame = cv2.resize(frame, (256, 144), interpolation=cv2.INTER_AREA)
            hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
            hist = cv2.calcHist([hsv], [0, 1], None, [24, 16], [0, 180, 0, 256])
            cv2.normalize(hist, hist)
            if prev_hist is not None:
                distance = float(cv2.compareHist(prev_hist, hist, cv2.HISTCMP_BHATTACHARYYA))
                if distance >= 0.42:
                    cut_times.append(round(at_sec, 2))
                prev_frame = samples[-1]
                prev_gray = cv2.cvtColor(prev_frame, cv2.COLOR_BGR2GRAY)
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
                flow = cv2.calcOpticalFlowFarneback(prev_gray, gray, None, 0.5, 2, 15, 2, 5, 1.1, 0)
                motion_x.append(float(np.median(flow[..., 0])))
                motion_y.append(float(np.median(flow[..., 1])))
            prev_hist = hist
            samples.append(frame)
            luminance.append(float(cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY).mean()))
            if index % 4 == 0:
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                palette_pixels.append(Image.fromarray(rgb).resize((64, 36)))

        cap.release()
        if palette_pixels:
            sheet = Image.new("RGB", (64 * len(palette_pixels), 36))
            for i, img in enumerate(palette_pixels):
                sheet.paste(img, (64 * i, 0))
            quantized = sheet.quantize(colors=5, method=Image.Quantize.MEDIANCUT)
            colors = quantized.getpalette() or []
            counts = quantized.getcolors() or []
            ranked = sorted(counts, reverse=True)[:5]
            blueprint["color_palette"] = ["#%02X%02X%02X" % tuple(colors[i * 3:i * 3 + 3]) for _, i in ranked]
        if cut_times:
            cut_gaps = [round(b - a, 2) for a, b in zip([0.0, *cut_times], [*cut_times, duration]) if b > a]
            measurements["cut_candidates_sec"] = cut_times
            measurements["median_cut_interval_sec"] = round(float(np.median(cut_gaps)), 2) if cut_gaps else None
            measurements["candidate_cut_gaps_sec"] = cut_gaps
        measurements["sample_interval_sec"] = 0.5
        measurements["sampled_frame_count"] = len(samples)
        measurements["candidate_cut_threshold"] = 0.42
        measurements["mean_luminance_0_255"] = round(float(np.mean(luminance)), 1) if luminance else None
        measurements["median_frame_motion_px_per_sample"] = {
            "x": round(float(np.median(motion_x)), 3) if motion_x else None,
            "y": round(float(np.median(motion_y)), 3) if motion_y else None,
            "interpretation": "optical-flow estimate; camera movement cannot be separated from subject movement",
        }
    except Exception as exc:
        blueprint["measurement_error"] = f"{type(exc).__name__}: {exc}"

    blueprint["observable_measurements"] = measurements
    blueprint["analysis_provenance"] = {
        "visual_frames": "measured locally" if samples else "unavailable",
        "palette": "quantized from sampled frames" if blueprint["color_palette"] else "unavailable",
        "cut_rhythm": "estimated by sampled-frame histogram differences" if measurements.get("cut_candidates_sec") else "unavailable or no candidate cuts detected",
        "optical_flow": "estimated; subject and camera motion are not separated" if measurements.get("median_frame_motion_px_per_sample") else "unavailable",
    }

    if samples:
        try:
            from src.web_studio.hf_gpu_service import inspect_cached_model, run_gpu_vision_analysis
            integrity = inspect_cached_model("Qwen/Qwen2.5-VL-3B-Instruct")
            blueprint["qwen_vl_model_cached"] = bool(integrity["complete"])
            if integrity["complete"]:
                with tempfile.TemporaryDirectory(prefix="artemis-ref-frames-") as tmp:
                    # Qwen-VL runtime accepts four frames; numeric measurements use every 0.5-second sample.
                    frame_indexes = sorted({round(i * (len(samples) - 1) / 3) for i in range(min(4, len(samples)))})
                    picks = [samples[i] for i in frame_indexes]
                    for i, frame in enumerate(picks):
                        path = Path(tmp) / f"frame_{i:02d}.jpg"
                        cv2.imwrite(str(path), frame)
                        frame_paths.append(str(path))
                    result = run_gpu_vision_analysis(
                        frame_paths,
                        "Describe only visible reference-video traits: composition, lighting, typography, repeated motifs and camera language. Return JSON. Mark uncertain observations as uncertain; do not infer unseen details or copy characters, logos, scripts, or exact assets.",
                    )
                    blueprint["qwen_vl_analyzed"] = bool(result.get("ok"))
                    if result.get("analysis"):
                        blueprint["qwen_vl_visual_analysis"] = result["analysis"]
                    if result.get("error"):
                        blueprint["qwen_vl_error"] = result["error"]
            else:
                blueprint["qwen_vl_cache_integrity"] = integrity
        except Exception as exc:
            blueprint["qwen_vl_error"] = f"{type(exc).__name__}: {exc}"
    else:
        blueprint["qwen_vl_error"] = "No local video frames were available for visual inspection."

    return blueprint


def extract_observed_camera_direction(visual_blueprint: Dict[str, Any]) -> List[CameraSpec]:
    """Return only camera movements directly identified by the visual model."""
    observed = visual_blueprint.get("qwen_vl_visual_analysis")
    if isinstance(observed, str):
        cleaned = re.sub(r"^```(?:json)?|```$", "", observed.strip(), flags=re.IGNORECASE).strip()
        try:
            observed = json.loads(cleaned)
        except (ValueError, TypeError):
            return []
    if not isinstance(observed, dict):
        return []
    raw = observed.get("camera_conventions") or observed.get("camera_language")
    specs: List[CameraSpec] = []
    allowed = {"dolly_in", "dolly_out", "tracking", "pan", "tilt", "orbit", "push_in", "pull_back", "parallax", "crane", "follow", "handheld", "static"}
    if isinstance(raw, dict):
        raw = [raw]
    if isinstance(raw, str):
        text = raw.lower().replace("-", "_").replace(" ", "_")
        found = [movement for movement in allowed if movement in text]
        raw = [{"movement": movement, "focus_target": "reference-style subject", "easing": "ease_in_out"} for movement in found]
    if not isinstance(raw, list):
        return []
    for item in raw[:8]:
        if not isinstance(item, dict) or item.get("movement") not in allowed:
            continue
        specs.append(CameraSpec.model_validate(item))
    return specs


def analyze_camera_direction(visual_blueprint: Dict[str, Any]) -> List[CameraSpec]:
    """Create a default camera plan for projects that have no measured reference."""
    observed = extract_observed_camera_direction(visual_blueprint)
    if observed:
        return observed
    is_vertical = visual_blueprint.get("aspect_preference", "9:16") == "9:16"
    z_near = 3.8 if is_vertical else 4.2
    return [
        CameraSpec(shot="medium_to_close", movement="dolly_in", start_position=[0.0, 1.5, 8.0], end_position=[0.0, 1.5, z_near], duration_seconds=3.2, focus_target="hook_subject", easing="ease_in_out"),
        CameraSpec(shot="wide_context", movement="orbit", start_position=[-2.5, 1.8, 7.5], end_position=[2.5, 1.6, 6.2], duration_seconds=5.5, focus_target="environment_detail", easing="ease_in_out"),
        CameraSpec(shot="medium_tracking", movement="tracking", start_position=[-3.0, 1.4, 5.5], end_position=[1.5, 1.4, 4.8], duration_seconds=5.0, focus_target="main_character", easing="linear"),
        CameraSpec(shot="tight_emphasis", movement="push_in", start_position=[0.0, 1.5, 5.0], end_position=[0.0, 1.55, 3.2], duration_seconds=3.8, focus_target="key_reveal", easing="ease_out"),
    ]


def analyze_narration_and_audio(media_path: Optional[Path], transcript_text: str) -> Dict[str, Any]:
    """Measures supplied transcript and audio while keeping targets distinct from observations."""
    words = [w for w in transcript_text.replace("\n", " ").split() if w.strip()]
    sentences = [s.strip() for s in transcript_text.replace("!", ".").replace("?", ".").split(".") if s.strip()]
    sent_lengths = [len(s.split()) for s in sentences]
    avg_len = round(statistics.mean(sent_lengths), 2) if sent_lengths else None
    variance = round(statistics.pstdev(sent_lengths), 2) if len(sent_lengths) > 1 else (0.0 if sent_lengths else None)

    mean_vol_db: Optional[float] = None
    max_vol_db: Optional[float] = None
    silence_seconds: List[float] = []
    audio_duration: Optional[float] = None
    if media_path and media_path.exists():
        ffmpeg_cmd, _ = get_ffmpeg_paths()
        try:
            proc = subprocess.run(
                [ffmpeg_cmd, "-hide_banner", "-i", str(media_path), "-af", "volumedetect,silencedetect=noise=-38dB:d=0.18", "-f", "null", "-"],
                capture_output=True,
                text=True,
                timeout=20,
            )
            for line in proc.stderr.splitlines():
                if "mean_volume:" in line:
                    mean_vol_db = float(line.split("mean_volume:")[-1].replace("dB", "").strip())
                    break
            for line in proc.stderr.splitlines():
                if "max_volume:" in line:
                    try:
                        max_vol_db = float(line.split("max_volume:")[-1].replace("dB", "").strip())
                    except ValueError:
                        pass
                if "silence_duration:" in line:
                    try:
                        silence_seconds.append(float(line.rsplit("silence_duration:", 1)[1].strip()))
                    except ValueError:
                        pass
            audio_duration = float(metadata_duration(media_path) or 0.0) or None
        except Exception:
            pass

    return {
        "target_wpm": None,
        "measured_wpm": round(len(words) / audio_duration * 60.0, 1) if words and audio_duration else None,
        "avg_sentence_words": avg_len,
        "sentence_length_variance": variance,
        "sampled_word_count": len(words),
        "conversational_contractions": None,
        "pause_cadence_ms": {},
        "measured_silence_seconds": round(sum(silence_seconds), 2),
        "audio_duration_seconds": audio_duration,
        "mean_volume_db": mean_vol_db,
        "max_volume_db": max_vol_db,
        "measurement_provenance": "FFmpeg volumedetect/silencedetect; WPM uses supplied transcript and total media duration, not isolated speech time.",
        "voice_identity_note": "Captures timing & prosody cadence only; uses original/authorized voice.",
    }


def analyze_editing_and_animation(metadata: Dict[str, Any], visual_measurements: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Reports measured cut/motion signals without inventing unseen animation or sound cues."""
    dur = float(metadata.get("duration_seconds") or 0.0)
    measurements = visual_measurements or {}
    return {
        "cut_rhythm_sec": measurements.get("candidate_cut_gaps_sec", []),
        "cut_candidates_sec": measurements.get("cut_candidates_sec", []),
        "estimated_duration_seconds": dur or None,
        "transition_behavior": [],
        "animation_behavior": [],
        "observable_measurements": measurements,
        "sound_design": {
            "measured_mean_volume_db": None,
            "measured_peak_volume_db": None,
            "sfx_triggers": [],
            "measurement_note": "No sound-design traits are inferred from image-only inspection.",
        },
    }


def build_measured_style_bible(visual_blueprint: Dict[str, Any], editing_profile: Dict[str, Any], narration_profile: Dict[str, Any]) -> Dict[str, Any]:
    """Create a compact, provenance-labelled style guide from observable evidence."""
    measurements = visual_blueprint.get("observable_measurements") if isinstance(visual_blueprint.get("observable_measurements"), dict) else {}
    rules: List[str] = []
    palette = visual_blueprint.get("color_palette") or []
    if palette:
        rules.append(f"Observed palette candidates (quantized): {', '.join(palette)}")
    ratio = visual_blueprint.get("aspect_preference")
    if ratio in {"9:16", "16:9"}:
        rules.append(f"Observed format: {ratio}")
    interval = measurements.get("median_cut_interval_sec")
    if interval is not None:
        rules.append(f"Estimated visual change interval: median {interval}s; inspect candidate cuts before treating them as edits")
    motion = measurements.get("median_frame_motion_px_per_sample")
    if isinstance(motion, dict) and (motion.get("x") is not None or motion.get("y") is not None):
        rules.append(f"Measured optical flow per 0.5s sample: x={motion.get('x')}, y={motion.get('y')} px; this includes subject motion")
    qwen = visual_blueprint.get("qwen_vl_visual_analysis")
    if qwen:
        rules.append(f"Vision-model observations (verify against source): {str(qwen)[:1200]}")
    wpm = narration_profile.get("measured_wpm")
    if wpm is not None:
        rules.append(f"Transcript rate estimate: {wpm} words/min using full media duration")
    mean_db = narration_profile.get("mean_volume_db")
    peak_db = narration_profile.get("max_volume_db")
    if mean_db is not None or peak_db is not None:
        rules.append(f"Measured audio level: mean {mean_db} dB, peak {peak_db} dB")
    return {
        "rules": rules,
        "measurements": measurements,
        "sources": {
            "visual": visual_blueprint.get("analysis_provenance", {}),
            "editing": "sampled-frame measurements; candidate cuts require human/frame review",
            "audio": narration_profile.get("measurement_provenance", "unavailable"),
        },
        "confidence": "measured" if measurements.get("sampled_frame_count", 0) >= 8 else "limited",
        "unknowns": ["Typography details without a readable sampled frame", "Exact camera motion separate from subject motion", "Sound design where audio was not supplied"],
        "originality_rules": ["Use timing, palette and camera structure as inspiration only.", "Create original characters, narration, logos, music and assets."],
    }


def metadata_duration(media_path: Path) -> Optional[float]:
    """Read media duration using ffprobe, independently of the reference-profile parser."""
    _, ffprobe = get_ffmpeg_paths()
    proc = subprocess.run([ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(media_path)], capture_output=True, text=True, timeout=15, check=False)
    if proc.returncode != 0:
        return None
    try:
        return float(proc.stdout.strip())
    except ValueError:
        return None
