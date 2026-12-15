"""
Pipeline Worker and Job Dispatcher.
Executes Quick Sync re-renders and studio production pipeline in background threads.
Tracks granular stage progress and synchronizes deliverables with the web studio dashboard.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from src.auto_cut import get_video_dimensions
from src.config import FFMPEG_BIN, OUTPUT_DIR, WORKSPACE_DIR
from src.subtitle_styler import build_ass_subtitles
from utils.hw_accel import run_ffmpeg_with_qsv_fallback

logger = logging.getLogger("artemis.worker")


def get_pipeline_job_status(job_id: str) -> Optional[Dict[str, Any]]:
    """
    Retrieves current progress snapshot for an active or completed background worker job.
    
    Args:
        job_id: Unique background job identifier.
        
    Returns:
        Optional[Dict[str, Any]]: Job state dictionary or None if not found.
    """
    from src.web_studio.queue_manager import task_queue
    return task_queue.get_job(job_id)


def rerender_clip_job(
    clip_id: str,
    list_clips_fn: Any,
    broadcaster: Any,
    template_name: str = "hormozi",
    hook_title: Optional[str] = None,
    trim_start: Optional[float] = None,
    trim_end: Optional[float] = None,
    gameplay_theme: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Executes a high-speed Intel Quick Sync re-render with updated subtitles and trim boundaries.
    
    Args:
        clip_id: Target clip unique identifier or file stem.
        list_clips_fn: Callback to discover existing clips.
        broadcaster: WebSocket broadcaster instance.
        template_name: Animated subtitle preset.
        hook_title: Optional curiosity header.
        trim_start: Left boundary in seconds.
        trim_end: Right boundary in seconds.
        gameplay_theme: Video theme for background layers.
    """
    clips = list_clips_fn()
    target_clip = next((c for c in clips if c["id"] == clip_id or c["filename"] == clip_id), None)
    if not target_clip:
        direct = OUTPUT_DIR / f"{clip_id}.mp4"
        if not direct.exists():
            raise FileNotFoundError(f"Clip '{clip_id}' could not be located in studio library")
        video_path = direct
    else:
        video_path = Path(target_clip["path"])

    w, h = get_video_dimensions(video_path)
    out_name = f"{video_path.stem}_{template_name}.mp4"
    out_path = OUTPUT_DIR / out_name

    trans_file = WORKSPACE_DIR / "transcription_en.json"
    if not trans_file.exists():
        trans_file = WORKSPACE_DIR / "transcription.json"

    words = []
    if trans_file.exists():
        try:
            with open(trans_file, "r", encoding="utf-8") as f:
                words = json.load(f).get("words", [])
        except Exception:
            pass

    ass_path = build_ass_subtitles(
        transcription_data={"words": words},
        style_name=template_name,
        video_width=w,
        video_height=h,
        hook_title=hook_title,
    )
    ass_escaped = str(ass_path.resolve()).replace("\\", "/").replace(":", "\\:")

    def build_cmd(enc_args: list[str]) -> list[str]:
        cmd = [str(FFMPEG_BIN), "-y"]
        if trim_start is not None and trim_start > 0:
            cmd.extend(["-ss", str(trim_start)])
        if trim_end is not None and trim_end > (trim_start or 0):
            cmd.extend(["-to", str(trim_end)])
        cmd.extend([
            "-i", str(video_path),
            "-vf", f"ass='{ass_escaped}'",
            *enc_args,
            "-c:a", "copy",
            str(out_path)
        ])
        return cmd

    broadcaster.broadcast("render_started", {"clip_id": clip_id, "template": template_name})
    run_ffmpeg_with_qsv_fallback(build_cmd, desc=f"studio rerender {clip_id}")
    broadcaster.broadcast("render_completed", {"clip_id": clip_id, "output": out_name})

    return {
        "status": "completed",
        "clip_id": clip_id,
        "output_filename": out_name,
        "output_path": str(out_path),
    }


def _notify_frontend_progress(data: dict):
    """Pushes stage updates to Next.js TypeScript Drizzle ORM store."""
    try:
        import urllib.request
        req = urllib.request.Request(
            "http://127.0.0.1:3000/api/pipeline/progress",
            data=json.dumps(data).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        urllib.request.urlopen(req, timeout=1.5)
    except Exception:
        pass


def execute_pipeline_job(params: Dict[str, Any], progress_cb: Any) -> Dict[str, Any]:
    """
    Worker job handler executing full studio pipeline under memory safety guard.
    Continuously forwards percentage and stage messages to both the project store and UI.
    """
    from studio_pipeline import run_studio_pipeline
    from src.web_studio.projects_manager import update_project_status
    from src.viral.ai_instruction_interpreter import (
        apply_instruction_preferences,
        interpret_user_editing_instructions,
    )
    src = params.get("input_source", "")
    proj_id = params.get("project_id", "")

    instructions = params.get("instructions")
    if instructions:
        prefs = interpret_user_editing_instructions(instructions)
        params = apply_instruction_preferences(prefs, params)

    def _on_progress(pct: float, message: str):
        if proj_id:
            update_project_status(
                proj_id,
                status="processing",
                progress=pct,
                progress_message=message,
            )
            _notify_frontend_progress({
                "project_id": proj_id,
                "progress": pct,
                "message": message,
                "status": "processing",
            })
        if progress_cb:
            try:
                progress_cb(pct, message)
            except Exception:
                pass

    try:
        include_broll = params.get("include_broll")
        resolved_broll = "off" if include_broll is False else params.get("broll_mode", "hybrid")
        res = run_studio_pipeline(
            input_source=src,
            lang=params.get("lang", "auto"),
            style=params.get("style", "hormozi"),
            grade=params.get("grade", "vibrant"),
            bg_mode=params.get("bg_mode", "keep"),
            aspect=params.get("aspect", "auto"),
            reframe=params.get("reframe", False),
            reframe_mode=params.get("reframe_mode", "face_track"),
            broll_mode=resolved_broll,
            extract_shorts=params.get("extract_shorts", False),
            top_k=params.get("top_k", 4),
            clip_duration=params.get("clip_duration", 58.0),
            min_clip_duration=params.get("min_clip_duration", 30.0),
            max_clip_duration=params.get("max_clip_duration", 60.0),
            gameplay_theme=params.get("gameplay_theme", "minecraft"),
            use_memes=params.get("use_memes", False),
            hook_mode=params.get("hook_mode", False),
            hook_title=params.get("hook_title"),
            target_topics=params.get("target_topics"),
            progress_callback=_on_progress,
            project_id=proj_id,
            add_subtitles=params.get("add_subtitles", True),
            custom_font=params.get("custom_font"),
            font_size=params.get("font_size"),
            font_color=params.get("font_color"),
            cut_long_pauses=params.get("cut_long_pauses", True),
            pause_threshold_ms=params.get("pause_threshold_ms", 1200),
            remove_filler_words=params.get("remove_filler_words", True),
        )

        thumb_path = None
        clips_count = 1
        if isinstance(res, dict):
            if "thumbnail_9_16" in res and res["thumbnail_9_16"]:
                thumb_path = str(res["thumbnail_9_16"])
            elif "thumbnail_16_9" in res and res["thumbnail_16_9"]:
                thumb_path = str(res["thumbnail_16_9"])
            if "shorts" in res and isinstance(res["shorts"], list):
                clips_count = len(res["shorts"])

        if proj_id:
            update_project_status(
                proj_id,
                status="completed",
                progress=100.0,
                thumbnail=thumb_path,
                clips_count=clips_count,
                progress_message="Clips ready",
            )
            clips_payload = []
            if isinstance(res, dict) and "shorts" in res and isinstance(res["shorts"], list):
                for s in res["shorts"]:
                    clips_payload.append({
                        "id": f"clip_{s.get('index', 1)}",
                        "filename": s.get("video_filename"),
                        "path": str(res.get("pack_dir", "")) + "/" + str(s.get("video_filename", "")),
                        "duration": s.get("duration", 30),
                        "virality_score": s.get("viral_score", 90),
                        "hook_title": s.get("suggested_title", "Viral Clip"),
                        "transcript": s.get("text", ""),
                        "thumbnail": s.get("cover_filename"),
                    })
            _notify_frontend_progress({
                "project_id": proj_id,
                "progress": 100.0,
                "message": "Clips ready",
                "status": "completed",
                "clips": clips_payload,
            })
        return {"result": str(res), "project_id": proj_id, "clips_count": clips_count}
    except Exception as exc:
        err_msg = str(exc)
        if proj_id:
            update_project_status(
                proj_id,
                status="failed",
                progress=0.0,
                progress_message=f"Pipeline error: {err_msg}",
            )
            _notify_frontend_progress({
                "project_id": proj_id,
                "progress": 0.0,
                "status": "failed",
                "error": err_msg,
            })
        raise


def dispatch_pipeline_async(params: Dict[str, Any], broadcaster: Any) -> str:
    """
    Submits video production task into the background worker queue.
    
    Args:
        params: Pipeline execution configuration.
        broadcaster: Active websocket broadcaster for live events.
        
    Returns:
        str: Enqueued job unique identifier.
    """
    from src.web_studio.queue_manager import task_queue
    src = params.get("input_source", "video")
    stem = Path(src).stem if "://" not in src else src[:25]
    job = task_queue.enqueue_job(
        job_type="pipeline_run",
        params=params,
        priority=3,
        title=f"Viral Production: {stem}",
    )
    return job["id"]


# Register handler with background queue engine
from src.web_studio.queue_manager import task_queue
task_queue.register_handler("pipeline_run", execute_pipeline_job)
