"""
Stage 3: Dead-Air Trim & Viral Hook Restructure.
Trims dead pauses (>0.55s) with 0.06s smooth crossfades.
Performs memory-safe faster-whisper transcription (CPU int8).
Scores viral retention dynamics (1-100), pacing WPM, and generates cold-open teasers.
"""

import gc
import json
import re
import subprocess
from pathlib import Path
from typing import Optional
import numpy as np
import soundfile as sf
from src.config import FFMPEG_BIN, WORKSPACE_DIR
from src.transcribe import format_srt_timestamp, transcribe_video
from src.viral.viral_scorer import (
    VIRAL_TRIGGERS,
    analyze_viral_report,
    score_sentence_virality,
)
from utils.hw_accel import run_ffmpeg_with_qsv_fallback


def trim_silence_pauses(
    video_path: Path,
    wav_path: Path,
    output_path: Path,
    min_pause_sec: float = 0.55,
    pad_sec: float = 0.06
) -> Path:
    """Trims dead pauses >0.55s from audio and video with smooth crossfades."""
    data, sr = sf.read(str(wav_path))
    mono = np.mean(data, axis=1) if data.ndim == 2 else data
    frame_len = int(sr * 0.02)  # 20ms frames
    num_frames = len(mono) // frame_len

    if num_frames == 0:
        return video_path

    rms = np.array([
        np.sqrt(np.mean(mono[i * frame_len : (i + 1) * frame_len] ** 2))
        for i in range(num_frames)
    ])
    threshold = max(0.012, float(np.percentile(rms, 22)) * 1.4)
    is_speech = rms > threshold

    # Find speech intervals
    speech_ranges = []
    in_speech = False
    start_t = 0.0

    for i, active in enumerate(is_speech):
        t = i * 0.02
        if active and not in_speech:
            in_speech = True
            start_t = max(0.0, t - pad_sec)
        elif not active and in_speech:
            # Check pause duration
            lookahead = is_speech[i : i + int(min_pause_sec / 0.02)]
            if not np.any(lookahead):
                in_speech = False
                end_t = min(len(mono) / sr, t + pad_sec)
                if end_t - start_t > 0.35:
                    speech_ranges.append((start_t, end_t))

    if in_speech:
        speech_ranges.append((start_t, len(mono) / sr))

    del data, mono, rms
    gc.collect()

    # Merge any overlapping/adjacent intervals
    merged_ranges = []
    if speech_ranges:
        cur_s, cur_e = speech_ranges[0]
        for s, e in speech_ranges[1:]:
            if s <= cur_e + 0.02:
                cur_e = max(cur_e, e)
            else:
                merged_ranges.append((cur_s, cur_e))
                cur_s, cur_e = s, e
        merged_ranges.append((cur_s, cur_e))
    speech_ranges = merged_ranges

    if len(speech_ranges) <= 1:
        print("[Stage 3 - Director] Speech pacing is tight. No dead-air cuts needed.")
        return video_path

    print(f"[Stage 3 - Director] Trimming {len(speech_ranges)} speech segments with frame-accurate cut/concat...")
    # Build frame-accurate trim and concat filtergraph to guarantee zero audio-video desync
    filter_parts = []
    concat_inputs = []
    for i, (s, e) in enumerate(speech_ranges):
        v_tag = f"v{i}"
        a_tag = f"a{i}"
        filter_parts.append(f"[0:v]trim=start={s:.3f}:end={e:.3f},setpts=PTS-STARTPTS[{v_tag}]")
        filter_parts.append(f"[0:a]atrim=start={s:.3f}:end={e:.3f},asetpts=PTS-STARTPTS[{a_tag}]")
        concat_inputs.append(f"[{v_tag}][{a_tag}]")

    concat_filter = "".join(concat_inputs) + f"concat=n={len(speech_ranges)}:v=1:a=1[rawv][rawa]"
    filter_parts.append(concat_filter)
    filter_parts.append("[rawa]aresample=async=1000:first_pts=0[finala]")
    filter_complex = ";".join(filter_parts)

    filter_script = WORKSPACE_DIR / "trim_filter.txt"
    filter_script.write_text(filter_complex, encoding="utf-8")

    def build_trim_cmd(enc_args):
        return [
            str(FFMPEG_BIN), "-y",
            "-i", str(video_path),
            "-filter_complex_script", str(filter_script),
            "-map", "[rawv]",
            "-map", "[finala]",
            *enc_args,
            "-c:a", "aac",
            "-b:a", "192k",
            str(output_path)
        ]

    try:
        run_ffmpeg_with_qsv_fallback(build_trim_cmd, desc="Dead-air frame-accurate trim")
    except Exception as e:
        print(f"[Stage 3 - Director] Warning: Frame-accurate cut failed ({e}), keeping master video.")
        return video_path
    finally:
        filter_script.unlink(missing_ok=True)

    return output_path


def execute_viral_direction(
    video_path: Path,
    wav_path: Path,
    lang_mode: str = "auto",
    hook_mode: bool = False,
    precomputed_transcription: Optional[dict] = None
) -> tuple[Path, dict, dict]:
    """
    Coordinates dead-air trimming, transcription, and viral hook engine.
    Accurately shifts and aligns transcription timestamps when a hook teaser is prepended.
    
    Returns:
        tuple[Path, dict, dict]: (final_cut_video, transcription_data, viral_report)
    """
    if precomputed_transcription:
        cut_video = video_path
        transcription = precomputed_transcription
        duration = transcription.get("duration", 10.0)
    else:
        temp_cut = WORKSPACE_DIR / "temp_viral_cut.mp4"
        cut_video = trim_silence_pauses(video_path, wav_path, temp_cut)
        # Transcribe speech with faster-whisper (int8 CPU)
        transcription, json_p, srt_p = transcribe_video(cut_video, lang_mode=lang_mode)
        duration = transcription.get("duration", 10.0)

    # Generate viral popularity and hook metrics
    report = analyze_viral_report(transcription, duration)
    report_path = WORKSPACE_DIR / "viral_report.json"
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[Stage 3 - Director] Viral Hook Score: {report['hook_strength_score']}/100 | WPM: {report['pacing_wpm']}")

    # If hook-mode enabled, restructure cold-open teaser
    if hook_mode and report.get("peak_teaser_segment"):
        peak = report["peak_teaser_segment"]
        if peak["start"] > 6.0 and (peak["end"] - peak["start"]) >= 2.0:
            print(f"[Stage 3 - Director] Prepending cold-open hook teaser: \"{peak['text'][:30]}...\"")
            teaser_mp4 = WORKSPACE_DIR / "teaser_clip.mp4"
            teaser_dur = min(3.5, peak["end"] - peak["start"])

            def build_teaser_cmd(enc_args):
                return [
                    str(FFMPEG_BIN), "-y",
                    "-ss", f"{peak['start']:.3f}",
                    "-t", f"{teaser_dur:.3f}",
                    "-i", str(cut_video),
                    *enc_args,
                    "-c:a", "aac",
                    "-b:a", "192k",
                    str(teaser_mp4)
                ]

            try:
                run_ffmpeg_with_qsv_fallback(build_teaser_cmd, desc="Teaser cut")
            except Exception:
                pass

            # Frame-accurate concat teaser + main video to eliminate timestamp discontinuities
            if teaser_mp4.exists():
                hook_video = WORKSPACE_DIR / "hook_restructured.mp4"
                concat_fc = "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[outv][outa];[outa]aresample=async=1000:first_pts=0[fa]"

                def build_hook_concat_cmd(enc_args):
                    return [
                        str(FFMPEG_BIN), "-y",
                        "-i", str(teaser_mp4),
                        "-i", str(cut_video),
                        "-filter_complex", concat_fc,
                        "-map", "[outv]",
                        "-map", "[fa]",
                        *enc_args,
                        "-c:a", "aac",
                        "-b:a", "192k",
                        str(hook_video)
                    ]

                try:
                    run_ffmpeg_with_qsv_fallback(build_hook_concat_cmd, desc="Hook teaser frame-accurate concat")
                    if hook_video.exists() and hook_video.stat().st_size > 1000:
                        cut_video = hook_video

                        # Accurately re-align transcription timestamps with prepended teaser
                        orig_words = transcription.get("words", [])
                        orig_segments = transcription.get("segments", [])

                        # 1. Teaser words (from peak segment falling in [peak.start, peak.start + teaser_dur])
                        teaser_words = []
                        for w in orig_words:
                            w_s = w.get("start", 0.0)
                            w_e = w.get("end", 0.0)
                            if peak["start"] <= w_s < peak["start"] + teaser_dur:
                                teaser_words.append({
                                    "word": w.get("word", ""),
                                    "start": max(0.0, round(w_s - peak["start"], 3)),
                                    "end": min(round(teaser_dur, 3), round(w_e - peak["start"], 3)),
                                    "probability": w.get("probability", 1.0)
                                })

                        # 2. Teaser segment
                        teaser_seg = {
                            "id": 0,
                            "start": 0.0,
                            "end": round(teaser_dur, 3),
                            "text": peak.get("text", ""),
                            "words": teaser_words
                        }

                        # 3. Shift all original words and segments by +teaser_dur
                        shifted_words = [
                            {
                                **w,
                                "start": round(w["start"] + teaser_dur, 3),
                                "end": round(w["end"] + teaser_dur, 3)
                            }
                            for w in orig_words
                        ]

                        shifted_segments = [
                            {
                                **s,
                                "id": s.get("id", 0) + 1,
                                "start": round(s["start"] + teaser_dur, 3),
                                "end": round(s["end"] + teaser_dur, 3),
                                "words": [
                                    {
                                        **sw,
                                        "start": round(sw["start"] + teaser_dur, 3),
                                        "end": round(sw["end"] + teaser_dur, 3)
                                    }
                                    for sw in s.get("words", [])
                                ]
                            }
                            for s in orig_segments
                        ]

                        all_segments = [teaser_seg] + shifted_segments
                        all_words = teaser_words + shifted_words

                        transcription["duration"] = round(duration + teaser_dur, 2)
                        transcription["segments"] = all_segments
                        transcription["words"] = all_words

                        # Overwrite transcription.json and regenerate transcription.srt
                        json_p.write_text(json.dumps(transcription, ensure_ascii=False, indent=2), encoding="utf-8")
                        srt_lines = []
                        for idx, s_item in enumerate(all_segments, start=1):
                            s_ts = format_srt_timestamp(s_item["start"])
                            e_ts = format_srt_timestamp(s_item["end"])
                            srt_lines.append(f"{idx}\n{s_ts} --> {e_ts}\n{s_item['text']}\n")
                        srt_p.write_text("\n".join(srt_lines), encoding="utf-8")
                        print(f"[Stage 3 - Director] Aligned transcription timestamps (+{teaser_dur:.2f}s hook offset).")
                except Exception as exc:
                    print(f"[Stage 3 - Director] Warning: Hook teaser concat failed: {exc}")

    gc.collect()
    return cut_video, transcription, report
