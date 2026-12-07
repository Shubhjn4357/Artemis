"""
Premade One-Call Instagram Reel Templates (Studio Slate & Signal Amber).
Directly applies pause-cutting (>0.1s), BlazeFace 2D tracking, Brand Sheet styling,
Whisper Hinglish/EN captions, lofi music + SFX, and dynamic cut-synced beats.
"""

from __future__ import annotations

import base64
import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List

import cv2
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from rembg import new_session, remove

from src.config import FFMPEG_BIN
from src.universal_studio.effects_engine import easing_value, plan_dynamic_effects_for_video
from src.universal_studio.pro_reel_editor import (
    PRO_FX_HTML,
    _draw_bg_text_reveal,
    _draw_brand_caption,
    _paste_rounded_card,
    _refine_subject_matte,
)
from src.universal_studio.reel_storyboard_builder import (
    aspect_crop_around_face,
    build_jumpcut_source,
    detect_speech_segments,
    load_brand_sheet,
    track_faces_2d,
    transcribe_jumpcut_captions,
)

ROOT = Path(__file__).resolve().parents[2]

REEL_TEMPLATES: List[Dict[str, Any]] = [
    {
        "id": "studio_slate_reel",
        "name": "Studio Slate & Signal Amber (Brand Sheet)",
        "description": "Cuts pauses >0.1s, tracks face, adds Text-Behind-Subject, 9:16 rounded shrink + Motion Graph, 2-frame Up/Down components, Whisper captions, and -14 LUFS lofi mix.",
        "min_pause_sec": 0.1,
        "hook_top": "FREE LOCAL",
        "hook_bot": "AI VIDEO",
        "cutin_top": "NO API",
        "cutin_bot": "FEES",
    },
    {
        "id": "tech_launch_reel",
        "name": "Tech Launch Dynamic Reel",
        "description": "Fast cut-synced launch template with dark keynote metrics, popup stroke cards, and Comment-to-DM outro.",
        "min_pause_sec": 0.1,
        "hook_top": "BUILD FAST",
        "hook_bot": "SHIP LOCAL",
        "cutin_top": "ZERO",
        "cutin_bot": "CLOUD COST",
    },
]


def list_reel_templates() -> List[Dict[str, Any]]:
    return REEL_TEMPLATES


def apply_reel_template(
    raw_mp4: Path,
    out_mp4: Path,
    template_id: str = "studio_slate_reel",
    context_summary: str = "FreeVideo Local 8GB AI Video Tool",
) -> Dict[str, Any]:
    """Direct one-call apply of a premade Instagram Reel template to any raw video."""
    tpl = next((t for t in REEL_TEMPLATES if t["id"] == template_id), REEL_TEMPLATES[0])
    brand = load_brand_sheet()
    out_mp4.parent.mkdir(parents=True, exist_ok=True)

    # 1. Cut pauses > 0.1s
    segs, orig_dur = detect_speech_segments(raw_mp4, min_pause_sec=tpl["min_pause_sec"], pad_sec=0.03)
    jc_mp4 = out_mp4.with_suffix(".jumpcut.mp4")
    build_jumpcut_source(raw_mp4, segs, jc_mp4)

    # 2. Detect camera cuts + track faces + transcribe captions
    cap = cv2.VideoCapture(str(jc_mp4))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    n_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    jc_dur = n_frames / fps
    cuts, prev, idx = [], None, 0
    while True:
        ok, f = cap.read()
        if not ok:
            break
        sm = cv2.resize(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), (64, 114))
        if prev is not None and float(np.mean(np.abs(sm.astype(np.float32) - prev.astype(np.float32)))) > 18.0:
            tc = round(idx / fps, 2)
            if not cuts or (tc - cuts[-1]) > 0.6:
                cuts.append(tc)
        prev = sm
        idx += 1
    cap.release()

    faces = track_faces_2d(jc_mp4, stride=2)
    captions = transcribe_jumpcut_captions(jc_mp4)
    plan = plan_dynamic_effects_for_video(jc_dur, cuts, context_summary)

    demo_cycle = ["rounded_frame_shrink", "popup_draw_cards", "swiss_grid_callout", "dark_keynote_metric", "terminal_lock_on", "data_comparison_bars"]
    d_i = 0
    for b in plan["beats"]:
        mid_f = min(len(faces) - 1, max(0, int(((b["start_sec"] + b["end_sec"]) / 2.0) * fps)))
        has_f = faces[mid_f]["has_face"] > 0.5 if faces else False
        if b["beat"] == plan["total_beats"]:
            b["effect_id"] = "outro_cta"
        elif has_f:
            b["effect_id"] = "text_behind_subject"
        else:
            b["effect_id"] = demo_cycle[d_i % len(demo_cycle)]
            d_i += 1

    # 3. Audio mix (-14 LUFS voice + lofi_beat.wav)
    wav_mix = out_mp4.with_suffix(".mix.wav")
    music = ROOT / "assets" / "music" / "lofi_beat.wav"
    subprocess.run(
        [
            str(FFMPEG_BIN), "-y", "-i", str(jc_mp4), "-stream_loop", "-1", "-i", str(music),
            "-filter_complex",
            "[0:a]highpass=f=80,equalizer=f=3200:t=q:w=1.5:g=3.0,acompressor=threshold=-18dB:ratio=3:attack=5:release=60,loudnorm=I=-14:TP=-1.5:LRA=11[vox];"
            "[1:a]volume=0.14[mus];[vox][mus]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[outa]",
            "-map", "[outa]", "-ar", "48000", "-ac", "2", str(wav_mix),
        ],
        capture_output=True, check=True,
    )

    # 4. Pre-render Playwright Canvas shots
    W, H, FPS = 1080, 1920, 30
    effect_to_canvas = {
        "rounded_frame_shrink": "motion_graph_bg",
        "popup_draw_cards": "popup_draw_top",
        "swiss_grid_callout": "swiss_callout_top",
        "dark_keynote_metric": "keynote_metric_top",
        "terminal_lock_on": "terminal_toggle_top",
        "data_comparison_bars": "data_bars_top",
        "outro_cta": "outro_cta_bottom",
    }
    beat_bgs: Dict[int, List[np.ndarray]] = {}
    with sync_playwright() as p:
        br = p.chromium.launch(headless=True)
        pg = br.new_page(viewport={"width": W, "height": H})
        pg.goto(PRO_FX_HTML.resolve().as_uri())
        pg.evaluate("async () => { await document.fonts.ready; }")
        for bt in plan["beats"]:
            cname = effect_to_canvas.get(bt["effect_id"])
            if not cname:
                continue
            dur = max(0.5, bt["end_sec"] - bt["start_sec"])
            nf = max(1, int(round(dur * FPS)))
            beat_bgs[bt["beat"]] = [
                cv2.cvtColor(
                    cv2.imdecode(
                        np.frombuffer(
                            base64.b64decode(pg.evaluate("([n, t, d]) => window.renderProMotionFrame(n, t, d)", [cname, k / float(FPS), dur]).split(",", 1)[1]),
                            np.uint8,
                        ),
                        cv2.IMREAD_COLOR,
                    ),
                    cv2.COLOR_BGR2RGB,
                )
                for k in range(nf)
            ]
        br.close()

    # 5. Composite & encode MP4
    seg_session = new_session("u2net_human_seg")
    cap = cv2.VideoCapture(str(jc_mp4))
    proc = subprocess.Popen(
        [
            str(FFMPEG_BIN), "-y", "-f", "rawvideo", "-vcodec", "rawvideo", "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-r", str(FPS), "-i", "-",
            "-i", str(wav_mix), "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS),
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", str(out_mp4),
        ],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    idx = 0
    try:
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            if bgr.shape[1] != W or bgr.shape[0] != H:
                bgr = cv2.resize(bgr, (W, H), interpolation=cv2.INTER_LANCZOS4)
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            t_cur = idx / float(FPS)
            tr = faces[min(idx, len(faces) - 1)] if faces else {"cx": 0.5, "cy": 0.38, "fh": 0.24}
            bt = next((x for x in plan["beats"] if x["start_sec"] <= t_cur < x["end_sec"]), plan["beats"][-1])
            local_t = max(0.0, t_cur - bt["start_sec"])
            si = int(round(local_t * FPS))
            eff = bt["effect_id"]

            if eff == "text_behind_subject":
                pil_rgb = Image.fromarray(rgb).convert("RGBA")
                fg = _refine_subject_matte(remove(pil_rgb, session=seg_session).convert("RGBA"))
                w1, w2 = (tpl["hook_top"], tpl["hook_bot"]) if bt["beat"] == 1 else (tpl["cutin_top"], tpl["cutin_bot"])
                behind = _draw_bg_text_reveal(W, H, w1, w2, local_t)
                # 1. Raw video -> 2. Text on top of raw video -> 3. Cutout on top of text
                comp = np.array(Image.alpha_composite(Image.alpha_composite(pil_rgb, behind), fg).convert("RGB"))
            elif eff == "rounded_frame_shrink":
                bg_arr = beat_bgs[bt["beat"]][min(si, len(beat_bgs[bt["beat"]]) - 1)]
                p = easing_value("spring", local_t / 0.7)
                cw, ch = int(1080 - (1080 - 518) * p), int(1920 - (1920 - 920) * p)
                comp = _paste_rounded_card(bg_arr, rgb, (1080 - cw) // 2, int(100 * p), cw, ch, radius=int(36 * p))
            elif eff == "outro_cta":
                bg_arr = beat_bgs[bt["beat"]][min(si, len(beat_bgs[bt["beat"]]) - 1)]
                comp = _paste_rounded_card(bg_arr, aspect_crop_around_face(rgb, 900, 1040, tr), 90, 90, 900, 1040, radius=34)
            else:
                bg_arr = beat_bgs[bt["beat"]][min(si, len(beat_bgs[bt["beat"]]) - 1)]
                comp = _paste_rounded_card(bg_arr, aspect_crop_around_face(rgb, 960, 880, tr), 60, 950, 960, 880, radius=34)

            cap_hit = next((c for c in captions if c["start"] <= t_cur <= c["end"]), None)
            if cap_hit:
                cap_y = 1040 if eff == "rounded_frame_shrink" else (1110 if eff == "outro_cta" else 1480)
                comp = _draw_brand_caption(comp, cap_hit["text"], cap_hit["highlight"], y_pos=cap_y)
            proc.stdin.write(comp.tobytes())
            idx += 1
    finally:
        cap.release()
        if proc.stdin:
            proc.stdin.close()
        proc.wait()
        wav_mix.unlink(missing_ok=True)
        jc_mp4.unlink(missing_ok=True)

    return {
        "status": "exported",
        "template_id": tpl["id"],
        "brand": brand.get("brand_name", "Studio Slate & Signal Amber"),
        "output_path": str(out_mp4),
        "duration_sec": round(jc_dur, 2),
        "beats": plan["total_beats"],
        "captions": len(captions),
    }
