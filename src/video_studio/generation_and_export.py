"""Production Preview Builder, Scene-Scoped Generation/Revisions, and Independent Export Center."""

from __future__ import annotations

import subprocess
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.autopilot.qa_and_metadata import generate_platform_metadata, inspect_video_frame_and_audio_95, run_automated_qa
from src.autopilot.store import get_autopilot_store
from src.autopilot.video_producer import produce_vertical_reel, resolve_aspect_dimensions
from src.config import OUTPUT_DIR, WORKSPACE_DIR, get_ffmpeg_paths
from src.reference_engine.analyzers import analyze_camera_direction
from src.reference_engine.dynamic_timeline import assemble_dynamic_scene_plan
from src.reference_engine.natural_narration import write_conversational_beats
from src.video_studio.schemas import RevisionScope, VideoProductionConfig, VideoProjectModel
from src.video_studio.store import VideoStudioStore


def _config_to_duration_depth(cfg: VideoProductionConfig) -> tuple[str, float]:
    if cfg.duration.mode == "custom" and cfg.duration.seconds:
        secs = cfg.duration.seconds
        if secs >= 180:
            return "documentary", max(3.0, secs / 60.0)
        return ("detailed" if secs >= 35 else "standard"), max(0.25, secs / 60.0)
    if cfg.duration.preset == "long_form":
        return "documentary", 5.0
    if cfg.duration.preset == "short":
        return "standard", 0.4
    return "detailed", 0.7


def _build_detailed_visual_prompt(
    topic: str,
    style_id: str,
    purpose: str,
    camera_move: str,
    narration: str,
    scene_idx: int,
) -> str:
    """Builds a rich character, facial-expression, limb, lighting, and camera-direction prompt for Wan 2.1 / 3D."""
    stances = [
        "standing center-frame with expressive open hand gestures, eyes wide with curiosity, eyebrows raised, lips synced to dialogue",
        "leaning forward slightly, one hand pointing toward a glowing floating diagram, focused gaze, subtle head nod",
        "walking briskly across the scene, legs in natural stride, arms gesturing mid-thought, warm rim light on face",
        "reacting with a knowing half-smile, shoulders relaxed, close-up framing on eyes, nose, and expressive lip movement",
    ]
    lighting_map = {
        "realistic_3d_animation": "volumetric 3D studio lighting, soft rim light, deep slate & cyan color scheme",
        "stylized_3d_cartoon": "vibrant Pixar-style 3-point lighting, saturated violet & amber accents, expressive silhouette",
        "cinematic_documentary": "moody 35mm documentary lighting, high-contrast key light, cool teal shadows",
        "2d_explainer": "clean vector stage lighting, crisp emerald & white contrast, sharp foreground focus",
    }
    stance = stances[scene_idx % len(stances)]
    light = lighting_map.get(style_id, "cinematic studio lighting, balanced contrast")
    return (
        f"Scene {scene_idx} ({purpose}) for '{topic[:60]}': main character {stance}; "
        f"environment: detailed {style_id.replace('_', ' ')} world illustrating '{narration[:70]}'; "
        f"lighting & palette: {light}; camera: {camera_move} with smooth easing."
    )


def build_preview_storyboard(project: VideoProjectModel, variation_seed: int = 0) -> Dict[str, Any]:
    """Builds a topic-specific, research-grounded script + detailed storyboard using Qwen 2.5 1.5B when cached."""
    cfg = project.config
    depth, target_mins = _config_to_duration_depth(cfg)
    lang = "hinglish" if "hinglish" in cfg.voice.language.lower() or "hindi" in cfg.voice.language.lower() else "english"

    # 1. Ground in live web research when available
    research_notes: List[str] = []
    try:
        from src.autopilot.research_connectors import fetch_google_news_and_trends
        hits = fetch_google_news_and_trends(project.prompt[:60], limit=2)
        research_notes = [h["title"] for h in hits if h.get("title")]
    except Exception:
        research_notes = []

    # 2. Try Qwen 2.5 1.5B Instruct on HF /data server for bespoke script & scene breakdown
    qwen_scenes: List[Dict[str, Any]] = []
    qwen_hook = ""
    if Path("/data").is_dir():
        try:
            from src.web_studio.hf_gpu_service import run_gpu_edit_plan
            prompt_ctx = (
                f"Create a {cfg.aspect_ratio} {cfg.visual_style.template_id} video script in {lang} about: {project.prompt}. "
                f"Research context: {'; '.join(research_notes) or 'original storytelling'}. "
                f"Variation #{variation_seed}. Include humor/drama where fitting."
            )
            res = run_gpu_edit_plan(prompt_ctx)
            plan_obj = res.get("plan")
            if isinstance(plan_obj, dict) and isinstance(plan_obj.get("scenes"), list) and plan_obj["scenes"]:
                qwen_hook = str(plan_obj.get("hook") or "")
                qwen_scenes = plan_obj["scenes"]
        except Exception:
            qwen_scenes = []

    hook = qwen_hook or (project.prompt.strip().rstrip(".") + "?")
    if len(hook) > 85:
        hook = f"What happens when {project.prompt[:65].strip()}?"

    beats = write_conversational_beats(
        topic=project.prompt,
        niche_name=cfg.visual_style.template_id.replace("_", " ").title(),
        hook_text=hook,
        depth=depth,
        target_minutes=target_mins,
        language=lang,
    )
    cams = analyze_camera_direction({"aspect_preference": cfg.aspect_ratio})
    dyn = assemble_dynamic_scene_plan(
        story_id=f"plan-{uuid.uuid4().hex[:8]}",
        topic=project.prompt,
        niche_name=cfg.visual_style.template_id,
        beats=beats,
        camera_cycle=cams,
        aspect_ratio=cfg.aspect_ratio if cfg.aspect_ratio != "4:5" else "9:16",
        profile_type="long_form" if cfg.aspect_ratio == "16:9" else "shorts",
    )

    scenes: List[Dict[str, Any]] = []
    for idx, sc in enumerate(dyn.scenes, start=1):
        q_sc = qwen_scenes[idx - 1] if idx - 1 < len(qwen_scenes) and isinstance(qwen_scenes[idx - 1], dict) else {}
        narration = str(q_sc.get("caption") or sc.narration).strip()
        cam_move = sc.camera.movement
        detailed_visual = str(q_sc.get("visual") or "").strip() or _build_detailed_visual_prompt(
            project.prompt,
            cfg.visual_style.template_id,
            sc.purpose,
            cam_move,
            narration,
            idx + variation_seed,
        )
        scenes.append(
            {
                "scene_index": idx,
                "start_sec": sc.start_sec,
                "duration_sec": float(q_sc.get("duration_sec") or sc.duration),
                "purpose": sc.purpose,
                "narration": narration,
                "visual_direction": detailed_visual,
                "caption_text": narration,
                "animation": sc.animation,
                "camera": sc.camera.model_dump(),
                "delivery": sc.delivery.model_dump(),
                "sfx_cue": sc.sound[0] if sc.sound else "whoosh",
                "zoom_mode": "ken_burns" if cam_move in ("orbit", "parallax") else "punch_in",
            }
        )

    return {
        "id": f"prev-{uuid.uuid4().hex[:8]}",
        "opportunity_id": project.id,
        "title": project.title,
        "topic": project.prompt,
        "niche_name": cfg.visual_style.template_id.replace("_", " ").title(),
        "format_type": cfg.visual_style.template_id,
        "aspect_ratio": cfg.aspect_ratio if cfg.aspect_ratio != "4:5" else "9:16",
        "language": lang,
        "voice_id": cfg.voice.voice_id,
        "winning_hook": hook,
        "research_sources": research_notes,
        "total_duration_sec": round(sum(s["duration_sec"] for s in scenes), 2),
        "scenes": scenes,
    }


def _reapply_revision_to_plan(
    plan: Dict[str, Any],
    scope: RevisionScope,
    instruction: str,
    cfg: VideoProductionConfig,
    scene_num: Optional[int] = None,
) -> Dict[str, Any]:
    updated = {**plan, "scenes": [dict(s) for s in plan.get("scenes", [])]}
    scenes = updated["scenes"]
    if scope == "single_scene" and scenes:
        idx = max(0, min(len(scenes) - 1, (scene_num or 1) - 1))
        sc = scenes[idx]
        sc["visual_direction"] = f"{sc.get('visual_direction', '')} — refined: {instruction[:90]}"
        if "hook" in instruction.lower() or "opening" in instruction.lower() or "rewrite" in instruction.lower():
            sc["narration"] = f"{instruction.rstrip('.')} — watch what changes right here."
            sc["caption_text"] = sc["narration"]
    elif scope == "script_only" and scenes:
        scenes[0]["narration"] = f"{instruction.rstrip('.')}."
        scenes[0]["caption_text"] = scenes[0]["narration"]
    updated["aspect_ratio"] = cfg.aspect_ratio if cfg.aspect_ratio != "4:5" else "9:16"
    updated["language"] = "hinglish" if "hinglish" in cfg.voice.language.lower() or "hindi" in cfg.voice.language.lower() else "english"
    updated["voice_id"] = cfg.voice.voice_id
    return updated


def execute_project_version_render(
    studio_store: VideoStudioStore,
    project_id: str,
    version_id: str,
    scope: RevisionScope = "full_video",
    instruction: str = "",
    scene_num: Optional[int] = None,
) -> Dict[str, Any]:
    """Renders or revises a VideoVersion using shared Autopilot/FFmpeg/Wan production services."""
    proj = studio_store.get_project(project_id)
    ver = studio_store.get_version(version_id)
    if not proj or not ver:
        return {"ok": False, "error": "Project or version missing"}

    studio_store.update_version(version_id, status="running")
    studio_store.update_project(project_id, status="generating")
    try:
        plan = dict(ver.story_plan)
        if scope != "full_video" and instruction:
            plan = _reapply_revision_to_plan(plan, scope, instruction, ver.config, scene_num=scene_num)

        ap_store = get_autopilot_store()
        produced = produce_vertical_reel(ap_store, plan, job_id=ver.job_id or version_id)
        qa = run_automated_qa(ap_store, produced["file_path"], plan, produced["asset_ids"])
        rubric = inspect_video_frame_and_audio_95(produced["file_path"], plan, qa)
        qa["rubric_95"] = rubric

        fname = Path(produced["file_path"]).name
        preview_url = f"/api/media/{fname}"
        studio_store.update_version(
            version_id,
            status="completed" if qa.get("passed") else "failed",
            artifact_path=produced["file_path"],
            preview_url=preview_url,
            duration_seconds=produced["duration_seconds"],
            width=produced["width"],
            height=produced["height"],
            qa_report=qa,
            story_plan=plan,
            error_detail=None if qa.get("passed") else "; ".join(qa.get("failures", [])),
        )
        studio_store.update_project(
            project_id,
            status="completed" if qa.get("passed") else "failed",
            active_version_id=version_id if qa.get("passed") else proj.active_version_id,
        )
        return {"ok": True, "version_id": version_id, "preview_url": preview_url, "qa": qa}
    except Exception as exc:
        studio_store.update_version(version_id, status="failed", error_detail=str(exc))
        studio_store.update_project(project_id, status="failed")
        return {"ok": False, "error": str(exc)}


def _write_srt_or_vtt(story_plan: Dict[str, Any], out_path: Path, is_vtt: bool = False) -> Path:
    scenes = story_plan.get("scenes", [])
    def _fmt(sec: float) -> str:
        ms = int(round(max(0.0, sec) * 1000))
        h, rem = divmod(ms, 3600000)
        m, rem = divmod(rem, 60000)
        s, ms_rem = divmod(rem, 1000)
        sep = "." if is_vtt else ","
        return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms_rem:03d}"

    lines = ["WEBVTT\n\n"] if is_vtt else []
    for idx, sc in enumerate(scenes, start=1):
        t0 = float(sc.get("start_sec", 0.0))
        t1 = t0 + float(sc.get("duration_sec", 4.0))
        txt = str(sc.get("caption_text") or sc.get("narration") or "").strip()
        if not txt:
            continue
        lines.append(f"{idx}\n{_fmt(t0)} --> {_fmt(t1)}\n{txt}\n\n")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("".join(lines), encoding="utf-8")
    return out_path


def run_independent_export(studio_store: VideoStudioStore, export_id: str) -> Dict[str, Any]:
    """Transcodes or extracts audio/subtitles independently without re-running AI generation."""
    exp = studio_store.get_export_job(export_id)
    if not exp:
        return {"ok": False, "error": "Export job not found"}
    ver = studio_store.get_version(exp.version_id)
    if not ver or not ver.artifact_path or not Path(ver.artifact_path).exists():
        studio_store.update_export_job(export_id, "failed", error_detail="Source version MP4 unavailable")
        return {"ok": False, "error": "Source version MP4 missing"}

    studio_store.update_export_job(export_id, "running")
    exports_dir = OUTPUT_DIR / "exports"
    exports_dir.mkdir(parents=True, exist_ok=True)
    ffmpeg_cmd, _ = get_ffmpeg_paths()
    src = Path(ver.artifact_path)

    try:
        if exp.format in ("srt", "vtt"):
            out_file = exports_dir / f"{exp.id}.{exp.format}"
            _write_srt_or_vtt(ver.story_plan, out_file, is_vtt=(exp.format == "vtt"))
            dl_url = f"/api/export-jobs/{exp.id}/download"
            studio_store.update_export_job(export_id, "completed", str(out_file), dl_url)
            return {"ok": True, "download_url": dl_url}

        if exp.format == "mp3":
            out_file = exports_dir / f"{exp.id}.mp3"
            subprocess.run([ffmpeg_cmd, "-y", "-i", str(src), "-vn", "-c:a", "libmp3lame", "-b:a", "192k", str(out_file)], check=True, capture_output=True, timeout=120)
            dl_url = f"/api/export-jobs/{exp.id}/download"
            studio_store.update_export_job(export_id, "completed", str(out_file), dl_url)
            return {"ok": True, "download_url": dl_url}

        res_map = {"480p": 480, "720p": 720, "1080p": 1080, "1440p": 1440}
        short_edge = res_map.get(exp.resolution, 1080)
        is_portrait = ver.height >= ver.width
        scale_vf = f"scale={short_edge}:-2" if is_portrait else f"scale=-2:{short_edge}"
        ext = "webm" if exp.format == "webm" else "mp4"
        out_file = exports_dir / f"{exp.id}.{ext}"

        if ext == "webm":
            vcodec = ["-c:v", "libvpx-vp9", "-crf", "32", "-b:v", "0", "-c:a", "libopus"]
        elif exp.format == "hevc":
            vcodec = ["-c:v", "libx265", "-crf", "24", "-c:a", "aac", "-b:a", "128k"]
        else:
            vcodec = ["-c:v", "libx264", "-preset", "fast", "-crf", "20", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart"]

        subprocess.run(
            [ffmpeg_cmd, "-y", "-i", str(src), "-vf", scale_vf, "-r", str(exp.fps), *vcodec, str(out_file)],
            check=True,
            capture_output=True,
            timeout=180,
        )
        dl_url = f"/api/export-jobs/{exp.id}/download"
        studio_store.update_export_job(export_id, "completed", str(out_file), dl_url)
        return {"ok": True, "download_url": dl_url}
    except Exception as exc:
        studio_store.update_export_job(export_id, "failed", error_detail=str(exc))
        return {"ok": False, "error": str(exc)}
