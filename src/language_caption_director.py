"""
Language-Aware Animated Subtitle Director for YouTube Shorts.
Generates high-contrast ASS subtitles matching the viral reference videos:
- Hindi & Hinglish: Golden Yellow (&H0000FFFF) with heavy 4px black border
- English: Hormozi / MrBeast dynamic pop bursts with cyan & white highlights
- Lower-third placement (MarginV=380) avoiding YouTube Shorts UI zones
"""

from pathlib import Path
from typing import Any, Dict, List, Optional
from src.config import ASSETS_DIR, WORKSPACE_DIR


ASS_HEADER_TEMPLATE = """[Script Info]
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: ViralHinglish,{font_name},{font_size},{primary_color},&H000000FF,{outline_color},&H80000000,-1,0,0,0,100,100,1,0,1,{outline_width},2,2,40,40,{margin_v},1
Style: HormoziEnglish,{font_name},{font_size},&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,2,0,1,{outline_width},3,2,40,40,{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


def format_ass_time(seconds: float) -> str:
    """Formats float seconds into ASS timestamp format (H:MM:SS.cc)."""
    hrs = int(seconds // 3600)
    mins = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    centis = int(round((seconds - int(seconds)) * 100))
    if centis >= 100:
        centis = 99
    return f"{hrs}:{mins:02d}:{secs:02d}.{centis:02d}"


def select_best_font() -> str:
    """Selects high-impact bold font suitable for mobile Shorts."""
    candidates = [
        ASSETS_DIR / "fonts" / "Montserrat-Variable-wght.ttf",
        ASSETS_DIR / "fonts" / "THEBOLDFONT.ttf",
        ASSETS_DIR / "fonts" / "Inter.ttf",
    ]
    for c in candidates:
        if c.exists():
            return "Montserrat"
    return "Arial Black"


def generate_language_subtitles(
    transcription_data: Dict[str, Any],
    output_ass_path: Optional[Path] = None,
    language: str = "auto",
    width: int = 1080,
    height: int = 1920
) -> Optional[Path]:
    """
    Builds context and language-adaptive ASS subtitle file.

    Args:
        transcription_data: Output dictionary from transcribe_video().
        output_ass_path: Destination path for .ass file.
        language: Detected language ('hi', 'hinglish', 'en', 'auto').
        width: Video width (default 1080).
        height: Video height (default 1920).

    Returns:
        Path to generated .ass file or None if no speech segments exist.
    """
    segments = transcription_data.get("segments", [])
    if not segments:
        return None

    if output_ass_path is None:
        output_ass_path = WORKSPACE_DIR / "viral_captions.ass"

    detected_lang = transcription_data.get("detected_language", language).lower()
    is_hindi_hinglish = detected_lang in ["hi", "hinglish"]

    font_name = select_best_font()
    font_size = 58 if is_hindi_hinglish else 64
    margin_v = 360  # Safe lower-third zone above Shorts title & engagement buttons

    # Match reference color styling (GamerHarsh, PIKU GAMER, Nexvora):
    # Primary: &H0000FFFF (Bright Yellow in BGR/ABGR format)
    # Outline: &H00000000 (Thick Solid Black)
    primary_color = "&H0000FFFF" if is_hindi_hinglish else "&H0000FFFF"
    outline_color = "&H00000000"
    outline_width = 4

    header = ASS_HEADER_TEMPLATE.format(
        width=width,
        height=height,
        font_name=font_name,
        font_size=font_size,
        primary_color=primary_color,
        outline_color=outline_color,
        outline_width=outline_width,
        margin_v=margin_v,
    )

    events: List[str] = []
    style_name = "ViralHinglish" if is_hindi_hinglish else "HormoziEnglish"

    for seg in segments:
        words = seg.get("words", [])
        if not words:
            start_t = format_ass_time(seg.get("start", 0.0))
            end_t = format_ass_time(seg.get("end", 0.0))
            text = seg.get("text", "").strip().upper()
            if text:
                events.append(f"Dialogue: 0,{start_t},{end_t},{style_name},,0,0,0,,{text}")
            continue

        # Group words into high-energy 2 to 3-word bursts for viral retention
        chunk_size = 2 if is_hindi_hinglish else 3
        for i in range(0, len(words), chunk_size):
            chunk = words[i : i + chunk_size]
            c_start = format_ass_time(chunk[0].get("start", 0.0))
            c_end = format_ass_time(chunk[-1].get("end", 0.0))

            # Highlight active word with animated scale & bright cyan/white pop
            colored_words = []
            for idx, w in enumerate(chunk):
                w_text = w.get("word", "").strip().upper()
                if not w_text:
                    continue
                if idx == len(chunk) - 1:
                    # Pop punch word in bright cyan or white
                    pop_tag = r"{\c&H00FFF000\fscx115\fscy115}" if is_hindi_hinglish else r"{\c&H00FFFFFF\fscx115\fscy115}"
                    colored_words.append(f"{pop_tag}{w_text}{{\r}}")
                else:
                    colored_words.append(r"{\c&H0000FFFF}" + f"{w_text}" + r"{\r}")

            line_text = " ".join(colored_words)
            if line_text:
                events.append(f"Dialogue: 0,{c_start},{c_end},{style_name},,0,0,0,,{line_text}")

    full_ass = header + "\n".join(events) + "\n"
    output_ass_path.parent.mkdir(parents=True, exist_ok=True)
    output_ass_path.write_text(full_ass, encoding="utf-8")
    print(f"[LanguageCaption] Created viral {style_name} ASS subtitles at: {output_ass_path.name}")
    return output_ass_path
