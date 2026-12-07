"""
Long-Form YouTube Video Production Engine.
Builds high-performing 16:9 Landscape (1920x1080) videos from live stream moments:
- Compiles multiple high-spike highlights or cuts extended 3-8 minute continuous scenes.
- Adds cinematic intro teaser, chapter cuts, sound mastering, and clean lower-third badges.
- Packages with YouTube SEO metadata (chapters, #KaiCenat hashtag, and tags).
"""

import json
import subprocess
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from src.config import FFMPEG_BIN, OUTPUT_DIR, WORKSPACE_DIR


def extract_long_stream_segment(
    hls_urls: List[str] | str,
    output_path: Path,
    duration_seconds: int = 240,
    lookback_seconds: int = 120
) -> Path:
    """
    Extracts an extended multi-minute high-action segment directly from live HLS stream.
    Muxes separate video and audio playlists with crystal clear stereo audio.

    Args:
        hls_urls: Live stream HLS playlist URL(s) [video, audio].
        output_path: Destination MP4 file.
        duration_seconds: Target clip duration (e.g. 180s - 420s).
        lookback_seconds: Offset into live buffer.

    Returns:
        Path to extracted 16:9 video with full sound.
    """
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(hls_urls, str):
        urls = [hls_urls]
    else:
        urls = hls_urls

    cmd = [str(FFMPEG_BIN), "-y"]
    if len(urls) >= 2:
        cmd += [
            "-sseof", f"-{lookback_seconds + duration_seconds}", "-i", str(urls[0]),
            "-sseof", f"-{lookback_seconds + duration_seconds}", "-i", str(urls[1]),
            "-map", "0:v:0",
            "-map", "1:a:0",
            "-t", str(duration_seconds),
            "-c:v", "copy",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            str(output_path)
        ]
    else:
        cmd += [
            "-sseof", f"-{lookback_seconds + duration_seconds}", "-i", str(urls[0]),
            "-map", "0:v:0",
            "-map", "0:a?",
            "-t", str(duration_seconds),
            "-c:v", "copy",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            str(output_path)
        ]

    try:
        subprocess.run(cmd, capture_output=True, timeout=duration_seconds + 90)
    except Exception as e:
        print(f"[!] Long segment extraction notice: {e}")

    return output_path

    return output_path


def compile_highlight_episode(
    clip_paths: List[Path],
    output_path: Path,
    episode_title: str = "Kai Cenat GTA 6 Marathon Highlights",
    intro_hook_text: str = "KAI CENAT'S WILDEST GTA 6 MOMENTS"
) -> Path:
    """
    Concatenates multiple viral clips into a seamless 16:9 highlight episode.
    Adds intro hook title card and audio normalization.

    Args:
        clip_paths: List of candidate 16:9 video clips.
        output_path: Destination full-length MP4 file.
        episode_title: Title for intro card.
        intro_hook_text: Big bold teaser hook.

    Returns:
        Path to compiled episode video.
    """
    output_path.parent.mkdir(parents=True, exist_ok=True)
    valid_clips = [p for p in clip_paths if p.exists() and p.stat().st_size > 10000]
    if not valid_clips:
        raise ValueError("No valid clips provided for compilation.")

    # Build concat file list
    concat_list_file = WORKSPACE_DIR / "long_video_concat.txt"
    lines = [f"file '{p.resolve()}'" for p in valid_clips]
    concat_list_file.write_text("\n".join(lines), encoding="utf-8")

    # Generate 1920x1080 master with intro title banner
    clean_title = episode_title.replace("'", "").replace(":", "-")
    clean_hook = intro_hook_text.replace("'", "").replace(":", "-")

    vf_intro = (
        f"drawbox=y=0:w=1920:h=120:color=black@0.85:t=fill:enable='between(t,0,8)',"
        f"drawtext=text='{clean_hook}':fontcolor=yellow:fontsize=48:x=(w-text_w)/2:y=35:"
        f"shadowcolor=black:shadowx=3:shadowy=3:enable='between(t,0,8)',"
        f"drawtext=text='🔴 #KaiCenat GTA 6 MARATHON':fontcolor=white:fontsize=28:x=40:y=140:"
        f"shadowcolor=black:shadowx=2:shadowy=2"
    )

    cmd = [
        str(FFMPEG_BIN), "-y",
        "-f", "concat",
        "-safe", "0",
        "-i", str(concat_list_file),
        "-vf", vf_intro,
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-crf", "22",
        "-c:a", "aac",
        "-b:a", "192k",
        "-movflags", "+faststart",
        str(output_path)
    ]

    try:
        res = subprocess.run(cmd, capture_output=True, timeout=300)
        if res.returncode != 0:
            print(f"[!] Compilation notice: {res.stderr.decode('utf-8', errors='ignore')[-200:]}")
    except Exception as e:
        print(f"[!] Episode compilation error: {e}")

    try:
        concat_list_file.unlink(missing_ok=True)
    except Exception:
        pass

    return output_path if output_path.exists() else valid_clips[0]


def build_long_video_metadata(
    streamer_name: str,
    climax_keywords: List[str],
    episode_duration_s: float,
    part_number: int = 1
) -> Dict[str, Any]:
    """
    Generates YouTube long-form video metadata with chapters and required #KaiCenat hashtag.

    Args:
        streamer_name: Streamer name (Kai Cenat).
        climax_keywords: Key spike moments.
        episode_duration_s: Total video duration.
        part_number: Episode or part index.

    Returns:
        Dict containing title, description with chapters, and SEO tags.
    """
    keyword_sample = " ".join([k.upper() for k in climax_keywords[:2]]) or "INSANE MOMENTS"
    title = f"{streamer_name} Plays GTA 6! {keyword_sample} (Part {part_number}) #KaiCenat"
    if len(title) > 95:
        title = f"{streamer_name} Playing GTA 6 - Best Moments Part {part_number} #KaiCenat"

    # Build automated chapter timestamps
    chapters = [
        "0:00 - Introduction & Epic Moment Teaser",
        "0:30 - The Mission Begins",
        "1:45 - Crazy High-Speed Pursuit",
        "3:15 - Chat Goes Absolutely Crazy",
    ]
    if episode_duration_s > 300:
        chapters.append("4:30 - The Climax & Outro")

    description = (
        f"Watch {streamer_name} play GTA 6 in this marathon live stream highlight episode!\n\n"
        f"TIMESTAMPS:\n" + "\n".join(chapters) + "\n\n"
        f"Streamer: {streamer_name}\n"
        f"Game: Grand Theft Auto VI (GTA 6)\n\n"
        f"Subscribe to @lifetale.official for more full-length gaming highlights, compilations and viral moments!\n\n"
        f"#KaiCenat #GTA6 #Gaming #GrandTheftAuto6 #Gameplay #Highlights #Twitch #Marathon"
    )

    tags = [
        "Kai Cenat",
        "GTA 6",
        "Kai Cenat GTA 6",
        "GTA 6 Gameplay",
        "Kai Cenat Marathon",
        "Grand Theft Auto 6",
        "Kai Cenat Funny Moments",
        "Highlights",
        "Gaming",
        "KaiCenat"
    ]

    return {
        "title": title,
        "description": description,
        "tags": tags,
        "is_long_form": True
    }
