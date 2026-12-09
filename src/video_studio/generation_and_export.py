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
    character_profile: str = "",
    environment_context: str = "",
) -> str:
    """Builds the 80-120 word 5-Layer Wan 2.2 Character-Consistent Prompt."""
    from src.video_studio.wan_animator import build_wan22_5layer_prompt
    from src.web_studio.llm_script_writer import _build_character_and_context

    char_b, env_b = _build_character_and_context(topic, style_id, character_profile)
    prompt, _neg = build_wan22_5layer_prompt(
        topic=topic,
        style_id=style_id,
        character_profile=char_b,
        environment_context=environment_context or env_b,
        narration=narration,
        purpose=purpose,
        camera_movement=camera_move,
        scene_idx=scene_idx,
    )
    return prompt


def _safe_float_sec(val: Any, default: float = 6.0) -> float:
    if isinstance(val, (int, float)):
        return max(1.5, float(val))
    import re
    m = re.search(r"\d+(?:\.\d+)?", str(val or ""))
    return max(1.5, float(m.group(0))) if m else default


def build_preview_storyboard(project: VideoProjectModel, variation_seed: int = 0, interactive_chat: bool = False) -> Dict[str, Any]:
    """Builds a topic-specific, research-grounded script + detailed storyboard via LLM / live web research."""
    cfg = project.config
    _, target_mins = _config_to_duration_depth(cfg)
    duration_sec = int(cfg.duration.seconds or max(24, round(target_mins * 60)))
    lang = (cfg.voice.language or "English").strip()

    from src.video_studio.wan_animator import resolve_character_anchor_prompt
    from src.web_studio.llm_script_writer import generate_real_video_script

    char_dir = (cfg.visual_style.custom_direction or "").strip() or resolve_character_anchor_prompt(cfg.visual_style.character_preset)
    generated = generate_real_video_script(
        topic=project.prompt,
        aspect_ratio=cfg.aspect_ratio,
        style_id=cfg.visual_style.template_id,
        language=lang,
        duration_sec=duration_sec,
        tone="engaging",
        variation_seed=variation_seed,
        character_guidance=char_dir,
        interactive_chat=interactive_chat,
    )

    raw_scenes = generated.get("scenes") or []
    hook = str(generated.get("hook") or project.prompt.strip().rstrip(".") + "?").strip()
    research_notes = [str(s) for s in (generated.get("research_sources") or generated.get("facts") or [])]

    cams = analyze_camera_direction({"aspect_preference": cfg.aspect_ratio})
    scenes: List[Dict[str, Any]] = []
    running_t = 0.0
    for idx, r_sc in enumerate(raw_scenes, start=1):
        if not isinstance(r_sc, dict):
            continue
        narration = str(r_sc.get("narration") or r_sc.get("caption") or "").strip()
        if not narration:
            continue
        dur = _safe_float_sec(r_sc.get("duration_sec") or r_sc.get("duration"), 6.0)
        purpose = str(r_sc.get("purpose") or ("hook" if idx == 1 else "beat")).strip()
        cam_spec = cams[(idx - 1) % len(cams)] if cams else None
        cam_move = cam_spec.movement if cam_spec else "dolly_in"
        detailed_visual = str(r_sc.get("visual_direction") or r_sc.get("visual") or "").strip() or _build_detailed_visual_prompt(
            project.prompt,
            cfg.visual_style.template_id,
            purpose,
            cam_move,
            narration,
            idx + variation_seed,
        )
        start_val = _safe_float_sec(r_sc.get("start_sec"), running_t) if r_sc.get("start_sec") is not None else running_t
        scenes.append(
            {
                "scene_index": len(scenes) + 1,
                "start_sec": round(start_val, 2),
                "duration_sec": dur,
                "purpose": purpose,
                "narration": narration,
                "visual_direction": detailed_visual,
                "caption_text": narration,
                "animation": "kinetic_slide" if idx % 2 else "zoom_pulse",
                "camera": cam_spec.model_dump() if cam_spec else {"movement": cam_move, "easing": "ease_in_out"},
                "delivery": {"emotion": "curious" if idx == 1 else "conversational", "pace": "brisk", "energy": "high"},
                "sfx_cue": str(r_sc.get("sfx_cue") or "whoosh"),
                "zoom_mode": "ken_burns" if cam_move in ("orbit", "parallax") else "punch_in",
            }
        )
        running_t += dur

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
        "caption_style_id": cfg.subtitles.caption_style_id,
        "animation_mode": cfg.visual_style.animation_mode or "auto_character_first",
        "video_model": cfg.visual_style.video_model or "auto",
        "character_preset": cfg.visual_style.character_preset or "paper_billions_hero",
        "negative_prompt": cfg.visual_style.negative_prompt or "",
        "character_profile": generated.get("character_profile", ""),
        "environment_context": generated.get("environment_context", ""),
        "winning_hook": hook,
        "generation_backend": generated.get("generation_backend", "live_research_synthesis"),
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
        plan["format_type"] = ver.config.visual_style.template_id
        plan["caption_style_id"] = ver.config.subtitles.caption_style_id
        plan["subtitles_enabled"] = ver.config.subtitles.enabled
        plan["voice_id"] = ver.config.voice.voice_id
        plan["music_enabled"] = ver.config.music_enabled
        if ver.config.visual_style.animation_mode:
            plan["animation_mode"] = ver.config.visual_style.animation_mode
        if ver.config.visual_style.video_model:
            plan["video_model"] = ver.config.visual_style.video_model
        if ver.config.visual_style.character_preset:
            plan["character_preset"] = ver.config.visual_style.character_preset
        if ver.config.visual_style.negative_prompt:
            plan["negative_prompt"] = ver.config.visual_style.negative_prompt
        if ver.config.visual_style.accent_color:
            plan["accent_color"] = ver.config.visual_style.accent_color
        if ver.config.visual_style.pacing_mode:
            plan["pacing_mode"] = ver.config.visual_style.pacing_mode
        if ver.config.visual_style.camera_override:
            plan["camera_override"] = ver.config.visual_style.camera_override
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
            asset_deleted=0,
            asset_deleted_at=None,
            asset_deleted_reason=None,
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
