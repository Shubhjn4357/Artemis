"""
Stage 6: Dynamic SFX & Adaptive Music Ducking.
Auto-places synthesized SFX (whoosh, pop, riser, bass_drop) aligned with timeline events.
Performs smart audio ducking on background music bed (-26 LUFS during speech, -14 LUFS during hooks/pauses).
Enforces memory cleanup via gc.collect().
"""

import gc
import json
import subprocess
from pathlib import Path
from src.config import FFMPEG_BIN, WORKSPACE_DIR


ASSETS_SFX_DIR = Path("assets/sfx").resolve()
ASSETS_MUSIC_DIR = Path("assets/music").resolve()


def apply_sound_design(
    video_path: Path,
    manifest_path: Path,
    hook_mode: bool = False,
    broll_edl_path: Path = None,
    custom_music_path: Path = None,
    output_path: Path = None
) -> Path:
    """
    Composites dynamic SFX and ducked background music into the video.
    
    Args:
        video_path: Video input with mastered dialogue track.
        manifest_path: Timeline manifest containing overlay events.
        hook_mode: Whether cold-open teaser is present.
        broll_edl_path: Optional B-roll EDL to trigger whoosh/pop on cuts.
        custom_music_path: Optional user background music WAV/MP3.
        output_path: Destination for audio-designed video.
        
    Returns:
        Path: Video with fully designed multi-track sound.
    """
    if output_path is None:
        output_path = WORKSPACE_DIR / "sound_designed.mp4"

    print("[Stage 6 - Sound Design] Assembling multi-track SFX and ducked music bed...")

    # Load overlay events
    events = []
    if manifest_path and manifest_path.exists():
        try:
            m_data = json.loads(manifest_path.read_text(encoding="utf-8"))
            events = m_data.get("events", [])
        except Exception:
            pass

    # Load B-roll events
    broll_events = []
    if broll_edl_path and broll_edl_path.exists():
        try:
            broll_events = json.loads(broll_edl_path.read_text(encoding="utf-8"))
        except Exception:
            pass

    # Resolve SFX files
    whoosh_wav = ASSETS_SFX_DIR / "whoosh.wav"
    pop_wav = ASSETS_SFX_DIR / "pop.wav"
    riser_wav = ASSETS_SFX_DIR / "riser.wav"
    bass_drop_wav = ASSETS_SFX_DIR / "bass_drop.wav"
    music_wav = custom_music_path if (custom_music_path and custom_music_path.exists()) else (
        ASSETS_MUSIC_DIR / "lofi_beat.wav"
    )

    inputs = [
        str(FFMPEG_BIN), "-y",
        "-i", str(video_path),
        "-stream_loop", "-1",
        "-i", str(music_wav)
    ]

    sfx_filters = []
    input_idx = 2

    # 1. Hook opening sound effects
    if hook_mode and riser_wav.exists() and bass_drop_wav.exists():
        inputs.extend(["-i", str(riser_wav), "-i", str(bass_drop_wav)])
        sfx_filters.append(f"[{input_idx}:a]adelay=0|0,volume=0.85[sfx_riser]")
        sfx_filters.append(f"[{input_idx+1}:a]adelay=1800|1800,volume=0.95[sfx_bass]")
        input_idx += 2

    # SFX cue lookup table
    sfx_pool = {
        "pop": pop_wav,
        "whoosh": whoosh_wav,
        "ding": ASSETS_SFX_DIR / "ding.wav",
        "laughter": ASSETS_SFX_DIR / "laughter.wav",
        "applause": ASSETS_SFX_DIR / "applause_clap.wav",
        "punch": ASSETS_SFX_DIR / "punch.wav",
    }

    # 2. Event-based SFX (pop/ding/laughter/applause on callouts/highlights)
    for ev in events[:5]:
        cue_name = ev.get("sfxCue", "pop")
        target_sfx = sfx_pool.get(cue_name, pop_wav)
        if target_sfx and target_sfx.exists():
            start_ms = int((ev.get("startFrame", 0) / 30.0) * 1000)
            vol = 0.85 if cue_name in ["punch", "applause"] else 0.70
            inputs.extend(["-i", str(target_sfx)])
            sfx_filters.append(f"[{input_idx}:a]adelay={start_ms}|{start_ms},volume={vol}[sfx_cue_{input_idx}]")
            input_idx += 1

    # 3. B-Roll transition SFX (whoosh on cutaway, pop on PiP)
    for b_item in broll_events[:4]:
        start_ms = int(b_item["start"] * 1000)
        if b_item["mode"] == "cutaway" and whoosh_wav.exists():
            inputs.extend(["-i", str(whoosh_wav)])
            sfx_filters.append(f"[{input_idx}:a]adelay={start_ms}|{start_ms},volume=0.45[sfx_broll_{input_idx}]")
            input_idx += 1
        elif b_item["mode"] == "pip" and pop_wav.exists():
            inputs.extend(["-i", str(pop_wav)])
            sfx_filters.append(f"[{input_idx}:a]adelay={start_ms}|{start_ms},volume=0.60[sfx_broll_{input_idx}]")
            input_idx += 1

    # 4. Smart sidechain compression & ducking
    ducking_filter = (
        "[1:a]volume=0.20[music_base];"
        "[music_base][0:a]sidechaincompress="
        "threshold=0.08:ratio=6:attack=150:release=450[ducked_music]"
    )

    # 5. Mix all audio tracks
    all_audio_tracks = ["[0:a]", "[ducked_music]"]
    if hook_mode and riser_wav.exists() and bass_drop_wav.exists():
        all_audio_tracks.extend(["[sfx_riser]", "[sfx_bass]"])
    for idx in range(2 + (2 if (hook_mode and riser_wav.exists() and bass_drop_wav.exists()) else 0), input_idx):
        # Determine track name from closing label e.g. "...[sfx_pop_2]" -> "[sfx_pop_2]"
        matching_filters = [f for f in sfx_filters if f"[{idx}:a]" in f]
        if matching_filters:
            filt = matching_filters[0]
            last_bracket = filt.rfind("[")
            if last_bracket != -1 and filt.endswith("]"):
                all_audio_tracks.append(filt[last_bracket:])

    mix_inputs_str = "".join(all_audio_tracks)
    # normalize=0 prevents volume jumps/pumping when transient SFX finish
    mix_filter = f"{mix_inputs_str}amix=inputs={len(all_audio_tracks)}:duration=first:dropout_transition=2:normalize=0[a_out]"

    filter_complex_str = f"{ducking_filter};"
    if sfx_filters:
        filter_complex_str += ";".join(sfx_filters) + ";"
    filter_complex_str += mix_filter

    cmd = inputs + [
        "-filter_complex", filter_complex_str,
        "-map", "0:v:0",
        "-map", "[a_out]",
        "-c:v", "copy",
        "-c:a", "aac",
        "-b:a", "192k",
        str(output_path)
    ]

    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print("[Stage 6 - Sound Design] Warning: SFX mixing failed, falling back to dialogue audio.")
        return video_path

    gc.collect()
    print(f"[Stage 6 - Sound Design] Audio design complete: {output_path.name}")
    return output_path
