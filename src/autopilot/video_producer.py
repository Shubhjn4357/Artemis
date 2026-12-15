"""
Python FFmpeg 9:16 Video Production Engine.
Renders 1080x1920 30fps H.264/AAC yuv420p faststart MP4s with animated ASS subtitles,
Ken Burns/zoom camera motion, licensed B-roll (or procedural studio canvas), and SFX audio mix.
"""

from __future__ import annotations

import shutil
import subprocess
import uuid
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from src.autopilot.asset_manager import (
    ensure_self_authored_licenses,
    prepare_story_assets,
    validate_assets_licensed,
)
from src.autopilot.qa_and_metadata import build_ffmpeg_seo_metadata_args, generate_platform_metadata
from src.autopilot.store import AutopilotStore
from src.autopilot.voice_synthesizer import synthesize_story_voiceover
from src.config import OUTPUT_DIR, WORKSPACE_DIR, get_ffmpeg_paths


def _notify_render_progress(callback: Optional[Callable[[Dict[str, Any]], None]], event: Dict[str, Any]) -> None:
    if callback is None:
        return
    try:
        callback(event)
    except Exception:
        # Telemetry must never turn a successful render into a failed job.
        return


def _ass_time(seconds: float) -> str:
    cs = max(0, int(round(seconds * 100)))
    h = cs // 360000
    m = (cs % 360000) // 6000
    s = (cs % 6000) // 100
    rem = cs % 100
    return f"{h}:{m:02d}:{s:02d}.{rem:02d}"


def _hex_to_ass_bgr(hex_color: str, alpha: str = "00") -> str:
    h = (hex_color or "#FFFFFF").strip().lstrip("#")
    if len(h) != 6:
        h = "FFFFFF"
    r, g, b = h[0:2], h[2:4], h[4:6]
    return f"&H{alpha}{b}{g}{r}".upper()


def build_animated_ass_subtitles(
    scenes: List[Dict[str, Any]],
    out_ass: Path,
    play_res_x: int = 1080,
    play_res_y: int = 1920,
    max_words_per_beat: int = 3,
    caption_style_id: str = "kinetic_yellow_pop",
) -> Path:
    """Writes overflow-safe kinetic ASS subtitles styled from CAPTION_STYLES registry."""
    from src.video_studio.registries import CAPTION_STYLES

    cap_style = next((c for c in CAPTION_STYLES if c["id"] == caption_style_id), CAPTION_STYLES[0])
    primary_ass = _hex_to_ass_bgr(cap_style["highlight_color"])
    secondary_ass = _hex_to_ass_bgr(cap_style["primary_color"])
    uppercase = bool(cap_style.get("uppercase", False))

    font_size = max(44, min(64, int(play_res_x * 0.044)))
    margin_lr = max(90, int(play_res_x * 0.11))
    margin_v = max(84, int(play_res_y * 0.11))
    header = f"""[Script Info]
Title: NEXUS Viral Autopilot Captions
ScriptType: v4.00+
PlayResX: {play_res_x}
PlayResY: {play_res_y}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: HookStyle,Arial,{font_size},{primary_ass},{secondary_ass},&H00090D16,&HB8090D16,-1,0,0,0,100,100,0,0,3,8,0,2,{margin_lr},{margin_lr},{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    for sc in scenes:
        t0 = float(sc["start_sec"])
        dur = max(0.5, float(sc["duration_sec"]))
        text = str(sc.get("caption_text") or sc.get("narration") or "").replace("\n", " ").strip()
        if not text:
            continue
        if uppercase:
            text = text.upper()
        words = text.split()
        # Split into clean 2-3 word kinetic beats so lines never overflow horizontally
        chunks = [
            words[i : i + max_words_per_beat]
            for i in range(0, len(words), max_words_per_beat)
        ]
        chunk_dur = dur / max(1, len(chunks))
        for idx, chunk in enumerate(chunks):
            c_start = t0 + idx * chunk_dur
            c_end = t0 + (idx + 1) * chunk_dur
            per_word_cs = max(8, int((chunk_dur * 100) / max(1, len(chunk))))
            pop = r"{\fscx108\fscy108\t(0,85,\fscx100\fscy100)\fad(60,60)}"
            karaoke = " ".join(f"{{\\kf{per_word_cs}}}{w}" for w in chunk)
            lines.append(f"Dialogue: 0,{_ass_time(c_start)},{_ass_time(c_end)},HookStyle,,0,0,0,,{pop}{karaoke}\n")

    out_ass.parent.mkdir(parents=True, exist_ok=True)
    out_ass.write_text("".join(lines), encoding="utf-8")
    return out_ass


def resolve_aspect_dimensions(aspect_ratio: str = "9:16") -> tuple[int, int]:
    """Return (width, height) for 9:16 vertical, 16:9 horizontal, or 1:1 square."""
    ratio = (aspect_ratio or "9:16").strip()
    if ratio == "16:9":
        return 1920, 1080
    if ratio == "1:1":
        return 1080, 1080
    return 1080, 1920


def generate_scene_clips_with_continuity(
    scenes: List[Dict[str, Any]],
    work_tmp: Path,
    job_id: str,
    character_seed: int = 42,
    prompt_style: str = "",
    recipe: Dict[str, Any] | None = None,
    target_w: int = 1080,
    target_h: int = 1920,
    animation_mode: str = "auto_character_first",
    negative_prompt_override: str = "",
    video_model: str = "auto",
    aspect_ratio: str = "16:9",
    render_telemetry: List[Dict[str, Any]] | None = None,
) -> List[Optional[str]]:
    """
    Generates scene clips with explicitly selected engines, or local Wan Diffusers
    from verified /data weights when no hosted engine is selected.
    """
    if animation_mode == "canvas_2d_character" or video_model == "canvas_2d":
        return []
    from src.video_studio.wan_animator import (
        build_wan22_negative_prompt,
    )

    from src.web_studio.hf_gpu_service import inspect_cached_model
    hf_wan22 = inspect_cached_model("Wan-AI/Wan2.2-TI2V-5B-Diffusers")["complete"]
    hf_wan21 = inspect_cached_model("Wan-AI/Wan2.1-T2V-1.3B-Diffusers")["complete"]
    remote_engines = {"minimax_h3", "pi_h3", "ltx_25", "ltx_distilled"}
    use_remote_space = video_model in remote_engines

    if not use_remote_space and not hf_wan22 and not hf_wan21:
        return []

    # Preserve source-scene positions even when a provider fails for an earlier scene.
    clips: List[Optional[str]] = [None] * min(len(scenes), 3)
    style_id = str((recipe or {}).get("template_id") or "paper_billions_comedy")
    neg_prompt = (negative_prompt_override or "").strip() or build_wan22_negative_prompt(style_id)

    for idx, scene in enumerate(scenes[:3]):
        desc = str(
            scene.get("visual_direction")
            or scene.get("visual_prompt")
            or scene.get("visual")
            or scene.get("caption_text")
            or ""
        ).strip()
        quality_feedback = str(scene.get("quality_feedback") or "").strip()
        if quality_feedback:
            desc = f"{desc}. QA repair direction: {quality_feedback[:600]}"
        cam_obj = scene.get("camera") or {}
        cam = str((cam_obj.get("movement") if isinstance(cam_obj, dict) else "") or scene.get("camera_move") or "smooth dolly-in camera movement")
        prompt = f"{desc}, {prompt_style}, camera {cam}".strip(", ")
        dur_sec = max(2.0, float(scene.get("duration_sec", 4.0)))
        out_clip = work_tmp / f"{job_id}_scene_{idx}.mp4"

        if use_remote_space:
            from src.video_studio.remote_video_spaces import call_hf_video_space
            # Respect MiniMax H3 free-tier quota (1-2 clips/day) by routing scene 1 to H3 and follow-up clips via fast pi_h3/ltx_distilled
            target_engine = video_model if (video_model != "minimax_h3" or idx == 0) else "pi_h3"
            r_res = call_hf_video_space(
                target_engine,
                prompt=prompt,
                aspect_ratio=aspect_ratio,
                duration_sec=min(5.0, dur_sec),
                negative_prompt=str(scene.get("negative_prompt") or neg_prompt),
                seed=character_seed + idx,
                out_path=out_clip,
            )
            if r_res.get("ok") and out_clip.exists():
                clips[idx] = str(out_clip)
                if render_telemetry is not None:
                    render_telemetry.append({"scene_id": str(scene.get("scene_id") or scene.get("scene_index") or idx + 1), "actual_engine": str(r_res.get("engine_id") or target_engine), "model_id": str(r_res.get("engine_id") or target_engine), "status": "rendered"})
                continue

        if hf_wan22 or hf_wan21:
            from src.web_studio.hf_gpu_service import get_configured_local_model, run_gpu_video_generation
            preferred = get_configured_local_model("video_gen")
            if preferred == "Wan-AI/Wan2.2-TI2V-5B-Diffusers" and hf_wan22:
                model_id = preferred
            elif preferred == "Wan-AI/Wan2.1-T2V-1.3B-Diffusers" and hf_wan21:
                model_id = preferred
            else:
                model_id = "Wan-AI/Wan2.2-TI2V-5B-Diffusers" if hf_wan22 else "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"
            res = run_gpu_video_generation(
                prompt=prompt,
                model_id=model_id,
                character_seed=character_seed,
                duration_seconds=min(5.0, dur_sec),
                width=480 if target_h > target_w else 832,
                height=832 if target_h > target_w else 480,
                output_path=str(out_clip),
                auto_download=False,
                negative_prompt=str(scene.get("negative_prompt") or neg_prompt),
            )
            if res.get("used_gpu_pipeline") and res.get("output_path") and Path(res["output_path"]).exists():
                clips[idx] = str(res["output_path"])
                if render_telemetry is not None:
                    render_telemetry.append({"scene_id": str(scene.get("scene_id") or scene.get("scene_index") or idx + 1), "actual_engine": "hf_gpu_pipeline", "model_id": str(res.get("model") or model_id), "status": "rendered"})
    return clips


def _build_multiscene_visual_track(
    scenes: List[Dict[str, Any]],
    broll_list: List[Dict[str, Any]],
    work_tmp: Path,
    job_id: str,
    target_w: int,
    target_h: int,
    template_id: str = "paper_billions_comedy",
    voice_wav: Path | None = None,
    accent_override: str = "",
    animation_mode: str = "auto_character_first",
    character_preset: str = "paper_billions_hero",
    negative_prompt_override: str = "",
    video_model: str = "auto",
    render_seed: int = 42,
    render_telemetry: List[Dict[str, Any]] | None = None,
    progress_callback: Optional[Callable[[Dict[str, Any]], None]] = None,
) -> Path | None:
    """Renders per-scene animated/B-roll segments driven by Wan 2.2, MiniMax H3/pi-H3/LTX, Comedy/Map Canvas, or FFmpeg template fx."""
    if not scenes:
        return None
    from src.video_studio.template_recipes import get_template_recipe

    recipe = get_template_recipe(template_id)
    if accent_override:
        recipe = {**recipe, "palette": [*recipe.get("palette", ["#1A1D2E", "#312E81", "#22C55E"])[:3], accent_override]}
    fx = recipe.get("ffmpeg_fx", {})
    c_bg = fx.get("bg", "0x0f172a")
    c_card = fx.get("card", "0x1d4ed8")
    c_accent = f"0x{accent_override.lstrip('#')}" if accent_override else fx.get("accent", "0x38bdf8")
    eq_expr = fx.get("eq", "contrast=1.06:saturation=1.08")
    vig_expr = fx.get("vignette", "PI/6")
    use_letterbox = bool(fx.get("letterbox"))
    use_scanline = bool(fx.get("scanline"))
    archetype = recipe.get("motion_archetype", "dolly_letterbox")

    ffmpeg_cmd, ffprobe_cmd = get_ffmpeg_paths()
    dst_ratio = target_w / max(1, target_h)
    is_landscape = dst_ratio > 1.2
    fg_w = int(target_w * (0.72 if is_landscape else 0.94))
    fg_h = int(target_h * (0.90 if is_landscape else 0.72))
    y_offset = 0 if is_landscape else -50
    aspect_str = "16:9" if is_landscape else ("1:1" if abs(dst_ratio - 1.0) < 0.1 else "9:16")

    wan_clips = generate_scene_clips_with_continuity(
        scenes,
        work_tmp,
        job_id,
        prompt_style=recipe.get("prompt_style", ""),
        recipe=recipe,
        target_w=target_w,
        target_h=target_h,
        animation_mode=animation_mode,
        negative_prompt_override=negative_prompt_override,
        video_model=video_model,
        character_seed=render_seed,
        aspect_ratio=aspect_str,
        render_telemetry=render_telemetry,
    )

    # Prioritize moving animated characters over static stock B-roll photos unless user picked hybrid_broll_cutaway
    should_animate_canvas = (
        animation_mode != "hybrid_broll_cutaway"
        and bool(animation_mode in ("auto_character_first", "canvas_2d_character", "wan22_local", "wan22_i2v_comfy") or fx.get("canvas_mode") or template_id not in ("cinematic_documentary", "history_chapter_doc"))
    )
    if not any(wan_clips) and should_animate_canvas and voice_wav is not None:
        preset_modes = {
            "geoglobe_mascot": "geoglobe_map",
            "cel_anime_hero": "paper_billions",
            "pixar_3d_inventor": "paper_billions",
            "paper_billions_hero": "paper_billions",
        }
        canvas_recipe = {
            **recipe,
            "ffmpeg_fx": {
                **fx,
                "canvas_mode": fx.get("canvas_mode") or preset_modes.get(character_preset, "paper_billions"),
            },
        }
        from src.video_studio.comedy_canvas_renderer import render_canvas_story_track
        canvas_mp4 = render_canvas_story_track(
            scenes=scenes,
            voice_wav=voice_wav,
            out_mp4=work_tmp / f"{job_id}_canvas_story.mp4",
            target_w=target_w,
            target_h=target_h,
            recipe=canvas_recipe,
            fps=24,
        )
        if canvas_mp4 and canvas_mp4.exists():
            if render_telemetry is not None:
                render_telemetry.extend({"scene_id": str(sc.get("scene_id") or sc.get("scene_index") or idx + 1), "actual_engine": "canvas_2d_story_track", "model_id": template_id, "status": "rendered"} for idx, sc in enumerate(scenes))
            if progress_callback is not None:
                for idx, sc in enumerate(scenes):
                    _notify_render_progress(progress_callback, {"completed_scenes": idx + 1, "total_scenes": len(scenes), "current_scene_id": str(sc.get("scene_id") or sc.get("scene_index") or idx + 1), "status": "rendering", "scene_engine": {"scene_id": str(sc.get("scene_id") or sc.get("scene_index") or idx + 1), "actual_engine": "canvas_2d_story_track", "model_id": template_id, "status": "rendered"}})
            return canvas_mp4
    scene_paths: List[Path] = []
    for idx, sc in enumerate(scenes):
        _notify_render_progress(progress_callback, {
            "completed_scenes": idx,
            "total_scenes": len(scenes),
            "current_scene_id": str(sc.get("scene_id") or sc.get("scene_index") or idx + 1),
            "status": "rendering_scene",
        })
        sc_dur = max(1.5, float(sc.get("duration_sec", sc.get("duration", 4.0)) or 4.0))
        out_seg = work_tmp / f"{job_id}_seg_{idx:02d}.mp4"
        wan_clip = wan_clips[idx] if idx < len(wan_clips) else None
        broll = broll_list[idx % len(broll_list)] if broll_list else None
        src_path = wan_clip or (broll["local_path"] if broll else None)
        is_image = (not wan_clip) and bool(broll and broll.get("category") == "broll_image")

        extras: List[str] = [f"eq={eq_expr}"]
        if vig_expr and vig_expr != "0":
            extras.append(f"vignette={vig_expr}")
        if use_letterbox:
            bar_h = int(target_h * 0.085)
            extras.append(f"drawbox=x=0:y=0:w={target_w}:h={bar_h}:color=black:t=fill")
            extras.append(f"drawbox=x=0:y={target_h - bar_h}:w={target_w}:h={bar_h}:color=black:t=fill")
        if use_scanline:
            extras.append(f"drawgrid=width=0:height=8:thickness=1:color={c_accent}@0.12")
        if archetype in ("swiss_snap", "isometric_tech", "iso_cube"):
            extras.append(f"drawgrid=width={int(target_w/4)}:height={int(target_h/6)}:thickness=1:color={c_accent}@0.14")
        extras.append(f"drawbox=x=0:y=0:w={target_w}:h=10:color={c_accent}@0.90:t=fill")
        fx_chain = ",".join(extras)

        rendered_ok = False
        if src_path and Path(src_path).exists():
            src_ratio = dst_ratio
            try:
                import json as _json
                pr = subprocess.run(
                    [ffprobe_cmd, "-v", "quiet", "-print_format", "json", "-show_streams", str(src_path)],
                    capture_output=True, text=True, timeout=8,
                )
                vs = next((s for s in _json.loads(pr.stdout or "{}").get("streams", []) if s.get("codec_type") == "video"), None)
                if vs and int(vs.get("height") or 0) > 0:
                    src_ratio = int(vs["width"]) / int(vs["height"])
            except Exception:
                src_ratio = dst_ratio

            inp = ["-loop", "1", "-framerate", "30", "-i", str(src_path)] if is_image else ["-stream_loop", "-1", "-i", str(src_path)]
            if abs(src_ratio - dst_ratio) <= 0.25:
                vf = f"[0:v]scale={target_w}:{target_h}:force_original_aspect_ratio=increase,crop={target_w}:{target_h},setsar=1,fps=30,{fx_chain}[v]"
            else:
                vf = (
                    f"[0:v]split=2[bg][fg];"
                    f"[bg]scale={target_w}:{target_h}:force_original_aspect_ratio=increase,crop={target_w}:{target_h},boxblur=26:4,eq=brightness=-0.16[bgb];"
                    f"[fg]scale={fg_w}:{fg_h}:force_original_aspect_ratio=decrease[fgf];"
                    f"[bgb][fgf]overlay=(W-w)/2:(H-h)/2{y_offset:+d},setsar=1,fps=30,{fx_chain}[v]"
                )
            p = subprocess.run(
                [ffmpeg_cmd, "-y", "-t", f"{sc_dur:.2f}", *inp, "-filter_complex", vf, "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", str(out_seg)],
                capture_output=True, text=True, timeout=60,
            )
            rendered_ok = p.returncode == 0 and out_seg.exists()
        source_was_rendered = rendered_ok

        if not rendered_ok:
            box_w = int(target_w * 0.84)
            box_h = int(target_h * 0.54)
            box_x = int((target_w - box_w) / 2)
            box_y = int((target_h - box_h) / 2 - (0 if is_landscape else 60))
            vf_proc = (
                f"[0:v]drawbox=x={box_x}:y={box_y}:w={box_w}:h={box_h}:color={c_card}@0.82:t=fill,"
                f"drawbox=x={box_x}:y={box_y}:w={box_w}:h={box_h}:color={c_accent}@0.95:t=6,{fx_chain}[base];"
                f"color=c={c_accent}:s=180x14:r=30:d={sc_dur:.2f}[bar];"
                f"[base][bar]overlay=x='mod(t*260,{target_w})':y={box_y+26}:shortest=1[v]"
            )
            p2 = subprocess.run(
                [ffmpeg_cmd, "-y", "-f", "lavfi", "-i", f"color=c={c_bg}:s={target_w}x{target_h}:r=30:d={sc_dur:.2f}", "-filter_complex", vf_proc, "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", str(out_seg)],
                capture_output=True, text=True, timeout=45,
            )
            if p2.returncode == 0 and out_seg.exists():
                rendered_ok = True

        scene_id = str(sc.get("scene_id") or sc.get("scene_index") or idx + 1)
        existing_route = next((row for row in (render_telemetry or []) if str(row.get("scene_id")) == scene_id), None)
        if existing_route is not None and not source_was_rendered and rendered_ok:
            prior_fallbacks = existing_route.get("fallback_history") if isinstance(existing_route.get("fallback_history"), list) else []
            existing_route["fallback_history"] = [*prior_fallbacks, {"provider": existing_route.get("actual_engine"), "reason": "Generated clip could not be normalized; FFmpeg procedural scene was used."}]
            existing_route["actual_engine"] = "ffmpeg_procedural_card"
            existing_route["model_id"] = template_id
        if render_telemetry is not None and existing_route is None:
            if wan_clip and Path(wan_clip).exists():
                actual_engine = "video_model_clip"
            elif broll and Path(str(broll.get("local_path") or "")).exists():
                actual_engine = "licensed_broll_motion"
            else:
                actual_engine = "ffmpeg_procedural_card"
            render_telemetry.append({"scene_id": scene_id, "actual_engine": actual_engine, "model_id": template_id, "status": "rendered" if rendered_ok else "failed"})

        if progress_callback is not None:
            scene_route = next((row for row in (render_telemetry or []) if str(row.get("scene_id")) == str(sc.get("scene_id") or sc.get("scene_index") or idx + 1)), {})
            _notify_render_progress(progress_callback, {"completed_scenes": idx + 1, "total_scenes": len(scenes), "current_scene_id": str(sc.get("scene_id") or sc.get("scene_index") or idx + 1), "status": "rendering", "scene_engine": scene_route})

        if rendered_ok:
            scene_paths.append(out_seg)

    if not scene_paths:
        return None
    concat_file = work_tmp / f"{job_id}_scenes_concat.txt"
    concat_file.write_text("".join(f"file '{sp.resolve().as_posix()}'\n" for sp in scene_paths), encoding="utf-8")
    stitched = work_tmp / f"{job_id}_stitched.mp4"
    pr_c = subprocess.run(
        [ffmpeg_cmd, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_file), "-c", "copy", str(stitched)],
        capture_output=True, text=True, timeout=60,
    )
    if pr_c.returncode == 0 and stitched.exists():
        return stitched
    return scene_paths[0]


def produce_vertical_reel(
    store: AutopilotStore,
    story_plan: Dict[str, Any],
    job_id: str,
    progress_callback: Optional[Callable[[Dict[str, Any]], None]] = None,
) -> Dict[str, Any]:
    """Produces a template-styled 24/30fps H.264/AAC MP4 video via the permanent C++20 3D Styles engine."""
    style_id_raw = str(story_plan.get("visual_style") or story_plan.get("format_type") or "").strip().lower()
    explicit_video_model = str(story_plan.get("video_model") or "auto").strip().lower()
    use_external_diffusion = explicit_video_model in {"wan_2_2", "wan2.2", "ltx"}
    if not use_external_diffusion:
        from src.autopilot.voice_synthesizer import synthesize_story_voiceover
        from src.cpp_3d_styles.catalog import resolve_cpp_style_id
        from src.universal_studio.engines.cpp3d_engine import Cpp3DEngine
        from src.universal_studio.engines.threejs_engine import ThreeJsEngine
        from src.universal_studio.planner import classify_and_plan
        from src.universal_studio.schemas import StudioProjectRequest

        cpp_engine = Cpp3DEngine()
        use_cpp3d = cpp_engine.is_available()

        aspect_ratio = str(story_plan.get("aspect_ratio") or "9:16")
        language = str(story_plan.get("language") or "en")
        request = StudioProjectRequest(
            prompt=f"{story_plan.get('topic') or story_plan.get('title') or 'Original animated story'}. Story mode: {story_plan.get('story_mode') or 'auto'}.",
            title=str(story_plan.get("title") or story_plan.get("topic") or "Autopilot story"),
            platform="youtube_shorts" if aspect_ratio == "9:16" else "youtube",
            aspect_ratio=aspect_ratio,
            duration_sec=int(story_plan.get("total_duration_sec") or 42),
            language=language,
            preferred_engine="cpp3d" if use_cpp3d else "threejs",
            visual_style_id=style_id_raw or "cpp_auto",
            character_preset=str(story_plan.get("character_preset") or "paper_billions_hero"),
            character_guidance=str(story_plan.get("character_profile") or ""),
            story_mode=str(story_plan.get("story_mode") or "auto"),
            project_id=f"autopilot_{job_id}",
        )
        brief, visual_identity, storyboard = classify_and_plan(request, prepared_plan=story_plan)
        engine_project_dir = WORKSPACE_DIR / "studio_projects" / brief.project_id
        if use_cpp3d:
            cpp_style = resolve_cpp_style_id(style_id_raw, prompt=request.prompt, genre=brief.genre)
            storyboard.project["cpp_style_id"] = cpp_style["style_id"]
            auto_mode_raw = str(story_plan.get("format_type") or story_plan.get("visual_style") or "").strip().lower()
            storyboard.project["cpp_auto_vary"] = (
                auto_mode_raw in {"", "auto", "cpp_auto"} or auto_mode_raw.startswith("lumreels_")
            )
            audio_out = engine_project_dir / "voiceover.wav"
            voice_res = synthesize_story_voiceover(story_plan, audio_out, [language])
            if voice_res.get("ok") and not voice_res.get("fallback") and audio_out.exists():
                storyboard.project["cpp3d_audio_path"] = str(audio_out)
            scenes = story_plan.get("scenes") or []
            if scenes and story_plan.get("subtitles_enabled", True) is not False:
                ass_out = build_animated_ass_subtitles(
                    scenes,
                    engine_project_dir / "captions.ass",
                    play_res_x=brief.width or 1080,
                    play_res_y=brief.height or 1920,
                    caption_style_id=str(story_plan.get("caption_style_id") or "kinetic_yellow_pop"),
                )
                if ass_out.exists():
                    storyboard.project["cpp3d_ass_path"] = str(ass_out)
            engine = cpp_engine
            actual_eng = "cpp3d_software_rasterizer"
            model_label = cpp_style["style_id"]
        else:
            engine = ThreeJsEngine()
            actual_eng = "threejs_webgl"
            model_label = "local_procedural_world"

        if not engine.is_available():
            raise RuntimeError("The selected renderer is unavailable: " + ", ".join(engine.missing_dependencies()))
        rendered = engine.render(engine_project_dir, brief, visual_identity, storyboard)
        if rendered.status != "rendered" or not rendered.output_path:
            detail = rendered.error or rendered.missing_dependency or rendered.metadata.get("auto_debug") or rendered.status
            raise RuntimeError(f"Story render failed: {detail}")
        OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
        final_mp4 = OUTPUT_DIR / f"nexus_{job_id}.mp4"
        if Path(rendered.output_path).resolve() != final_mp4.resolve():
            shutil.copy2(rendered.output_path, final_mp4)
        return {
            "artifact_id": f"art-{uuid.uuid4().hex[:8]}",
            "file_path": str(final_mp4),
            "width": rendered.width or brief.width,
            "height": rendered.height or brief.height,
            "duration_seconds": rendered.duration_sec or brief.target_duration_sec,
            "asset_ids": [],
            "model_history": [{"scene_id": scene.id, "actual_engine": actual_eng, "model_id": model_label, "status": "rendered"} for scene in storyboard.scenes],
            "render_metadata": rendered.metadata,
        }

    # Route character-driven stories & Director blueprints through unified timeline orchestrator (no abstract stock fallback)
    if (
        story_plan.get("production_mode") == "character_driven_story"
        or story_plan.get("character_bible")
        or any(isinstance(s.get("character"), dict) for s in (story_plan.get("scenes") or []) if isinstance(s, dict))
    ):
        from src.video_engine.orchestrator import execute_production_timeline

        exec_plan = {**story_plan, "quality": "high"}
        res = execute_production_timeline(
            project_id=str(story_plan.get("opportunity_id") or story_plan.get("id") or job_id),
            plan=exec_plan,
            job_id=job_id,
            progress_callback=progress_callback,
        )
        ensure_self_authored_licenses(
            store,
            res.get("asset_ids") or [],
            res["file_path"],
            duration_sec=float(res.get("duration_seconds") or 15.0),
        )
        return {
            "artifact_id": f"art-{uuid.uuid4().hex[:8]}",
            "file_path": res["file_path"],
            "width": res["width"],
            "height": res["height"],
            "duration_seconds": res["duration_seconds"],
            "asset_ids": res["asset_ids"],
            "model_history": res.get("model_history") or [],
        }

    assets = prepare_story_assets(store, story_plan)
    asset_ids = [a["asset_id"] for a in assets["sfx"].values()] + [b["asset_id"] for b in assets["broll"]]
    if not validate_assets_licensed(store, asset_ids):
        raise RuntimeError("Asset licensing verification failed before FFmpeg render.")

    ffmpeg_cmd, _ = get_ffmpeg_paths()
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    work_tmp = WORKSPACE_DIR / "nexus_tmp"
    work_tmp.mkdir(parents=True, exist_ok=True)

    scenes = story_plan.get("scenes", [])
    scenes_dur = sum(float(s.get("duration_sec", s.get("duration", 0)) or 0) for s in scenes)
    total_dur = max(4.0, float(story_plan.get("total_duration_sec") or scenes_dur or 30.0))
    target_w, target_h = resolve_aspect_dimensions(str(story_plan.get("aspect_ratio", "9:16")))
    max_words = int(story_plan.get("max_words_per_beat", 3))
    template_id = str(story_plan.get("format_type") or "cinematic_documentary")
    caption_style_id = str(story_plan.get("caption_style_id") or "kinetic_yellow_pop")

    out_mp4 = OUTPUT_DIR / f"nexus_{job_id}.mp4"

    broll_list = assets.get("broll", [])
    sfx_map = assets.get("sfx", {})
    primary_sfx = next(iter(sfx_map.values()))["local_path"]

    # Synthesize natural human voiceover FIRST so video & captions lock tightly to actual audio duration
    voice_wav = work_tmp / f"{job_id}_voice.wav"
    cfg = store.get_config()
    synthesize_story_voiceover(story_plan, voice_wav, preferred_languages=cfg.get("languages"))

    actual_voice_dur = 0.0
    if voice_wav.exists():
        try:
            import wave
            with wave.open(str(voice_wav), "rb") as wf:
                actual_voice_dur = wf.getnframes() / float(max(1, wf.getframerate()))
        except Exception:
            actual_voice_dur = 0.0
    if actual_voice_dur > 2.0 and scenes:
        scale = actual_voice_dur / max(1.0, scenes_dur or total_dur)
        cur = 0.0
        synced_scenes: List[Dict[str, Any]] = []
        for s in scenes:
            sd = round(max(1.2, float(s.get("duration_sec", s.get("duration", 4.0)) or 4.0) * scale), 3)
            synced_scenes.append({**s, "start_sec": round(cur, 3), "duration_sec": sd})
            cur += sd
        scenes = synced_scenes
        total_dur = max(4.0, round(actual_voice_dur + 0.35, 2))

    ass_path = build_animated_ass_subtitles(
        scenes,
        work_tmp / f"{job_id}_captions.ass",
        play_res_x=target_w,
        play_res_y=target_h,
        max_words_per_beat=max_words,
        caption_style_id=caption_style_id,
    )

    # Escape path for FFmpeg subtitles filter on Windows/Linux
    ass_escaped = str(ass_path.resolve()).replace("\\", "/").replace(":", "\\:")

    # Build multi-scene animated visual track driven by the chosen template recipe
    render_telemetry: List[Dict[str, Any]] = []
    stitched_visual = _build_multiscene_visual_track(
        scenes,
        broll_list,
        work_tmp,
        job_id,
        target_w,
        target_h,
        template_id=template_id,
        voice_wav=voice_wav,
        accent_override=str(story_plan.get("accent_color") or ""),
        animation_mode=str(story_plan.get("animation_mode") or "auto_character_first"),
        character_preset=str(story_plan.get("character_preset") or "paper_billions_hero"),
        negative_prompt_override=str(story_plan.get("negative_prompt") or ""),
        video_model=str(story_plan.get("video_model") or "auto"),
        render_seed=42 + int(story_plan.get("render_seed_offset") or 0),
        render_telemetry=render_telemetry,
        progress_callback=progress_callback,
    )
    if stitched_visual and stitched_visual.exists():
        bg_input = ["-stream_loop", "-1", "-i", str(stitched_visual)]
        video_base = f"[0:v]fps=30,setsar=1"
    else:
        bg_input = [
            "-f",
            "lavfi",
            "-i",
            f"color=c=0x0f172a:s={target_w}x{target_h}:r=30:d={total_dur:.2f}",
        ]
        video_base = "[0:v]fps=30,setsar=1"

    subs_enabled = story_plan.get("subtitles_enabled", True) is not False
    music_enabled = story_plan.get("music_enabled", True) is not False
    video_chain = f"{video_base},subtitles='{ass_escaped}'[vout];" if subs_enabled else f"{video_base}[vout];"
    sfx_vol = "0.22" if music_enabled else "0.0"
    try:
        audio_gain_db = float(story_plan.get("audio_gain_db") or 0.0)
    except (TypeError, ValueError):
        audio_gain_db = 0.0
    voice_volume = max(0.1, min(3.0, 0.95 * (10 ** (audio_gain_db / 20.0))))

    # Build fallback-safe video filter in case FFmpeg build lacks gradients source
    try:
        filter_complex = (
            f"{video_chain}"
            f"[1:a]apad=whole_dur={total_dur:.2f},atrim=0:{total_dur:.2f},volume={voice_volume:.4f}[voice];"
            f"[2:a]aloop=loop=-1:size=44100,atrim=0:{total_dur:.2f},volume={sfx_vol}[sfx];"
            f"[voice][sfx]amix=inputs=2:duration=first:dropout_transition=2,alimiter=limit=0.89[aout]"
        )
        cmd = [
            ffmpeg_cmd,
            "-y",
            *bg_input,
            "-i",
            str(voice_wav),
            "-i",
            primary_sfx,
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-map",
            "[aout]",
            "-t",
            f"{total_dur:.2f}",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-movflags",
            "+faststart",
            *build_ffmpeg_seo_metadata_args(generate_platform_metadata(story_plan).get("youtube")),
            str(out_mp4),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        if proc.returncode != 0:
            raise RuntimeError(proc.stderr[-300:])
    except Exception as exc:
        store.log_event("FFMPEG_WARN", f"Primary render fell back: {exc}", level="warning", job_id=job_id)
        # Universal lavfi color+drawbox fallback preserving voiceover when available
        universal_vf = (
            f"drawbox=x=60:y=160:w={max(240, target_w - 120)}:h={max(240, target_h - 320)}:color=0x1e293b@0.85:t=fill,"
            f"subtitles='{ass_escaped}'"
        )
        has_voice = voice_wav.exists() and voice_wav.stat().st_size > 128
        if has_voice:
            cmd_fallback = [
                ffmpeg_cmd,
                "-y",
                "-f",
                "lavfi",
                "-i",
                f"color=c=#0f172a:s={target_w}x{target_h}:r=30:d={total_dur:.2f}",
                "-i",
                str(voice_wav),
                "-i",
                primary_sfx,
                "-filter_complex",
                f"[0:v]{universal_vf}[vout];[1:a]apad=whole_dur={total_dur:.2f},atrim=0:{total_dur:.2f},volume={voice_volume:.4f}[v];[2:a]aloop=loop=-1:size=44100,atrim=0:{total_dur:.2f},volume={sfx_vol}[s];[v][s]amix=inputs=2:duration=first,alimiter=limit=0.89[aout]",
                "-map",
                "[vout]",
                "-map",
                "[aout]",
                "-t",
                f"{total_dur:.2f}",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-movflags",
                "+faststart",
                *build_ffmpeg_seo_metadata_args(generate_platform_metadata(story_plan).get("youtube")),
                str(out_mp4),
            ]
        else:
            cmd_fallback = [
                ffmpeg_cmd,
                "-y",
                "-f",
                "lavfi",
                "-i",
                f"color=c=#0f172a:s={target_w}x{target_h}:r=30:d={total_dur:.2f}",
                "-i",
                primary_sfx,
                "-filter_complex",
                f"[0:v]{universal_vf}[vout];[1:a]aloop=loop=-1:size=44100,atrim=0:{total_dur:.2f},volume=0.35[aout]",
                "-map",
                "[vout]",
                "-map",
                "[aout]",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-movflags",
                "+faststart",
                *build_ffmpeg_seo_metadata_args(generate_platform_metadata(story_plan).get("youtube")),
                str(out_mp4),
            ]
        proc2 = subprocess.run(cmd_fallback, capture_output=True, text=True, check=True, timeout=180)
        if proc2.returncode != 0:
            raise RuntimeError(f"FFmpeg fallback failed: {proc2.stderr[-300:]}")
    finally:
        # Immediately purge per-job intermediate scratch files so nexus_tmp does not bloat
        from src.asset_retention import cleanup_job_scratch
        cleanup_job_scratch(work_tmp, job_id)

    return {
        "artifact_id": f"art-{uuid.uuid4().hex[:8]}",
        "file_path": str(out_mp4),
        "width": target_w,
        "height": target_h,
        "duration_seconds": total_dur,
        "asset_ids": asset_ids,
        "model_history": render_telemetry,
    }
