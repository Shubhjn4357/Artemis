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


def build_animated_ass_subtitles(scenes: List[Dict[str, Any]], out_ass: Path) -> Path:
    """Writes platform-safe 1080x1920 ASS animated subtitles synchronized to story scenes."""
    header = """[Script Info]
Title: NEXUS Viral Autopilot Captions
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: HookStyle,Arial,64,&H0000D7FF,&H00FFFFFF,&H00101828,&H96000000,-1,0,0,0,100,100,0,0,3,6,0,2,80,80,340,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    for sc in scenes:
        t0 = float(sc["start_sec"])
        t1 = t0 + float(sc["duration_sec"])
        text = str(sc.get("caption_text") or sc.get("narration") or "").replace("\n", " ").strip()
        if not text:
            continue
        # Word-by-word karaoke sweep highlight + subtle pop-in scale
        words = text.split()
        per_word_cs = max(8, int((float(sc["duration_sec"]) * 100) / max(1, len(words))))
        karaoke_text = "{\\fad(120,100)}" + " ".join(f"{{\\kf{per_word_cs}}}{w}" for w in words)
        lines.append(f"Dialogue: 0,{_ass_time(t0)},{_ass_time(t1)},HookStyle,,0,0,0,,{karaoke_text}\n")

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

    total_dur = max(25.0, float(story_plan.get("total_duration_sec", 30.0)))
    target_w, target_h = resolve_aspect_dimensions(str(story_plan.get("aspect_ratio", "9:16")))
    scenes = story_plan.get("scenes", [])
    ass_path = build_animated_ass_subtitles(scenes, work_tmp / f"{job_id}_captions.ass")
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

    if broll_list:
        first_broll = broll_list[0]
        if first_broll.get("category") == "broll_image":
            bg_input = ["-loop", "1", "-framerate", "30", "-i", first_broll["local_path"]]
            video_base = (
                "[0:v]scale=1280:2276:force_original_aspect_ratio=increase,crop=1280:2276,"
                "zoompan=z='min(zoom+0.0008,1.14)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30,setsar=1,vignette=PI/5"
            )
        else:
            bg_input = ["-stream_loop", "-1", "-i", first_broll["local_path"]]
            video_base = "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,vignette=PI/5"
    else:
        bg_input = [
            "-f",
            "lavfi",
            "-i",
            f"gradients=s=1080x1920:r=30:d={total_dur:.2f}:c0=#0f172a:c1=#1d4ed8:c2=#0ea5e9:speed=0.06",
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
            f"color=c=#0f172a:s=1080x1920:r=30:d={total_dur:.2f}",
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
        "width": 1080,
        "height": 1920,
        "duration_seconds": total_dur,
        "asset_ids": asset_ids,
    }
