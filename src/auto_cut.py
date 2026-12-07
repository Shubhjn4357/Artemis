"""
Auto-Cut & Pacing Engine module.
Detects pauses >0.65s using RMS energy analysis, applies 0.08s audio padding,
generates 1.0x -> 1.06x punch-in zoom cuts on alternating emphasis segments,
and renders the clean edited timeline to workspace/temp_cut.mp4.
"""

import os
import subprocess
from pathlib import Path
import numpy as np
import soundfile as sf
import librosa

from src.config import WORKSPACE_DIR, get_ffmpeg_paths


def detect_speech_intervals(
    wav_path: Path,
    min_silence_duration: float = 0.65,
    pad_duration: float = 0.08,
    top_db: int = 30
) -> list[tuple[float, float]]:
    """
    Analyzes RMS audio energy to locate speech segments and remove dead air.
    
    Args:
        wav_path: Input WAV audio.
        min_silence_duration: Silence threshold in seconds (>0.65s gets cut).
        pad_duration: Audio crossfade/padding buffer in seconds (0.08s).
        top_db: Decibels below peak to consider silence.
        
    Returns:
        list[tuple[float, float]]: List of (start_seconds, end_seconds) speech intervals.
    """
    y, sr = sf.read(str(wav_path))
    if y.ndim > 1:
        y = np.mean(y, axis=1)

    total_duration = len(y) / sr
    if total_duration <= min_silence_duration:
        return [(0.0, total_duration)]

    # Non-silent intervals using librosa
    intervals = librosa.effects.split(y, top_db=top_db, frame_length=2048, hop_length=512)
    if len(intervals) == 0:
        return [(0.0, total_duration)]

    # Convert sample indices to seconds with padding
    time_intervals = []
    for start_samp, end_samp in intervals:
        start_t = max(0.0, (start_samp / sr) - pad_duration)
        end_t = min(total_duration, (end_samp / sr) + pad_duration)
        time_intervals.append((start_t, end_t))

    # Merge overlapping or close intervals
    merged = []
    curr_start, curr_end = time_intervals[0]
    for nxt_start, nxt_end in time_intervals[1:]:
        # If pause between segments is less than min_silence_duration, keep together
        if nxt_start - curr_end < min_silence_duration:
            curr_end = max(curr_end, nxt_end)
        else:
            merged.append((curr_start, curr_end))
            curr_start, curr_end = nxt_start, nxt_end
    merged.append((curr_start, curr_end))

    return merged


def get_video_dimensions(video_path: Path) -> tuple[int, int]:
    """
    Fetches width and height of video via ffprobe with OpenCV fallback.
    
    Args:
        video_path: Path to video.
        
    Returns:
        tuple[int, int]: (width, height)
    """
    _, ffprobe_bin = get_ffmpeg_paths()
    cmd = [
        ffprobe_bin,
        "-v", "error",
        "-select_streams", "v:0",
        "-show_entries", "stream=width,height",
        "-of", "csv=s=x:p=0",
        str(video_path)
    ]
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=10)
        # Handle trailing characters, newlines, or multiple streams
        tokens = [t.strip() for t in res.stdout.replace("\n", "x").replace(",", "x").split("x") if t.strip().isdigit()]
        if len(tokens) >= 2:
            w, h = int(tokens[0]), int(tokens[1])
            if w > 0 and h > 0:
                return w, h
    except Exception:
        pass

    try:
        import cv2
        cap = cv2.VideoCapture(str(video_path))
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        cap.release()
        if w > 0 and h > 0:
            return w, h
    except Exception:
        pass

    return 1920, 1080


def build_punch_in_filter(
    intervals: list[tuple[float, float]],
    width: int,
    height: int
) -> str:
    """
    Constructs FFmpeg filter_complex for cutting and punch-in 1.0x -> 1.06x zooms.
    
    Args:
        intervals: Speech time intervals.
        width: Video width.
        height: Video height.
        
    Returns:
        str: FFmpeg filter_complex string.
    """
    filter_parts = []
    concat_inputs = []

    # 1.06x zoom crop dimensions (center crop)
    zoom_w = int(width / 1.06)
    zoom_h = int(height / 1.06)
    crop_x = (width - zoom_w) // 2
    crop_y = (height - zoom_h) // 2

    for i, (start, end) in enumerate(intervals):
        v_tag = f"v{i}"
        a_tag = f"a{i}"
        dur = end - start

        # Alternate punch-in zoom every other segment if duration >= 1.2s
        is_zoomed = (i % 2 == 1) and (dur >= 1.2)

        if is_zoomed:
            v_filter = (
                f"[0:v]trim=start={start:.3f}:end={end:.3f},setpts=PTS-STARTPTS,"
                f"crop={zoom_w}:{zoom_h}:{crop_x}:{crop_y},scale={width}:{height}[{v_tag}]"
            )
        else:
            v_filter = (
                f"[0:v]trim=start={start:.3f}:end={end:.3f},setpts=PTS-STARTPTS[{v_tag}]"
            )

        a_filter = (
            f"[0:a]atrim=start={start:.3f}:end={end:.3f},asetpts=PTS-STARTPTS[{a_tag}]"
        )

        filter_parts.append(v_filter)
        filter_parts.append(a_filter)
        concat_inputs.append(f"[{v_tag}][{a_tag}]")

    concat_str = "".join(concat_inputs) + f"concat=n={len(intervals)}:v=1:a=1[outv][outa]"
    filter_parts.append(concat_str)
    return ";".join(filter_parts)


def execute_auto_cut(
    video_path: Path,
    wav_path: Path,
    output_path: Path = None,
    cut_silence: bool = True
) -> Path:
    """
    Executes auto-cut on video. If cut_silence is False, simply passes video forward.
    
    Args:
        video_path: Source mastered video.
        wav_path: Corresponding mastered WAV audio.
        output_path: Destination path (default: workspace/temp_cut.mp4).
        cut_silence: Whether to trim pauses.
        
    Returns:
        Path: Path to final edited video (workspace/temp_cut.mp4).
    """
    if output_path is None:
        output_path = WORKSPACE_DIR / "temp_cut.mp4"

    ffmpeg_bin, _ = get_ffmpeg_paths()

    if not cut_silence:
        print("[AutoCut] Silence cutting disabled. Copying to timeline cut...")
        cmd = [ffmpeg_bin, "-y", "-i", str(video_path), "-c", "copy", str(output_path)]
        subprocess.run(cmd, check=True, capture_output=True)
        return output_path

    print("[AutoCut] Analyzing audio RMS energy for pauses > 0.65s...")
    intervals = detect_speech_intervals(wav_path, min_silence_duration=0.65, pad_duration=0.08)
    print(f"[AutoCut] Found {len(intervals)} speech segments.")

    if len(intervals) <= 1:
        print("[AutoCut] Continuous speech detected. No dead air cuts required.")
        cmd = [ffmpeg_bin, "-y", "-i", str(video_path), "-c", "copy", str(output_path)]
        subprocess.run(cmd, check=True, capture_output=True)
        return output_path

    w, h = get_video_dimensions(video_path)
    filter_complex = build_punch_in_filter(intervals, w, h)

    print(f"[AutoCut] Rendering edit cuts with dynamic punch-in zoom...")
    cmd = [
        ffmpeg_bin,
        "-y",
        "-i", str(video_path),
        "-filter_complex", filter_complex,
        "-map", "[outv]",
        "-map", "[outa]",
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "19",
        "-c:a", "aac",
        "-b:a", "192k",
        str(output_path)
    ]

    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"[AutoCut] Filter execution encountered issue, falling back to clean copy:\n{res.stderr[-300:]}")
        fallback_cmd = [ffmpeg_bin, "-y", "-i", str(video_path), "-c", "copy", str(output_path)]
        subprocess.run(fallback_cmd, check=True)

    print(f"[AutoCut] Clean timeline saved: {output_path.name}")
    return output_path
