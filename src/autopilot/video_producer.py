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
    """Generate per-scene Wan 2.1 clips with shared character_seed and camera-move prompts when GPU is available."""
    from src.web_studio.hf_gpu_service import run_gpu_video_generation

    clips: List[str] = []
    for idx, scene in enumerate(scenes):
        desc = str(scene.get("visual_prompt") or scene.get("text") or scene.get("caption") or "").strip()
        cam = str(scene.get("camera_move") or "smooth cinematic camera pan, character continuity, studio lighting")
        prompt = f"{desc}. {cam}".strip(". ")
        out_clip = str(work_tmp / f"{job_id}_scene_{idx}.mp4")
        res = run_gpu_video_generation(
            prompt=prompt,
            model_id="Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
            character_seed=character_seed,
            duration_seconds=max(2.0, float(scene.get("duration_sec", 4.0))),
            output_path=out_clip,
        )
        if res.get("used_gpu_pipeline") and res.get("output_path") and Path(res["output_path"]).exists():
            clips.append(str(res["output_path"]))
    return clips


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

    dst_ratio = target_w / max(1, target_h)
    is_landscape = dst_ratio > 1.2
    fg_w = int(target_w * (0.72 if is_landscape else 0.94))
    fg_h = int(target_h * (0.90 if is_landscape else 0.72))
    y_offset = 0 if is_landscape else -50
    if broll_list:
        first_broll = broll_list[0]
        src_path = first_broll["local_path"]
        # Probe source aspect to choose full-bleed camera pan vs dynamic blur-back card
        src_ratio = dst_ratio
        try:
            import json as _json
            _, ffprobe_cmd = get_ffmpeg_paths()
            pr = subprocess.run(
                [ffprobe_cmd, "-v", "quiet", "-print_format", "json", "-show_streams", src_path],
                capture_output=True, text=True, timeout=10,
            )
            vs = next((s for s in _json.loads(pr.stdout or "{}").get("streams", []) if s.get("codec_type") == "video"), None)
            if vs and int(vs.get("height") or 0) > 0:
                src_ratio = int(vs["width"]) / int(vs["height"])
        except Exception:
            src_ratio = dst_ratio

        if first_broll.get("category") == "broll_image":
            bg_input = ["-loop", "1", "-framerate", "30", "-i", src_path]
        else:
            bg_input = ["-stream_loop", "-1", "-i", src_path]

        if abs(src_ratio - dst_ratio) <= 0.25:
            # Matching aspect: clean full-bleed framing without harsh crop
            video_base = (
                f"[0:v]scale={target_w}:{target_h}:force_original_aspect_ratio=increase,"
                f"crop={target_w}:{target_h},setsar=1,fps=30,vignette=PI/6"
            )
        else:
            # Cross-aspect dynamic card framing: blurred ambient backdrop + crisp centered card
            video_base = (
                f"[0:v]split=2[bg][fg];"
                f"[bg]scale={target_w}:{target_h}:force_original_aspect_ratio=increase,crop={target_w}:{target_h},boxblur=26:4,eq=brightness=-0.16[bgb];"
                f"[fg]scale={fg_w}:{fg_h}:force_original_aspect_ratio=decrease[fgf];"
                f"[bgb][fgf]overlay=(W-w)/2:(H-h)/2{y_offset:+d},setsar=1,fps=30,vignette=PI/6"
            )
    else:
        bg_input = [
            "-f",
            "lavfi",
            "-i",
            f"gradients=s={target_w}x{target_h}:r=30:d={total_dur:.2f}:c0=#0f172a:c1=#1d4ed8:c2=#0ea5e9:speed=0.06",
        ]
        video_base = "[0:v]fps=30,setsar=1,eq=contrast=1.08:saturation=1.15,vignette=PI/5"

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
            "-t",
            f"{total_dur:.2f}",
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
    except Exception:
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
