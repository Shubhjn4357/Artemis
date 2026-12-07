"""
Locked Animatic & Parallel 3D/2D Hybrid Film Assembler.
Builds scene audio + lip-sync manifests, renders locked animatic reels, and
runs parallel Chromium WebGL -> Intel Quick Sync (h264_qsv) Full HD scene renders.
"""

from __future__ import annotations

import base64
import json
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path
from typing import Any, Dict, List, Optional

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from src.animation_studio import (
    ANIMATIC_OUTPUT_PATH,
    ANIMATION_OUTPUT_PATH,
    ANIMATION_WORKSPACE_DIR,
)
from src.animation_studio.audio_engine import build_scene_audio_and_lipsync
from src.animation_studio.character_bible import load_locked_bible, lock_character_bible
from src.animation_studio.screenplay_data import build_locked_screenplay, load_locked_screenplay
from src.config import FFMPEG_BIN
from utils.hw_accel import CPU_ENCODER_ARGS, QSV_ENCODER_ARGS, detect_hw_accel

SCENES_FINAL_DIR = ANIMATION_WORKSPACE_DIR / "scenes_final"
SCENES_ANIMATIC_DIR = ANIMATION_WORKSPACE_DIR / "scenes_animatic"
LIPSYNC_FILE = ANIMATION_WORKSPACE_DIR / "lipsync_manifest.json"
RENDER_STATUS_FILE = ANIMATION_WORKSPACE_DIR / "render_status.json"
VIEWER_HTML = Path(__file__).resolve().parent / "hybrid_renderer" / "viewer.html"


def prepare_all_audio(force: bool = False) -> Dict[str, Any]:
    """Synthesizes neural dialogue voices, piano score, and foley for all 12 sequences."""
    if LIPSYNC_FILE.exists() and not force:
        return json.loads(LIPSYNC_FILE.read_text(encoding="utf-8"))

    bible = lock_character_bible()
    screenplay = build_locked_screenplay()
    manifest: Dict[str, Any] = {}
    for sc in screenplay["scenes"]:
        info = build_scene_audio_and_lipsync(sc, bible, fps=screenplay.get("fps", 24))
        manifest[sc["scene_id"]] = info
        print(f"[Audio] {sc['scene_id']} ready ({info['duration_sec']}s, {len(info['dialogue_timeline'])} cues)")

    LIPSYNC_FILE.write_text(json.dumps(manifest), encoding="utf-8")
    return manifest


def _open_ffmpeg_pipe(wav_path: Path, out_mp4: Path, fps: int, log_path: Path):
    hw = detect_hw_accel()
    enc = list(QSV_ENCODER_ARGS) if hw.get("qsv_available") else list(CPU_ENCODER_ARGS)
    pix_fmt = "nv12" if hw.get("qsv_available") else "yuv420p"
    cmd = [
        str(FFMPEG_BIN), "-y",
        "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
        "-i", str(wav_path),
        "-map", "0:v:0", "-map", "1:a:0",
        *enc, "-pix_fmt", pix_fmt,
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-shortest", "-movflags", "+faststart",
        str(out_mp4),
    ]
    log_fh = open(log_path, "w", encoding="utf-8")
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log_fh)
    return proc, log_fh


def render_single_scene(args: Dict[str, Any]) -> Dict[str, Any]:
    """Renders one complete scene into MP4 using headless WebGL Chromium + FFmpeg pipe."""
    from playwright.sync_api import sync_playwright

    scene = args["scene"]
    bible = args["bible"]
    lipsync = args["lipsync"]
    width = args["width"]
    height = args["height"]
    fps = args["fps"]
    animatic = args["animatic"]
    out_mp4 = Path(args["out_mp4"])
    out_mp4.parent.mkdir(parents=True, exist_ok=True)

    if out_mp4.exists() and out_mp4.stat().st_size > 25000 and not args.get("force"):
        return {"scene_id": scene["scene_id"], "path": str(out_mp4), "skipped": True, "elapsed": 0.0}

    t0 = time.time()
    tmp_mp4 = out_mp4.with_suffix(".tmp.mp4")
    log_path = out_mp4.with_suffix(".ffmpeg.log")
    tmp_mp4.unlink(missing_ok=True)
    wav_path = Path(lipsync["wav_path"])
    envelope = lipsync.get("speech_envelope", [])
    cues_by_shot: Dict[str, List[Dict[str, Any]]] = {}
    for cue in lipsync.get("dialogue_timeline", []):
        cues_by_shot.setdefault(cue["shot_id"], []).append(cue)

    p = sync_playwright().start()
    browser = p.chromium.launch(
        headless=True,
        args=["--use-gl=angle", "--use-angle=d3d11", "--enable-webgl", "--ignore-gpu-blocklist"],
    )
    page = browser.new_page(viewport={"width": width, "height": height})
    page.goto(VIEWER_HTML.resolve().as_uri())
    page.evaluate("([b, w, h, a]) => window.bootstrapRenderer(b, w, h, a)", [bible, width, height, animatic])

    proc, log_fh = _open_ffmpeg_pipe(wav_path, tmp_mp4, fps, log_path)
    global_frame = 0
    scene_start = float(scene.get("start_sec", 0.0))
    total_frames = sum(max(1, int(round(float(s["dur"]) * fps))) for s in scene["shots"])
    print(f"[Start] {scene['scene_id']}: {total_frames} frames @ {width}x{height} {fps}fps", flush=True)
    try:
        for shot in scene["shots"]:
            shot_frames = max(1, int(round(float(shot["dur"]) * fps)))
            shot_offset = float(shot.get("start_sec", scene_start)) - scene_start
            shot_cues = cues_by_shot.get(shot["id"], [])
            for f_idx in range(shot_frames):
                local_t = f_idx / float(fps)
                active_cue = None
                for c in shot_cues:
                    if c["start_in_shot"] <= local_t <= c["end_in_shot"]:
                        active_cue = c
                        break
                sp_idx = int((shot_offset + local_t) * 24.0)
                sp = envelope[sp_idx] if sp_idx < len(envelope) else 0.0
                durl = page.evaluate(
                    "([s, t, d, e]) => window.stepShotFrame(s, t, d, e)",
                    [shot, local_t, active_cue, float(sp)],
                )
                jpg_bytes = base64.b64decode(durl.split(",", 1)[1])
                proc.stdin.write(jpg_bytes)
                global_frame += 1
                if global_frame % 240 == 0:
                    print(f"  [{scene['scene_id']}] {global_frame}/{total_frames} frames ({time.time()-t0:.1f}s)", flush=True)
        proc.stdin.close()
        rc = proc.wait(timeout=180)
        log_fh.close()
        if rc != 0:
            err = log_path.read_text(encoding="utf-8", errors="ignore")[-400:] if log_path.exists() else ""
            raise RuntimeError(f"FFmpeg scene encode failed ({scene['scene_id']}): {err}")
        if tmp_mp4.exists():
            tmp_mp4.replace(out_mp4)
    finally:
        try:
            log_fh.close()
        except Exception:
            pass
        try:
            browser.close()
        except Exception:
            pass
        try:
            p.stop()
        except Exception:
            pass

    elapsed = round(time.time() - t0, 2)
    return {"scene_id": scene["scene_id"], "path": str(out_mp4), "skipped": False, "elapsed": elapsed}


def concat_scenes_to_master(scene_paths: List[Path], output_path: Path) -> Path:
    """Losslessly concatenates all rendered scenes into the full 20m+ master film."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    concat_txt = ANIMATION_WORKSPACE_DIR / f"concat_{output_path.stem}.txt"
    lines = [f"file '{p.resolve().as_posix()}'" for p in scene_paths if p.exists()]
    concat_txt.write_text("\n".join(lines), encoding="utf-8")

    cmd = [
        str(FFMPEG_BIN), "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-c", "copy", "-movflags", "+faststart", str(output_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    if res.returncode != 0:
        raise RuntimeError(f"Master concat error: {res.stderr[-300:]}")
    return output_path


def run_production_pipeline(
    animatic: bool = False,
    workers: int = 4,
    width: int = 1920,
    height: int = 1080,
    fps: int = 24,
    force: bool = False,
    scene_filter: Optional[List[str]] = None,
) -> Path:
    """Executes audio prep + parallel WebGL scene rendering + master film assembly."""
    bible = lock_character_bible()
    screenplay = build_locked_screenplay()
    lipsync_all = prepare_all_audio(force=False)

    out_dir = SCENES_ANIMATIC_DIR if animatic else SCENES_FINAL_DIR
    out_dir.mkdir(parents=True, exist_ok=True)

    tasks = []
    ordered_paths: List[Path] = []
    for sc in screenplay["scenes"]:
        sid = sc["scene_id"]
        if scene_filter and sid not in scene_filter:
            continue
        mp4_path = out_dir / f"{sid}.mp4"
        ordered_paths.append(mp4_path)
        tasks.append({
            "scene": sc,
            "bible": bible,
            "lipsync": lipsync_all[sid],
            "width": width,
            "height": height,
            "fps": fps,
            "animatic": animatic,
            "out_mp4": str(mp4_path),
            "force": force,
        })

    RENDER_STATUS_FILE.write_text(json.dumps({
        "mode": "animatic" if animatic else "final",
        "total_scenes": len(tasks),
        "completed": 0,
        "status": "rendering",
    }, indent=2), encoding="utf-8")

    completed = 0
    with ProcessPoolExecutor(max_workers=max(1, workers)) as pool:
        futs = {pool.submit(render_single_scene, t): t["scene"]["scene_id"] for t in tasks}
        for fut in as_completed(futs):
            res = fut.result()
            completed += 1
            print(f"[Render {completed}/{len(tasks)}] {res['scene_id']} -> {'CACHED' if res['skipped'] else str(res['elapsed']) + 's'}", flush=True)
            RENDER_STATUS_FILE.write_text(json.dumps({
                "mode": "animatic" if animatic else "final",
                "total_scenes": len(tasks),
                "completed": completed,
                "last_scene": res["scene_id"],
                "status": "rendering" if completed < len(tasks) else "assembling",
            }, indent=2), encoding="utf-8")

    target_master = ANIMATIC_OUTPUT_PATH if animatic else ANIMATION_OUTPUT_PATH
    concat_scenes_to_master(ordered_paths, target_master)
    RENDER_STATUS_FILE.write_text(json.dumps({
        "mode": "animatic" if animatic else "final",
        "total_scenes": len(tasks),
        "completed": completed,
        "output_path": str(target_master),
        "status": "completed",
    }, indent=2), encoding="utf-8")
    return target_master


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "final"
    w = int(sys.argv[2]) if len(sys.argv) > 2 else 3
    if mode == "audio":
        prepare_all_audio(force=True)
    elif mode == "animatic":
        out = run_production_pipeline(animatic=True, workers=w, width=1280, height=720, fps=6, force=True)
        print("ANIMATIC READY:", out)
    else:
        out = run_production_pipeline(animatic=False, workers=w, width=1920, height=1080, fps=24)
        print("FINAL FILM READY:", out)
