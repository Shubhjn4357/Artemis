"""Lemo-Opuscar DIRECTOR.md Pipeline & Multi-Agent Execution Packs (Antigravity, Qwen, Magi-2, RAEA)."""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

from src.opuscar_engine.registry import resolve_mode, resolve_style


def compute_readcheck_hold_sec(text: str, lang: str = "en") -> float:
    """Implements Lemo-Opuscar readcheck.mjs formula: CJK/4.5 or Latin/15 + 1.5s (min 1.8s)."""
    clean = (text or "").strip()
    if not clean:
        return 1.8
    cjk_count = sum(1 for ch in clean if "\u4e00" <= ch <= "\u9fff")
    other_count = sum(1 for ch in clean if not ch.isspace() and not ("\u4e00" <= ch <= "\u9fff"))
    hold = (cjk_count / 4.5) + (other_count / 15.0) + 1.5
    return round(max(1.8, hold), 2)


def compile_treatment(
    topic: str,
    *,
    style_query: str = "swiss-motion",
    mode: str = "auto",
    customizations: Optional[Dict[str, Any]] = None,
    duration_sec: float = 45.0,
    aspect_ratio: str = "9:16",
    language: str = "en",
) -> Dict[str, Any]:
    """Compiles a DIRECTOR.md-compliant film treatment, shot list, cue map, and sound design table."""
    style = resolve_style(style_query)
    mode_cfg = resolve_mode(mode)
    custom = dict(customizations or {})
    palette = custom.get("palette") or style.get("palette") or ["#0F172A", "#F8FAFC", "#38BDF8"]
    fps = int(custom.get("fps") or mode_cfg.get("fps") or 24)
    cam_moves = custom.get("camera_grammar") or mode_cfg.get("camera_grammar") or ["push", "pan", "orbit", "zoom"]
    bpm = int(custom.get("bpm") or 120)
    beat_sec = round(60.0 / bpm, 3)

    structures = [
        {"id": "before_after", "summary": f"Contrast the common misconception about {topic} against the real mechanism."},
        {"id": "countdown_reveal", "summary": f"Escalating 4-beat countdown leading to the core insight behind {topic}."},
        {"id": "single_journey", "summary": f"Follow one focal object or diagram in {topic} from setup through turn to echo ending."},
    ]
    chosen_structure = custom.get("structure") or "single_journey"

    shot_cycle = [
        ("hook", "close", "eye_level", "zoom_in", "spring_pop", "Establish visual hook in first 2-3s with signature style motif"),
        ("premise", "wide", "elevated_3quarter", "orbit", "orbit_ring_spin", "Stage full 2D/3D spatial rules with orbital camera sweep"),
        ("escalation", "medium", "tracking", "pan_right", "line_draw_on", "Track laterally across causal sequence and escalate pace"),
        ("detail_focus", "close", "low_angle", "dolly_in", "kinetic_callout", "Push in on critical detail with animated callout"),
        ("native_turn", "medium", "dutch_tilt", "orbit", "parallax_slide", "Execute medium-native transition at emotional peak"),
        ("payoff_echo", "full", "eye_level", "zoom_out", "scale_reveal", "Pull back to bookend opening image with final verdict"),
    ]
    total_dur = max(6.0, float(duration_sec))
    num_beats = max(4, int(round(total_dur / 2.5)))
    per_shot = round(total_dur / num_beats, 2)

    shot_list: List[Dict[str, Any]] = []
    sound_table: List[Dict[str, Any]] = []
    cue_map: List[Dict[str, Any]] = []
    cursor = 0.0
    for idx in range(num_beats):
        purpose, framing, angle, cam_move, inline_anim, why = shot_cycle[idx % len(shot_cycle)]
        if idx < len(cam_moves) and cam_moves[idx] in ("orbit", "zoom_in", "zoom_out", "pan_left", "pan_right", "dolly_in", "push", "pull", "pan"):
            cam_move = cam_moves[idx] if idx % 2 == 1 else cam_move
        dur = per_shot if idx < num_beats - 1 else round(max(2.0, total_dur - cursor), 2)
        subtitle = f"{topic}: {purpose.replace('_', ' ').title()} — beat {idx + 1}"
        hold_sec = compute_readcheck_hold_sec(subtitle, lang=language)
        shot_list.append({
            "shot_index": idx + 1,
            "start_sec": round(cursor, 2),
            "duration_sec": dur,
            "purpose": purpose,
            "framing": framing,
            "angle": angle,
            "camera_move": cam_move,
            "inline_animation": inline_anim,
            "why": why,
            "subtitle": subtitle,
            "readcheck_min_sec": hold_sec,
            "render_route": mode_cfg["code_engine"] if purpose in ("premise", "escalation", "detail_focus") and mode != "hyper_render_magi2" else mode_cfg["primary_engine"],
        })
        sound_table.append({
            "shot_index": idx + 1,
            "t": round(cursor, 2),
            "ambience": "textured_room_and_medium_bed",
            "foley": "silence_beat_before_hit" if purpose == "native_turn" else ("paper_pen_click" if "2d" in mode_cfg["dimension"] else "tactile_whoosh_thump"),
            "music_state": "riser_build" if purpose == "escalation" else ("full_cadence" if purpose == "payoff_echo" else "groove_ducked_-14lufs"),
            "transition": "J-cut" if idx == 1 else ("L-cut" if idx == 3 else "downbeat_cut"),
        })
        cue_map.append({
            "bar": idx * 2 + 1,
            "beat_sec": round(cursor, 2),
            "event": purpose,
            "cue": f"beat_{int(round(cursor / beat_sec))}",
        })
        cursor += dur

    return {
        "topic": topic,
        "style": {
            "slug": style.get("slug"),
            "en": style.get("en"),
            "cn": style.get("cn"),
            "category": style.get("category_en"),
            "palette": palette,
            "essence": style.get("essence", ""),
            "native_moves": style.get("native_moves", ""),
            "sound_palette": style.get("sound_palette", ""),
        },
        "mode": mode_cfg,
        "customizations": custom,
        "specs": {
            "duration_sec": round(cursor, 2),
            "aspect_ratio": aspect_ratio,
            "fps": fps,
            "bpm": bpm,
            "language": language,
            "loudness_lufs": -14.0,
        },
        "candidate_structures": structures,
        "chosen_structure": chosen_structure,
        "logline": f"In {style.get('en', style.get('slug'))} style ({mode_cfg['id']} mode), {topic} unfolds from an immediate hook through a medium-native turn to an echoing payoff.",
        "shot_list": shot_list,
        "cue_map": cue_map,
        "sound_design_table": sound_table,
    }


def build_agent_execution_packs(
    treatment: Dict[str, Any],
    target_agents: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Generates tailored execution packs for Antigravity, Qwen, Magi-2, RAEA, and Lemo-Opuscar Canvas."""
    agents = set(target_agents or ["antigravity", "qwen", "magi_2", "raea", "opuscar_canvas"])
    style = treatment["style"]
    specs = treatment["specs"]
    shots = treatment["shot_list"]
    packs: Dict[str, Any] = {}

    if "antigravity" in agents:
        packs["antigravity"] = {
            "agent": "antigravity",
            "workflow": ["TREATMENT", "STYLE_FRAME_CHECK", "PRODUCE_AUDIO_FIRST", "RENDER_SHOTS", "READCHECK_MUX"],
            "style_slug": style["slug"],
            "mode_id": treatment["mode"]["id"],
            "skills": ["universal-video-studio", "rea-video", "motion-graphics-master"],
            "directives": [
                f"Enforce palette {style['palette']} and camera grammar {treatment['mode']['camera_grammar']}.",
                "Maintain at least 2 silence beats and -14 LUFS loudness normalization.",
                "Route deterministic 2D/3D shots to RAEA/Canvas and hyper-render shots to Magi-2.",
            ],
        }

    if "qwen" in agents:
        packs["qwen"] = {
            "agent": "qwen",
            "script_model": "Qwen/Qwen2.5-1.5B-Instruct",
            "vision_model": "Qwen/Qwen2.5-VL-3B-Instruct",
            "system_prompt": (
                f"You are a film director writing in Lemo-Opuscar '{style['en']}' ({style['slug']}) "
                f"style under mode '{treatment['mode']['id']}'. Output concise JSON beats matching "
                f"{specs['duration_sec']}s @ {specs['fps']}fps ({specs['aspect_ratio']})."
            ),
            "vl_check_rubric": [
                "Verify zero clipped/overlapping subtitles against readcheck_min_sec.",
                f"Verify visual palette matches {style['palette']}.",
                "Verify camera movement changes across consecutive shots.",
            ],
        }

    if "magi_2" in agents:
        packs["magi_2"] = {
            "agent": "magi_2",
            "model_id": "sand-ai/MAGI-2-preview",
            "capabilities": ["text_to_video", "image_to_video", "native_audio_generation"],
            "shots": [
                {
                    "shot_index": s["shot_index"],
                    "mode": "i2v" if s["shot_index"] > 1 else "t2v",
                    "duration_sec": min(10.0, s["duration_sec"]),
                    "prompt": f"{style['en']} aesthetic, {s['framing']} {s['angle']} {s['camera_move']}, {s['why']}, palette {style['palette']}",
                    "audio_cue": treatment["sound_design_table"][i]["foley"],
                }
                for i, s in enumerate(shots)
            ],
        }

    if "raea" in agents:
        packs["raea"] = {
            "agent": "raea",
            "repo": "https://github.com/shinyobjectz/raea.git",
            "engine": "rust_bevy_react_ts",
            "fps": specs["fps"],
            "aspect_ratio": specs["aspect_ratio"],
            "dimension": treatment["mode"]["dimension"],
            "scenes": [
                {
                    "shot_index": s["shot_index"],
                    "duration_sec": s["duration_sec"],
                    "camera_move": s["camera_move"],
                    "subtitle": s["subtitle"],
                    "audio_foley": treatment["sound_design_table"][i]["foley"],
                }
                for i, s in enumerate(shots)
            ],
        }

    if "opuscar_canvas" in agents:
        packs["opuscar_canvas"] = {
            "agent": "opuscar_canvas",
            "contract": ["window.READY", "window.render(t)", "window.DUR", "window.EV", "window.TEXTS(t)"],
            "total_duration_sec": specs["duration_sec"],
            "fps": specs["fps"],
            "palette": style["palette"],
            "events": [
                {"t": c["beat_sec"], "type": "cue", "label": c["event"]}
                for c in treatment["cue_map"]
            ],
        }

    return packs
