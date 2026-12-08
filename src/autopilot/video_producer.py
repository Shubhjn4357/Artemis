"""
Python FFmpeg 9:16 Video Production Engine.
Renders 1080x1920 30fps H.264/AAC yuv420p faststart MP4s with animated ASS subtitles,
Ken Burns/zoom camera motion, licensed B-roll (or procedural studio canvas), and SFX audio mix.
"""

from __future__ import annotations

import subprocess
import uuid
from pathlib import Path
from typing import Any, Dict, List

from src.autopilot.asset_manager import prepare_story_assets, validate_assets_licensed
from src.autopilot.qa_and_metadata import build_ffmpeg_seo_metadata_args, generate_platform_metadata
from src.autopilot.store import AutopilotStore
from src.autopilot.voice_synthesizer import synthesize_story_voiceover
from src.config import OUTPUT_DIR, WORKSPACE_DIR, get_ffmpeg_paths


def _ass_time(seconds: float) -> str:
    cs = max(0, int(round(seconds * 100)))
    h = cs // 360000
    m = (cs % 360000) // 6000
    s = (cs % 6000) // 100
    rem = cs % 100
    return f"{h}:{m:02d}:{s:02d}.{rem:02d}"


def build_animated_ass_subtitles(
    scenes: List[Dict[str, Any]],
    out_ass: Path,
    play_res_x: int = 1080,
    play_res_y: int = 1920,
    max_words_per_beat: int = 3,
) -> Path:
    """Writes overflow-safe kinetic ASS subtitles chunked into 2-4 word rhythmic beats."""
    font_size = max(40, min(54, int(play_res_x * 0.05)))
    margin_lr = max(90, int(play_res_x * 0.11))
    margin_v = max(140, int(play_res_y * 0.15))
    header = f"""[Script Info]
Title: NEXUS Viral Autopilot Captions
ScriptType: v4.00+
PlayResX: {play_res_x}
PlayResY: {play_res_y}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: HookStyle,Arial,{font_size},&H0000E5FF,&H00FFFFFF,&H000F172A,&HA0000000,-1,0,0,0,100,100,0,0,1,4,2,2,{margin_lr},{margin_lr},{margin_v},1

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
) -> List[str]:
    """Generate per-scene Wan 2.1 clips with shared character_seed and camera-move prompts when cached & GPU is available."""
    import os
    cache_dir = Path(os.environ.get("HF_HOME", "/data/hf_cache"))
    slug = "Wan-AI--Wan2.1-T2V-1.3B-Diffusers"
    if not (cache_dir / slug).exists() and not (cache_dir / "hub" / f"models--{slug}").exists():
        return []
    from src.web_studio.hf_gpu_service import run_gpu_video_generation

    clips: List[str] = []
    # Generate key hero AI shots (first 3 scenes) so generation finishes fast & smoothly without stalling
    for idx, scene in enumerate(scenes[:3]):
        desc = str(
            scene.get("visual_direction")
            or scene.get("visual_prompt")
            or scene.get("visual")
            or scene.get("caption_text")
            or ""
        ).strip()
        cam_obj = scene.get("camera") or {}
        cam = str((cam_obj.get("movement") if isinstance(cam_obj, dict) else "") or scene.get("camera_move") or "smooth cinematic camera pan, character continuity, studio lighting")
        prompt = f"{desc}, camera {cam}, cinematic lighting, high detail".strip(", ")
        out_clip = str(work_tmp / f"{job_id}_scene_{idx}.mp4")
        res = run_gpu_video_generation(
            prompt=prompt,
            model_id="Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
            character_seed=character_seed,
            duration_seconds=max(2.0, float(scene.get("duration_sec", 4.0))),
            output_path=out_clip,
            auto_download=False,
        )
        if res.get("used_gpu_pipeline") and res.get("output_path") and Path(res["output_path"]).exists():
            clips.append(str(res["output_path"]))
    return clips


def _build_multiscene_visual_track(
    scenes: List[Dict[str, Any]],
    broll_list: List[Dict[str, Any]],
    work_tmp: Path,
    job_id: str,
    target_w: int,
    target_h: int,
) -> Path | None:
    """Renders per-scene animated/B-roll segments with distinct framing/palettes and stitches them via concat."""
    if not scenes:
        return None
    ffmpeg_cmd, ffprobe_cmd = get_ffmpeg_paths()
    palettes = [
        ("0x0f172a", "0x1d4ed8"),
        ("0x1e1b4b", "0x7c3aed"),
        ("0x022c22", "0x059669"),
        ("0x2e1065", "0xdb2777"),
        ("0x172554", "0x0284c7"),
        ("0x18181b", "0xd97706"),
    ]
    dst_ratio = target_w / max(1, target_h)
    is_landscape = dst_ratio > 1.2
    fg_w = int(target_w * (0.72 if is_landscape else 0.94))
    fg_h = int(target_h * (0.90 if is_landscape else 0.72))
    y_offset = 0 if is_landscape else -50

    wan_clips = generate_scene_clips_with_continuity(scenes, work_tmp, job_id)
    scene_paths: List[Path] = []
    for idx, sc in enumerate(scenes):
        sc_dur = max(1.5, float(sc.get("duration_sec", sc.get("duration", 4.0)) or 4.0))
        out_seg = work_tmp / f"{job_id}_seg_{idx:02d}.mp4"
        wan_clip = wan_clips[idx] if idx < len(wan_clips) else None
        broll = broll_list[idx % len(broll_list)] if broll_list else None
        src_path = wan_clip or (broll["local_path"] if broll else None)
        is_image = (not wan_clip) and bool(broll and broll.get("category") == "broll_image")

        progress_bar = f"drawbox=x=0:y=0:w={target_w}:h=8:color=0x38bdf8@0.85:t=fill"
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
                vf = f"[0:v]scale={target_w}:{target_h}:force_original_aspect_ratio=increase,crop={target_w}:{target_h},setsar=1,fps=30,vignette=PI/6,{progress_bar}[v]"
            else:
                vf = (
                    f"[0:v]split=2[bg][fg];"
                    f"[bg]scale={target_w}:{target_h}:force_original_aspect_ratio=increase,crop={target_w}:{target_h},boxblur=26:4,eq=brightness=-0.16[bgb];"
                    f"[fg]scale={fg_w}:{fg_h}:force_original_aspect_ratio=decrease[fgf];"
                    f"[bgb][fgf]overlay=(W-w)/2:(H-h)/2{y_offset:+d},setsar=1,fps=30,vignette=PI/6,{progress_bar}[v]"
                )
            p = subprocess.run(
                [ffmpeg_cmd, "-y", "-t", f"{sc_dur:.2f}", *inp, "-filter_complex", vf, "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", str(out_seg)],
                capture_output=True, text=True, timeout=60,
            )
            rendered_ok = p.returncode == 0 and out_seg.exists()

        if not rendered_ok:
            c0, c1 = palettes[idx % len(palettes)]
            box_w = int(target_w * 0.86)
            box_h = int(target_h * 0.56)
            box_x = int((target_w - box_w) / 2)
            box_y = int((target_h - box_h) / 2 - (0 if is_landscape else 60))
            # Universal FFmpeg filter graph (compatible with FFmpeg 4/5/6/7/8) using split+overlay sliding bar
            vf_proc = (
                f"[0:v]drawbox=x={box_x}:y={box_y}:w={box_w}:h={box_h}:color={c1}@0.78:t=fill,"
                f"drawbox=x={box_x}:y={box_y}:w={box_w}:h={box_h}:color=0x38bdf8@0.95:t=6[base];"
                f"color=c=0xfacc15:s=180x14:r=30:d={sc_dur:.2f}[bar];"
                f"[base][bar]overlay=x='mod(t*260,{target_w})':y={box_y+26}:shortest=1[v]"
            )
            p2 = subprocess.run(
                [ffmpeg_cmd, "-y", "-f", "lavfi", "-i", f"color=c={c0}:s={target_w}x{target_h}:r=30:d={sc_dur:.2f}", "-filter_complex", vf_proc, "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", str(out_seg)],
                capture_output=True, text=True, timeout=45,
            )
            if p2.returncode == 0 and out_seg.exists():
                rendered_ok = True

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
) -> Dict[str, Any]:
    """Produces a 1080x1920 30fps H.264/AAC MP4 video for a validated StoryPlan."""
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
    ass_path = build_animated_ass_subtitles(
        scenes,
        work_tmp / f"{job_id}_captions.ass",
        play_res_x=target_w,
        play_res_y=target_h,
        max_words_per_beat=max_words,
    )
    out_mp4 = OUTPUT_DIR / f"nexus_{job_id}.mp4"

    broll_list = assets.get("broll", [])
    sfx_map = assets.get("sfx", {})
    primary_sfx = next(iter(sfx_map.values()))["local_path"]

    # Synthesize natural human voiceover (English or Hinglish)
    voice_wav = work_tmp / f"{job_id}_voice.wav"
    cfg = store.get_config()
    synthesize_story_voiceover(story_plan, voice_wav, preferred_languages=cfg.get("languages"))

    # Escape path for FFmpeg subtitles filter on Windows/Linux
    ass_escaped = str(ass_path.resolve()).replace("\\", "/").replace(":", "\\:")

    # Build multi-scene animated visual track (distinct B-roll, Wan 2.1, or procedural motion cards per scene)
    stitched_visual = _build_multiscene_visual_track(scenes, broll_list, work_tmp, job_id, target_w, target_h)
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

    # Build fallback-safe video filter in case FFmpeg build lacks gradients source
    try:
        filter_complex = (
            f"{video_base},subtitles='{ass_escaped}'[vout];"
            f"[1:a]atrim=0:{total_dur:.2f},volume=1.0[voice];"
            f"[2:a]aloop=loop=-1:size=44100,atrim=0:{total_dur:.2f},volume=0.22[sfx];"
            f"[voice][sfx]amix=inputs=2:duration=first:dropout_transition=2[aout]"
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
        # Universal lavfi color+drawbox fallback supported by every FFmpeg binary
        universal_vf = (
            f"drawbox=x=60:y=160:w=960:h=1600:color=0x1e293b@0.85:t=fill,"
            f"subtitles='{ass_escaped}'"
        )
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

    return {
        "artifact_id": f"art-{uuid.uuid4().hex[:8]}",
        "file_path": str(out_mp4),
        "width": target_w,
        "height": target_h,
        "duration_seconds": total_dur,
        "asset_ids": asset_ids,
    }
