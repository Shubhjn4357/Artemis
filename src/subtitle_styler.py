"""
Modular Subtitle Styler module using pysubs2 and SupoClip caption presets.
Generates Advanced SubStation Alpha (.ass) subtitles with:
- Word-level active highlighting & pill box backing (Hormozi style)
- Power-word emphasis coloring & contextual emoji injection
- Video width-scaled typography and anti-jitter entrance pops
- Opening Hook Title banner (0-3.5s burned headline in top third)
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import pysubs2
from pysubs2 import SSAEvent, SSAFile, SSAStyle

from src.caption_templates import (
    get_template,
    get_scaled_font_size,
    hex_to_ass_color,
)
from src.config import WORKSPACE_DIR
from src.emoji_captions import annotate_caption_words, normalize_token, POWER_WORDS


def parse_ass_color(ass_color_str: str) -> pysubs2.Color:
    """
    Parses ASS color string (&HAABBGGRR& or &HAABBGGRR) to pysubs2 Color.
    """
    clean = ass_color_str.replace("&H", "").replace("&", "").strip()
    if len(clean) == 8:
        a = int(clean[0:2], 16)
        b = int(clean[2:4], 16)
        g = int(clean[4:6], 16)
        r = int(clean[6:8], 16)
        return pysubs2.Color(r, g, b, a)
    elif len(clean) == 6:
        b = int(clean[0:2], 16)
        g = int(clean[2:4], 16)
        r = int(clean[4:6], 16)
        return pysubs2.Color(r, g, b, 0)
    return pysubs2.Color(255, 255, 255, 0)


def create_style_from_template(tmpl: Dict[str, Any], video_width: int, video_height: int) -> SSAStyle:
    """
    Builds SSAStyle configuration from a template dictionary.
    """
    style = SSAStyle()
    style.fontname = tmpl.get("font_family", "Arial").split(",")[0].strip()
    style.fontsize = get_scaled_font_size(tmpl.get("font_size", 30), video_width)
    
    primary_ass = hex_to_ass_color(tmpl.get("font_color"), "&H00FFFFFF&")
    outline_ass = hex_to_ass_color(tmpl.get("stroke_color"), "&H00000000&")
    back_ass = hex_to_ass_color(tmpl.get("background_color"), "&H80000000&")
    
    style.primarycolor = parse_ass_color(primary_ass)
    style.secondarycolor = parse_ass_color(primary_ass)
    style.outlinecolor = parse_ass_color(outline_ass)
    style.backcolor = parse_ass_color(back_ass)
    
    style.bold = 1
    style.italic = 0
    style.borderstyle = 1 if not tmpl.get("background") else 3
    style.outline = float(tmpl.get("stroke_width", 3))
    style.shadow = 1.5 if tmpl.get("shadow", True) else 0.0
    
    # Bottom-center alignment (2 in SSA Alignment)
    style.alignment = pysubs2.Alignment(2)
    pos_y = tmpl.get("position_y", 0.80)
    style.marginv = max(20, int(video_height * (1.0 - pos_y)))
    style.marginl = max(60, int(video_width * 0.08))
    style.marginr = max(60, int(video_width * 0.08))
    return style


def generate_hook_title_events(
    hook_title: str,
    tmpl: Dict[str, Any],
    video_width: int,
    video_height: int,
    duration: float = 3.5,
) -> Tuple[SSAStyle, List[SSAEvent]]:
    """
    Generates ASS style and dialog event for burned curiosity hook title (0-3.5s).
    """
    style = SSAStyle()
    style.fontname = tmpl.get("font_family", "Arial").split(",")[0].strip()
    caption_font = get_scaled_font_size(tmpl.get("font_size", 30), video_width)
    style.fontsize = min(88, max(36, int(round(caption_font * 1.35))))
    
    primary_ass = hex_to_ass_color(tmpl.get("font_color"), "&H00FFFFFF&")
    highlight_ass = hex_to_ass_color(tmpl.get("highlight_color"), "&H0000FFFF&")
    outline_ass = hex_to_ass_color(tmpl.get("stroke_color"), "&H00000000&")
    back_ass = hex_to_ass_color(tmpl.get("background_color"), "&H99000000&")
    
    style.primarycolor = parse_ass_color(primary_ass)
    style.outlinecolor = parse_ass_color(outline_ass)
    style.backcolor = parse_ass_color(back_ass)
    style.bold = 1
    style.borderstyle = 1
    style.outline = max(3.0, style.fontsize / 14.0)
    style.shadow = 2.0
    
    # Top-center alignment (8 in SSA Alignment)
    style.alignment = pysubs2.Alignment(8)
    style.marginv = max(40, int(video_height * 0.08))
    
    # Format headline words with power word highlight
    words = hook_title.strip().split()
    tokens = []
    for w in words:
        tok = normalize_token(w)
        disp = w.upper() if tmpl.get("uppercase", True) else w
        if tok in POWER_WORDS or any(c.isdigit() for c in tok):
            tokens.append(f"{{\\c{highlight_ass}}}{disp}{{\\rHook}}")
        else:
            tokens.append(f"{{\\c{primary_ass}}}{disp}")
            
    # Wrap to 2 lines if > 4 words
    if len(tokens) > 4:
        mid = len(tokens) // 2
        title_text = " ".join(tokens[:mid]) + "\\N" + " ".join(tokens[mid:])
    else:
        title_text = " ".join(tokens)
        
    start_ms = 120
    end_ms = int(duration * 1000)
    event_text = f"{{\\fad(150,250)\\fscx92\\fscy92\\t(0,180,0.5,\\fscx106\\fscy106)\\t(180,300,1.4,\\fscx100\\fscy100)}}{title_text}"
    event = SSAEvent(start=start_ms, end=end_ms, text=event_text, style="Hook")
    return style, [event]


def generate_karaoke_events(
    words: List[Dict[str, Any]],
    tmpl: Dict[str, Any],
    style_name: str,
) -> List[SSAEvent]:
    """
    Generates word-by-word karaoke events with pill-box and power-word emphasis.
    """
    events = []
    chunk_size = tmpl.get("max_words_per_line", 4)
    word_box = tmpl.get("word_box", False)
    glow = tmpl.get("glow", False)
    all_caps = tmpl.get("uppercase", False)

    highlight_ass = hex_to_ass_color(tmpl.get("highlight_color"), "&H0000FFFF&")
    primary_ass = hex_to_ass_color(tmpl.get("font_color"), "&H00FFFFFF&")
    emphasis_ass = hex_to_ass_color(tmpl.get("emphasis_color"), highlight_ass)
    box_color_ass = hex_to_ass_color(tmpl.get("word_box_color") or tmpl.get("highlight_color"), "&H0049BF00&")
    outline_ass = hex_to_ass_color(tmpl.get("stroke_color"), "&H00000000&")
    box_bord = int(tmpl.get("stroke_width", 3)) + 4

    emoji_map, emphasis_set = annotate_caption_words(
        words,
        enable_emoji=tmpl.get("emoji", True),
        enable_emphasis=bool(tmpl.get("emphasis_color")),
    )

    glow_tag = "\\blur3" if glow else ""
    # Two-phase spring overshoot pop: fast ease-out pop to 108% (80ms), smooth ease-in settle to 100% (70ms)
    entrance_tag = "{\\fscx88\\fscy88\\t(0,80,0.6,\\fscx108\\fscy108)\\t(80,150,1.4,\\fscx100\\fscy100)}" if tmpl.get("word_pop", True) else ""

    for i in range(0, len(words), chunk_size):
        chunk = words[i:i + chunk_size]
        if not chunk:
            continue

        for active_offset, target_word in enumerate(chunk):
            global_active_idx = i + active_offset
            w_start = int(target_word.get("start", 0) * 1000)
            if active_offset + 1 < len(chunk):
                w_end = int(chunk[active_offset + 1].get("start", 0) * 1000)
            else:
                w_end = int(target_word.get("end", 0) * 1000)
            if w_end <= w_start:
                w_end = w_start + 250

            tokens = []
            for offset, w in enumerate(chunk):
                idx = i + offset
                raw_word = str(w.get("word") or w.get("text") or "")
                disp_word = raw_word.upper() if all_caps else raw_word
                emoji = f" {emoji_map[idx]}" if idx in emoji_map else ""
                full_token = f"{disp_word}{emoji}"

                if idx == global_active_idx:
                    if word_box:
                        tags = f"\\c&H00FFFFFF&\\3c{box_color_ass}\\bord{box_bord}\\shad2.5{glow_tag}"
                    else:
                        tags = f"\\c{highlight_ass}\\3c{outline_ass}\\bord{box_bord}\\shad2.5{glow_tag}"
                    tokens.append(f"{{{tags}}}{full_token}{{\\r{style_name}}}")
                else:
                    color = emphasis_ass if idx in emphasis_set else primary_ass
                    tags = f"\\c{color}\\3c{outline_ass}\\bord{tmpl.get('stroke_width', 4)}\\shad2{glow_tag}"
                    tokens.append(f"{{{tags}}}{full_token}{{\\r{style_name}}}")

            if len(tokens) > 2 and sum(len(str(w.get("word") or w.get("text") or "")) for w in chunk) > 22:
                mid = len(tokens) // 2
                rendered_body = f"{' '.join(tokens[:mid])}\\N{' '.join(tokens[mid:])}"
            else:
                rendered_body = " ".join(tokens)
            line_text = f"{entrance_tag}{rendered_body}"
            events.append(SSAEvent(start=w_start, end=w_end, text=line_text, style=style_name))

    return events


def generate_fade_events(
    words: List[Dict[str, Any]],
    tmpl: Dict[str, Any],
    style_name: str,
) -> List[SSAEvent]:
    """
    Generates sentence-chunk events with subtle fade animation (Minimal style).
    """
    events = []
    chunk_size = tmpl.get("max_words_per_line", 6)
    all_caps = tmpl.get("uppercase", False)

    for i in range(0, len(words), chunk_size):
        chunk = words[i:i + chunk_size]
        if not chunk:
            continue

        start_ms = int(chunk[0].get("start", 0) * 1000)
        end_ms = int(chunk[-1].get("end", 0) * 1000)
        if end_ms <= start_ms:
            end_ms = start_ms + 400

        phrase = " ".join(str(w.get("word") or w.get("text") or "") for w in chunk)
        if all_caps:
            phrase = phrase.upper()

        text = f"{{\\fad(100,100)}}{phrase}"
        events.append(SSAEvent(start=start_ms, end=end_ms, text=text, style=style_name))

    return events


def build_ass_subtitles(
    transcription_data: Dict[str, Any],
    style_name: str = "hormozi",
    output_ass: Optional[Path] = None,
    video_width: int = 1080,
    video_height: int = 1920,
    hook_title: Optional[str] = None,
    hook_duration: float = 3.5,
    custom_font: Optional[str] = None,
    custom_font_size: Optional[int] = None,
    custom_font_color: Optional[str] = None,
) -> Path:
    """
    Builds styled ASS subtitle file using specified visual template and optional hook title.
    """
    if output_ass is None:
        output_ass = WORKSPACE_DIR / f"subtitles_{style_name}.ass"

    tmpl = dict(get_template(style_name))
    if custom_font:
        tmpl["font_family"] = custom_font
    if custom_font_size:
        tmpl["font_size"] = custom_font_size
    if custom_font_color:
        tmpl["font_color"] = custom_font_color
    words = transcription_data.get("words", [])

    ssa = SSAFile()
    ssa.info["Title"] = f"Viral Video Subtitles - {tmpl['name']}"
    ssa.info["PlayResX"] = video_width
    ssa.info["PlayResY"] = video_height
    ssa.info["WrapStyle"] = 0

    ssa_style = create_style_from_template(tmpl, video_width, video_height)
    ssa.styles[style_name] = ssa_style

    if tmpl.get("animation") == "fade":
        events = generate_fade_events(words, tmpl, style_name)
    else:
        events = generate_karaoke_events(words, tmpl, style_name)

    # If hook title is specified, inject top-third headline style and event
    if hook_title:
        hook_style, hook_events = generate_hook_title_events(
            hook_title=hook_title,
            tmpl=tmpl,
            video_width=video_width,
            video_height=video_height,
            duration=hook_duration,
        )
        ssa.styles["Hook"] = hook_style
        events = hook_events + events

    ssa.events = events
    output_ass.parent.mkdir(parents=True, exist_ok=True)
    ssa.save(str(output_ass), encoding="utf-8")
    return output_ass
