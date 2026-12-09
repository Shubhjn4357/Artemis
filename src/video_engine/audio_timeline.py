"""Per-Scene Speech Synthesis, Word-Level Alignment, Phrase Captions & Single Authoritative Master Timeline."""

from __future__ import annotations

import asyncio
import math
import re
import shutil
import subprocess
import wave
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from src.config import get_ffmpeg_paths
from src.video_engine.schemas import (
    AlignedSegment,
    AlignedWord,
    AudioTimelineSpec,
    MasterTimeline,
    StructuredShotPlan,
    TimelineTrackEntry,
)


def _measure_wav_duration(wav_path: Path) -> float:
    if not wav_path.exists():
        return 0.0
    try:
        with wave.open(str(wav_path), "rb") as wf:
            return round(wf.getnframes() / float(max(1, wf.getframerate())), 4)
    except Exception:
        return 0.0


async def _synth_edge_segment_with_boundaries(
    text: str,
    speaker: str,
    rate: str,
    pitch: str,
    out_mp3: Path,
) -> List[AlignedWord]:
    import edge_tts

    comm = edge_tts.Communicate(
        text=text,
        voice=speaker,
        rate=rate,
        pitch=pitch,
        boundary="WordBoundary",
    )
    boundaries: List[AlignedWord] = []
    audio_bytes = bytearray()
    async for chunk in comm.stream():
        ctype = chunk.get("type")
        if ctype == "audio":
            audio_bytes.extend(chunk.get("data", b""))
        elif ctype == "WordBoundary":
            # Edge-TTS offset and duration are in 100-nanosecond ticks (1e-7 s)
            offset_sec = float(chunk.get("offset", 0)) / 10_000_000.0
            dur_sec = max(0.05, float(chunk.get("duration", 0)) / 10_000_000.0)
            w_txt = str(chunk.get("text") or "").strip()
            if w_txt:
                boundaries.append(
                    AlignedWord(text=w_txt, start=round(offset_sec, 3), end=round(offset_sec + dur_sec, 3))
                )
    out_mp3.write_bytes(bytes(audio_bytes))
    return boundaries


def _build_phoneme_weighted_words(text: str, seg_start: float, seg_dur: float) -> List[AlignedWord]:
    tokens = [w for w in text.split() if w.strip()]
    if not tokens:
        return []
    weights = [max(2.0, len(re.sub(r"[^\w\u0900-\u097F]", "", w)) + (1.2 if w.endswith((",", ".", "!", "?", ";")) else 0.0)) for w in tokens]
    total_w = sum(weights) or 1.0
    cur = seg_start
    aligned: List[AlignedWord] = []
    for tok, wgt in zip(tokens, weights):
        wdur = (wgt / total_w) * max(0.25, seg_dur)
        aligned.append(AlignedWord(text=tok, start=round(cur, 3), end=round(cur + wdur, 3)))
        cur += wdur
    return aligned


def _reconcile_words_with_script(
    script_text: str,
    raw_boundaries: List[AlignedWord],
    seg_start: float,
    seg_dur: float,
) -> Tuple[List[AlignedWord], str]:
    """
    Combines exact acoustic word boundaries with approved script punctuation/casing so words
    never drop or misspell while timings obey actual spoken audio bounds.
    """
    tokens = [w for w in script_text.split() if w.strip()]
    if not tokens:
        return [], "phoneme_weighted"
    if len(raw_boundaries) >= max(2, int(len(tokens) * 0.7)):
        max_end = max(b.end for b in raw_boundaries) or seg_dur
        scale = min(1.3, max(0.7, seg_dur / max(0.2, max_end)))
        out: List[AlignedWord] = []
        for idx, tok in enumerate(tokens):
            b_idx = min(len(raw_boundaries) - 1, int(idx * len(raw_boundaries) / len(tokens)))
            wb = raw_boundaries[b_idx]
            st = seg_start + wb.start * scale
            en = min(seg_start + seg_dur, max(st + 0.06, seg_start + wb.end * scale))
            out.append(AlignedWord(text=tok, start=round(st, 3), end=round(en, 3)))
        return out, "edge_word_boundary"
    return _build_phoneme_weighted_words(script_text, seg_start, seg_dur), "phoneme_weighted"


def _apply_pace_rate(base_rate: str, pace: float) -> str:
    m = re.search(r"([+-]?\d+)", base_rate or "+2%")
    base_pct = int(m.group(1)) if m else 2
    delta = int(round((pace - 1.0) * 80.0))
    total = max(-25, min(35, base_pct + delta))
    return f"{total:+d}%"


def synthesize_aligned_scene_narration(
    *,
    shots: List[StructuredShotPlan],
    voice_id: str,
    language: str,
    work_dir: Path,
) -> AudioTimelineSpec:
    """
    Synthesizes each shot's narration individually using ONE consistent voice, captures word boundaries
    or runs measured alignment, inserts intentional pauses, and produces `narration_master.wav`.
    """
    from src.video_studio.voice_catalog_data import resolve_tts_voice

    work_dir.mkdir(parents=True, exist_ok=True)
    parts_dir = work_dir / "voice_segments"
    shutil.rmtree(parts_dir, ignore_errors=True)
    parts_dir.mkdir(parents=True, exist_ok=True)

    ffmpeg_cmd, _ = get_ffmpeg_paths()
    speaker, base_rate, base_pitch = resolve_tts_voice(voice_id or "en-US-AndrewMultilingualNeural")

    concat_entries: List[str] = []
    aligned_segments: List[AlignedSegment] = []
    cursor_sec = 0.0
    used_edge_boundaries = False

    async def _synth_all() -> List[Tuple[StructuredShotPlan, Path, List[AlignedWord], bool]]:
        results: List[Tuple[StructuredShotPlan, Path, List[AlignedWord], bool]] = []
        for idx, shot in enumerate(shots):
            mp3_p = parts_dir / f"seg_{idx:02d}.mp3"
            rate = _apply_pace_rate(base_rate, shot.delivery.pace)
            try:
                bounds = await _synth_edge_segment_with_boundaries(shot.narration, speaker, rate, base_pitch, mp3_p)
                ok = mp3_p.exists() and mp3_p.stat().st_size > 1024
                results.append((shot, mp3_p, bounds, ok))
            except Exception:
                results.append((shot, mp3_p, [], False))
        return results

    try:
        try:
            running = asyncio.get_running_loop()
        except RuntimeError:
            running = None
        if running and running.is_running():
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
                synth_rows = pool.submit(lambda: asyncio.run(_synth_all())).result(timeout=90)
        else:
            synth_rows = asyncio.run(_synth_all())
    except Exception:
        synth_rows = [(s, parts_dir / f"seg_{i:02d}.mp3", [], False) for i, s in enumerate(shots)]

    for idx, (shot, mp3_p, raw_bounds, ok) in enumerate(synth_rows):
        pause_before_s = max(0.0, shot.delivery.pause_before_ms / 1000.0) if idx > 0 else 0.0
        pause_after_s = max(0.18, shot.delivery.pause_after_ms / 1000.0)

        if pause_before_s >= 0.05:
            sil_b = parts_dir / f"sil_b_{idx:02d}.wav"
            subprocess.run(
                [ffmpeg_cmd, "-y", "-f", "lavfi", "-i", f"anullsrc=r=44100:cl=stereo:d={pause_before_s:.3f}", str(sil_b)],
                capture_output=True, timeout=15,
            )
            if sil_b.exists():
                concat_entries.append(f"file '{sil_b.resolve().as_posix()}'\n")
                cursor_sec += pause_before_s

        wav_seg = parts_dir / f"seg_{idx:02d}.wav"
        if ok and mp3_p.exists():
            subprocess.run(
                [ffmpeg_cmd, "-y", "-i", str(mp3_p), "-ar", "44100", "-ac", "2", str(wav_seg)],
                capture_output=True, timeout=30,
            )
        actual_speech_dur = _measure_wav_duration(wav_seg)
        if actual_speech_dur <= 0.2:
            # Offline gentle harmonic voicebed sized accurately to spoken word count (~2.4 words/sec)
            est_s = round(max(2.2, len(shot.narration.split()) / 2.45), 3)
            subprocess.run(
                [ffmpeg_cmd, "-y", "-f", "lavfi", "-i", f"sine=frequency=196:duration={est_s:.3f},volume=0.04", "-ar", "44100", "-ac", "2", str(wav_seg)],
                capture_output=True, timeout=20,
            )
            actual_speech_dur = _measure_wav_duration(wav_seg) or est_s

        speech_start = cursor_sec
        speech_end = speech_start + actual_speech_dur
        concat_entries.append(f"file '{wav_seg.resolve().as_posix()}'\n")

        words, method = _reconcile_words_with_script(shot.narration, raw_bounds, speech_start, actual_speech_dur)
        if method == "edge_word_boundary":
            used_edge_boundaries = True

        sil_a = parts_dir / f"sil_a_{idx:02d}.wav"
        subprocess.run(
            [ffmpeg_cmd, "-y", "-f", "lavfi", "-i", f"anullsrc=r=44100:cl=stereo:d={pause_after_s:.3f}", str(sil_a)],
            capture_output=True, timeout=15,
        )
        if sil_a.exists():
            concat_entries.append(f"file '{sil_a.resolve().as_posix()}'\n")
            cursor_sec = speech_end + pause_after_s
        else:
            cursor_sec = speech_end

        aligned_segments.append(
            AlignedSegment(
                segment_id=f"narration_{idx + 1:02d}",
                scene_id=shot.scene_id,
                text=shot.narration,
                audio_start=round(speech_start, 3),
                audio_end=round(speech_end, 3),
                duration_sec=round(cursor_sec - (speech_start - pause_before_s), 3),
                pause_after_ms=shot.delivery.pause_after_ms,
                words=words,
                alignment_source=method,  # type: ignore[arg-type]
            )
        )

    concat_txt = parts_dir / "concat.txt"
    concat_txt.write_text("".join(concat_entries), encoding="utf-8")
    raw_joined = parts_dir / "joined.wav"
    master_wav = work_dir / "narration_master.wav"
    subprocess.run(
        [ffmpeg_cmd, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-ar", "44100", "-ac", "2", str(raw_joined)],
        capture_output=True, timeout=60,
    )
    af = "highpass=f=85,equalizer=f=3200:t=q:w=1.2:g=2.5,acompressor=threshold=-20dB:ratio=2.5:attack=15:release=120,loudnorm=I=-16:TP=-1.5:LRA=11"
    proc = subprocess.run(
        [ffmpeg_cmd, "-y", "-i", str(raw_joined), "-af", af, "-ar", "44100", "-ac", "2", str(master_wav)],
        capture_output=True, timeout=60,
    )
    if proc.returncode != 0 or not master_wav.exists():
        shutil.copy2(raw_joined, master_wav)

    total_wav_dur = _measure_wav_duration(master_wav) or round(cursor_sec, 3)
    return AudioTimelineSpec(
        voice_id=speaker,
        language=language,
        narration_wav_path=str(master_wav),
        segments=aligned_segments,
        total_speech_duration=round(total_wav_dur, 3),
        alignment_method="edge_word_boundary" if used_edge_boundaries else "phoneme_weighted",
    )


def _group_words_into_natural_phrases(words: List[AlignedWord], max_words: int = 5) -> List[List[AlignedWord]]:
    """Splits words cleanly at punctuation and syntactic pauses rather than chopping mid-phrase."""
    if not words:
        return []
    phrases: List[List[AlignedWord]] = []
    cur: List[AlignedWord] = []
    weak_enders = {"and", "but", "or", "the", "a", "an", "in", "on", "to", "of", "for", "with", "that", "who", "would"}
    for idx, w in enumerate(words):
        cur.append(w)
        has_punct = w.text.endswith((",", ".", "!", "?", ";", ":", "—"))
        is_last = idx == len(words) - 1
        clean_low = re.sub(r"[^\w]", "", w.text.lower())
        if is_last or has_punct:
            phrases.append(cur)
            cur = []
        elif len(cur) >= max_words and clean_low not in weak_enders:
            phrases.append(cur)
            cur = []
        elif len(cur) >= max_words + 2:
            phrases.append(cur)
            cur = []
    if cur:
        phrases.append(cur)
    return phrases


def write_synced_ass_and_subtitles(
    audio_spec: AudioTimelineSpec,
    out_ass: Path,
    play_res_x: int = 1920,
    play_res_y: int = 1080,
    caption_style_id: str = "kinetic_yellow_pop",
) -> Tuple[Path, List[TimelineTrackEntry]]:
    """Writes phrase-natural, speech-bound ASS karaoke captions driven strictly by `AlignedWord` timestamps."""
    from src.autopilot.video_producer import _ass_time, _hex_to_ass_bgr
    from src.video_studio.registries import CAPTION_STYLES

    cap_style = next((c for c in CAPTION_STYLES if c["id"] == caption_style_id), CAPTION_STYLES[0])
    primary_ass = _hex_to_ass_bgr(cap_style["highlight_color"])
    secondary_ass = _hex_to_ass_bgr(cap_style["primary_color"])
    uppercase = bool(cap_style.get("uppercase", False))

    font_size = max(44, min(62, int(play_res_x * 0.036 if play_res_x > play_res_y else play_res_x * 0.044)))
    margin_lr = max(84, int(play_res_x * 0.10))
    margin_v = max(68, int(play_res_y * 0.09))
    header = f"""[Script Info]
Title: Artemis Film Synced Captions
ScriptType: v4.00+
PlayResX: {play_res_x}
PlayResY: {play_res_y}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: HookStyle,Arial,{font_size},{primary_ass},{secondary_ass},&H00090D16,&HB8090D16,-1,0,0,0,100,100,0,0,3,8,0,2,{margin_lr},{margin_lr},{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    cap_entries: List[TimelineTrackEntry] = []
    c_idx = 0
    for seg in audio_spec.segments:
        phrases = _group_words_into_natural_phrases(seg.words, max_words=5)
        for ph in phrases:
            c_idx += 1
            p_start = max(seg.audio_start, ph[0].start)
            p_end = min(seg.audio_end, max(p_start + 0.15, ph[-1].end))
            kara_parts: List[str] = []
            for w in ph:
                w_cs = max(6, int(round((max(0.06, w.end - w.start)) * 100)))
                label = w.text.upper() if uppercase else w.text
                kara_parts.append(f"{{\\kf{w_cs}}}{label}")
            pop = r"{\fscx106\fscy106\t(0,75,\fscx100\fscy100)\fad(40,40)}"
            lines.append(f"Dialogue: 0,{_ass_time(p_start)},{_ass_time(p_end)},HookStyle,,0,0,0,,{pop}{' '.join(kara_parts)}\n")
            cap_entries.append(
                TimelineTrackEntry(
                    entry_id=f"cap_{c_idx:03d}",
                    track="caption",
                    start_sec=round(p_start, 3),
                    end_sec=round(p_end, 3),
                    duration_sec=round(p_end - p_start, 3),
                    metadata={"text": " ".join(w.text for w in ph)},
                )
            )

    out_ass.parent.mkdir(parents=True, exist_ok=True)
    out_ass.write_text("".join(lines), encoding="utf-8")
    return out_ass, cap_entries


def build_master_timeline(
    *,
    project_id: str,
    shots: List[StructuredShotPlan],
    audio_spec: AudioTimelineSpec,
    width: int,
    height: int,
    fps: int = 30,
    caption_entries: Optional[List[TimelineTrackEntry]] = None,
) -> MasterTimeline:
    """Locks VideoTrack, NarrationTrack, MusicTrack, SFXTrack, and CaptionTrack to ONE exact master clock."""
    video_track: List[TimelineTrackEntry] = []
    narration_track: List[TimelineTrackEntry] = []
    sfx_track: List[TimelineTrackEntry] = []
    transition_track: List[TimelineTrackEntry] = []

    cursor = 0.0
    n_shots = len(shots)
    # Distribute total measured WAV duration exactly across scene slots with zero trailing gap
    total_wav = max(1.0, audio_spec.total_speech_duration)
    for idx, shot in enumerate(shots):
        seg = audio_spec.segments[idx] if idx < len(audio_spec.segments) else None
        if idx == n_shots - 1:
            dur = max(0.8, round(total_wav - cursor, 3))
        elif seg is not None:
            # Slice runs cleanly until next segment speech starts so shot cut lands during inter-scene breath
            next_seg = audio_spec.segments[idx + 1] if (idx + 1) < len(audio_spec.segments) else None
            seg_end_boundary = next_seg.audio_start if next_seg else total_wav
            dur = max(0.8, round(seg_end_boundary - cursor, 3))
        else:
            dur = round(max(2.0, shot.duration_target), 3)

        shot.duration_target = dur
        end_t = round(cursor + dur, 3)

        video_track.append(
            TimelineTrackEntry(
                entry_id=shot.scene_id,
                track="video",
                start_sec=round(cursor, 3),
                end_sec=end_t,
                duration_sec=dur,
                metadata={"purpose": shot.story_purpose, "movement": shot.camera.movement},
            )
        )
        if seg is not None:
            narration_track.append(
                TimelineTrackEntry(
                    entry_id=seg.segment_id,
                    track="narration",
                    start_sec=seg.audio_start,
                    end_sec=seg.audio_end,
                    duration_sec=round(seg.audio_end - seg.audio_start, 3),
                    source_path=audio_spec.narration_wav_path,
                    metadata={"scene_id": shot.scene_id},
                )
            )
        sfx_track.append(
            TimelineTrackEntry(
                entry_id=f"sfx_{idx + 1:02d}",
                track="sfx",
                start_sec=round(cursor, 3),
                end_sec=round(min(end_t, cursor + 0.65), 3),
                duration_sec=0.65,
                metadata={"cue": "cinematic_hit" if idx == 0 else "whoosh"},
            )
        )
        transition_track.append(
            TimelineTrackEntry(
                entry_id=f"tr_{idx + 1:02d}",
                track="transition",
                start_sec=end_t,
                end_sec=end_t,
                duration_sec=shot.transition.duration_sec,
                metadata={"type": shot.transition.type},
            )
        )
        cursor = end_t

    music_track = [
        TimelineTrackEntry(
            entry_id="bgm_01",
            track="music",
            start_sec=0.0,
            end_sec=round(total_wav, 3),
            duration_sec=round(total_wav, 3),
            metadata={"duck_db": -16.0},
        )
    ]

    return MasterTimeline(
        project_id=project_id,
        fps=fps,
        width=width,
        height=height,
        total_duration_sec=round(total_wav, 3),
        video_track=video_track,
        narration_track=narration_track,
        music_track=music_track,
        sfx_track=sfx_track,
        caption_track=caption_entries or [],
        transition_track=transition_track,
    )
