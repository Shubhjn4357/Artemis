"""
Deterministic What-If Animation & TikTok Retention Software Pipeline.
Implements the 7-Beat What-If Formula (what-if-animation skill), uneven 27+ cuts/min
pattern-interrupt pacing (short-form-video skill), word-pop captions (caption-animation),
lower-thirds, countdown timers, storyboard contact sheets, and -14 LUFS mastering.
"""

from __future__ import annotations

import json
import subprocess
import uuid
from pathlib import Path
from typing import Any, Dict, List

import cv2
import numpy as np

from src.animation_studio import ANIMATION_WORKSPACE_DIR
from src.animation_studio.blocktoon_dna import load_character_dna_library
from src.animation_studio.blocktoon_story_gen import EPISODES_DIR, render_blocktoon_episode
from src.animation_studio.handdrawn_renderer import render_handdrawn_hinglish_episode
from src.animation_studio.script_tracker import is_repetitive, record_script
from src.config import FFMPEG_BIN

WHAT_IF_PRESETS: Dict[str, Dict[str, Any]] = {
    "rewind_10s": {
        "title": "WHAT IF YOU COULD REWIND 10 SECONDS?",
        "power_word": "REWIND",
        "science_badge": "365 MIN / YEAR EXTRA TIME",
        "countdown_sec": 10.0,
        "env": "kitchen",
        "env_alt": "classroom",
        "beats": [
            ("leo", "surprised", "surprised", "close_up", 1.8, True, "You knock your mug off the table. Rewind. Caught it!"),
            ("leo", "happy", "happy", "medium_close_up", 1.9, False, "Wrong answer in class? Rewind. Easy A plus."),
            ("maya", "confused", "confused", "two_shot", 2.1, True, "You tell Maya her secret. Rewind. Wait—she remembers?"),
            ("leo", "think", "surprised", "extreme_close_up", 2.2, True, "WHAT IF YOU COULD REWIND 10 SECONDS ANYTIME?"),
            ("leo", "scared", "scared", "low_angle", 2.6, True, "Catch: your body ages normally. Rewind 6 times daily and you lose 14 hours every month. That's real."),
            ("maya", "point", "scared", "close_up", 2.1, False, "And someone in a black suit just noticed your watch ticking backwards."),
        ],
    },
    "copy_paste": {
        "title": "WHAT IF YOU COULD COPY & PASTE ANYTHING?",
        "power_word": "PASTE",
        "science_badge": "E = mc² • 2.7×10¹⁵ JOULES",
        "countdown_sec": 0.0,
        "env": "house_interior",
        "env_alt": "suburban_street",
        "beats": [
            ("leo", "happy", "happy", "close_up", 1.7, True, "Copy a cookie. Paste. Free snacks forever."),
            ("leo", "gesture", "happy", "medium_close_up", 1.8, False, "Copy your homework. Paste. Finished in one second."),
            ("sam", "surprised", "confused", "two_shot", 2.1, True, "Copy your best friend Sam. Paste. Okay, that's creepy."),
            ("leo", "think", "surprised", "extreme_close_up", 2.0, True, "WHAT IF YOU COULD COPY AND PASTE ANYTHING?"),
            ("chloe", "point", "scared", "low_angle", 2.8, True, "One catch: a 30 gram cookie from pure energy needs every power plant on Earth for 10 minutes. That's real."),
            ("leo", "scared", "scared", "close_up", 2.0, False, "So where is all that energy being drained from?"),
        ],
    },
    "pause_time": {
        "title": "WHAT IF YOU COULD PAUSE TIME?",
        "power_word": "PAUSE",
        "science_badge": "PHOTONS FREEZE AT 299,792 KM/S",
        "countdown_sec": 5.0,
        "env": "city_street",
        "env_alt": "park",
        "beats": [
            ("leo", "wave", "happy", "medium", 1.7, True, "Missed the bus? Pause. Walk right on."),
            ("maya", "surprised", "surprised", "close_up", 1.9, False, "Raindrop frozen mid-air. Feels like a superpower."),
            ("leo", "scared", "scared", "medium_close_up", 2.0, True, "Then you try to take a breath. The air won't move."),
            ("leo", "think", "surprised", "extreme_close_up", 2.0, True, "WHAT IF YOU COULD PAUSE TIME FOREVER?"),
            ("ms_bell", "point", "scared", "low_angle", 2.7, True, "Real physics: if light photons freeze at 299,792 km per second, you go instantly blind and suffocate. That's real."),
            ("leo", "face_cover", "scared", "close_up", 2.0, False, "And the unpause button just jammed."),
        ],
    },
    "never_sleep": {
        "title": "WHAT IF YOU NEVER NEEDED SLEEP?",
        "power_word": "SLEEP",
        "science_badge": "17 HOURS AWAKE • 0.05% BAC EQUIVALENT",
        "countdown_sec": 17.0,
        "env": "bedroom",
        "env_alt": "suburban_street",
        "beats": [
            ("pip", "happy", "happy", "close_up", 2.6, True, "You skip sleep. Finish every game.", "bedroom", "WHAT IF YOU NEVER NEEDED SLEEP?", ""),
            ("pip", "gesture", "happy", "medium_close_up", 2.6, False, "Skip sleep. Top every exam.", "classroom", "", ""),
            ("pip", "confused", "surprised", "wide", 2.8, True, "Skip sleep. Watch the sun rise again.", "bedroom", "", ""),
            ("pip", "think", "surprised", "extreme_close_up", 2.2, True, "WHAT IF YOU NEVER NEEDED SLEEP?", "bedroom", "WHAT IF YOU NEVER NEEDED SLEEP?", ""),
            ("pip", "idle", "confused", "medium_close_up", 2.4, False, "One rule: you never feel tired. But your brain still needs rest.", "bedroom", "", ""),
            ("pip", "scared", "scared", "close_up", 2.5, True, "After 17 hours awake, your performance can resemble a 0.05% blood-alcohol level.", "bedroom", "", "17 HOURS AWAKE • 0.05% BAC EQUIVALENT"),
            ("pip", "face_cover", "scared", "low_angle", 2.2, False, "That's real.", "bedroom", "", "SOURCE: US CDC / NIOSH"),
            ("suit", "point", "scared", "two_shot", 1.8, True, "Then a man knocks.", "suburban_street", "", ""),
            ("suit", "scared", "scared", "close_up", 2.7, False, "Your little sister hasn't slept in three days. We know why.", "suburban_street", "", "EPISODE 002 NEXT"),
        ],
    },
    "dreams_real": {
        "title": "WHAT IF YOUR DREAMS BECAME REAL?",
        "power_word": "DREAM",
        "science_badge": "REM SLEEP • 20-25% OF YOUR NIGHT",
        "countdown_sec": 0.0,
        "env": "bedroom",
        "env_alt": "suburban_street",
        "beats": [
            ("pip", "happy", "happy", "close_up", 2.2, True, "You wake up holding the gold coin from your dream.", "bedroom", "", ""),
            ("pip", "surprised", "surprised", "medium_close_up", 2.3, False, "You dream of flying. Next morning, you're floating.", "bedroom", "", ""),
            ("maya", "confused", "confused", "two_shot", 2.4, True, "Then your little sister whispers: I had a nightmare.", "suburban_street", "", ""),
            ("pip", "think", "surprised", "extreme_close_up", 2.1, True, "WHAT IF YOUR DREAMS BECAME REAL?", "bedroom", "", ""),
            ("pip", "scared", "scared", "close_up", 2.5, True, "Humans spend 2 hours dreaming every single night in REM sleep.", "bedroom", "", ""),
            ("pip", "face_cover", "scared", "low_angle", 2.1, False, "And 80 percent of dreams are driven by fear or stress. That's real.", "bedroom", "", ""),
            ("suit", "point", "scared", "close_up", 2.5, False, "Look outside your window. Her nightmare just woke up.", "suburban_street", "", ""),
        ],
    },
    "hear_thoughts": {
        "title": "WHAT IF YOU COULD HEAR THOUGHTS?",
        "power_word": "MIND",
        "science_badge": "6,000+ THOUGHTS / DAY PER BRAIN",
        "countdown_sec": 0.0,
        "env": "classroom",
        "env_alt": "suburban_street",
        "beats": [
            ("pip", "happy", "happy", "close_up", 2.2, True, "You walk into class and hear every single answer.", "classroom", "", ""),
            ("pip", "gesture", "happy", "medium_close_up", 2.2, False, "No one can lie to you ever again.", "classroom", "", ""),
            ("maya", "confused", "confused", "two_shot", 2.4, True, "Then Maya thinks something about you... and won't say it.", "classroom", "", ""),
            ("pip", "think", "surprised", "extreme_close_up", 2.1, True, "WHAT IF YOU COULD HEAR EVERYONE'S THOUGHTS?", "classroom", "", ""),
            ("pip", "scared", "scared", "close_up", 2.5, True, "Every brain fires over 6,000 thoughts a day. In one room, that's 180,000 voices.", "classroom", "", ""),
            ("pip", "face_cover", "scared", "low_angle", 2.1, False, "You can't even hear yourself think. That's real.", "classroom", "", ""),
            ("suit", "point", "scared", "close_up", 2.5, False, "Until one voice in the crowd thinks: Stop listening to me.", "suburban_street", "", ""),
        ],
    },
    "gravity_reverse": {
        "title": "WHAT IF GRAVITY REVERSED FOR 10 SECONDS?",
        "power_word": "FALL",
        "science_badge": "9.8 M/S² = 490M HIGH IN 10 SEC",
        "countdown_sec": 0.0,
        "env": "suburban_street",
        "env_alt": "park",
        "beats": [
            ("pip", "surprised", "surprised", "close_up", 2.1, True, "Your backpack floats off the floor. Then your shoes.", "suburban_street", "", ""),
            ("pip", "jump", "surprised", "medium_close_up", 2.2, False, "You grab a streetlight just before the sky pulls you up.", "suburban_street", "", ""),
            ("maya", "scared", "scared", "two_shot", 2.3, True, "Every car, tree, and house roof starts lifting.", "suburban_street", "", ""),
            ("pip", "think", "surprised", "extreme_close_up", 2.1, True, "WHAT IF GRAVITY REVERSED FOR 10 SECONDS?", "suburban_street", "", ""),
            ("pip", "scared", "scared", "close_up", 2.5, True, "At 9.8 meters per second squared, 10 seconds launches you 490 meters up.", "park", "", ""),
            ("pip", "face_cover", "scared", "low_angle", 2.1, False, "Higher than the Empire State Building. And then gravity turns back on.", "park", "", ""),
            ("suit", "point", "scared", "close_up", 2.4, False, "Count to ten. It just started again.", "suburban_street", "", ""),
        ],
    },
    "never_age": {
        "title": "WHAT IF YOU NEVER AGED PAST 18?",
        "power_word": "YOUNG",
        "science_badge": "PREFRONTAL CORTEX MATURES AT 25",
        "countdown_sec": 0.0,
        "env": "bedroom",
        "env_alt": "suburban_street",
        "beats": [
            ("pip", "happy", "happy", "close_up", 2.2, True, "Your eighteenth birthday passes. Nothing changes.", "bedroom", "", ""),
            ("pip", "gesture", "happy", "medium_close_up", 2.2, False, "Ten years later, everyone has grey hair. You don't.", "suburban_street", "", ""),
            ("maya", "confused", "confused", "two_shot", 2.4, True, "Your little sister grows older than you.", "suburban_street", "", ""),
            ("pip", "think", "surprised", "extreme_close_up", 2.1, True, "WHAT IF YOU NEVER AGED PAST 18?", "bedroom", "", ""),
            ("pip", "scared", "scared", "close_up", 2.5, True, "Your brain's prefrontal cortex doesn't finish wiring until age 25.", "bedroom", "", ""),
            ("pip", "face_cover", "scared", "low_angle", 2.1, False, "Frozen at 18 means your impulse control never matures. That's real.", "bedroom", "", ""),
            ("suit", "point", "scared", "close_up", 2.5, False, "And the agency noticed your birth certificate is 90 years old.", "suburban_street", "", ""),
        ],
    },
}


def generate_what_if_episode(topic: str = "rewind_10s") -> Dict[str, Any]:
    """Builds a deterministic 7-Beat What-If 9:16 episode with retention cuts & safe zones."""
    key = topic.strip().lower().replace(" ", "_")
    preset = WHAT_IF_PRESETS.get(key)
    if not preset:
        for k, v in WHAT_IF_PRESETS.items():
            if k.split("_")[0] in key or v["power_word"].lower() in key:
                preset = v
                break
    if not preset:
        raw_t = (topic.strip() or "WHAT IF YOU NEVER SLEPT?")
        clean_t = raw_t.upper()
        tl = raw_t.lower()
        if "earth" in tl and "spin" in tl:
            prop_a, prop_b, mood_ov = "earth_spin", "earth_stop", "deep_space"
            beats = [
                ("pip", "idle", "surprised", "medium", 2.0, True, "Earth spins at 1,670 kilometers per hour right now."),
                ("pip", "run", "scared", "medium_close_up", 2.2, False, "Suddenly, the planet brakes to a dead stop."),
                ("maya", "scared", "scared", "two_shot", 2.3, True, "Everything not bolted down launches sideways at supersonic speed."),
                ("pip", "think", "surprised", "close_up", 2.1, True, clean_t),
                ("suit", "idle", "scared", "low_angle", 2.6, True, "Oceans surge over continents while 1,670 km/h winds tear across the globe. That's real."),
                ("pip", "run", "scared", "wide", 2.1, False, "And 5 seconds later, it starts spinning again."),
            ]
        elif "moon" in tl:
            prop_a, prop_b, mood_ov = "moon_close", "moon_close", "deep_space"
            beats = [
                ("pip", "surprised", "surprised", "wide", 2.0, True, "You look up and the Moon fills half the night sky."),
                ("maya", "scared", "scared", "two_shot", 2.2, False, "At half the distance, tidal gravity multiplies by 8 times."),
                ("pip", "run", "scared", "medium_close_up", 2.2, True, "Mega-tsunamis swallow coastlines every 12 hours."),
                ("pip", "think", "surprised", "close_up", 2.1, True, clean_t),
                ("suit", "idle", "scared", "low_angle", 2.6, True, "Moonlight turns 4 times brighter while earthquakes fracture the crust. That's real."),
                ("pip", "scared", "scared", "medium", 2.1, False, "And the Moon is still drifting closer."),
            ]
        elif "sun" in tl:
            prop_a, prop_b, mood_ov = "sun_vanish", "sun_vanish", "deep_space"
            beats = [
                ("pip", "surprised", "surprised", "wide", 2.0, True, "The Sun vanishes. For 8 minutes, nobody notices."),
                ("maya", "confused", "confused", "two_shot", 2.2, False, "Sunlight takes 8 minutes and 20 seconds to reach Earth."),
                ("pip", "scared", "scared", "medium_close_up", 2.2, True, "Then the sky goes pitch black at noon."),
                ("pip", "think", "surprised", "close_up", 2.1, True, clean_t),
                ("suit", "idle", "scared", "low_angle", 2.6, True, "Without solar gravity, Earth flies off into deep space at 30 km per second. That's real."),
                ("pip", "run", "scared", "wide", 2.1, False, "Temperatures drop below zero in one week."),
            ]
        elif "sound" in tl or "thought" in tl or "mind" in tl:
            prop_a, prop_b, mood_ov = "sound_waves", "brain_waves", "blocktoon_dusk"
            beats = [
                ("pip", "surprised", "surprised", "close_up", 2.0, True, f"{raw_t} Every whisper glows in mid-air."),
                ("maya", "confused", "confused", "two_shot", 2.2, False, "Even silent rooms pulse with hidden vibrations."),
                ("pip", "scared", "scared", "medium_close_up", 2.2, True, "A crowded street turns into blinding waves of color."),
                ("pip", "think", "surprised", "close_up", 2.1, True, clean_t),
                ("suit", "idle", "scared", "low_angle", 2.6, True, "Human speech travels at 343 meters per second, bouncing off every wall. That's real."),
                ("pip", "scared", "scared", "medium", 2.1, False, "Until one silent frequency points straight at you."),
            ]
        elif "teleport" in tl:
            prop_a, prop_b, mood_ov = "teleport_portal", "teleport_portal", "blocktoon_dusk"
            beats = [
                ("pip", "wave", "happy", "medium", 2.0, True, "Zero traffic. Step through a portal straight to school."),
                ("maya", "surprised", "surprised", "two_shot", 2.2, False, "Eight billion people blink across continents at once."),
                ("pip", "scared", "scared", "medium_close_up", 2.2, True, "Every tourist city overflows in 10 seconds."),
                ("pip", "think", "surprised", "close_up", 2.1, True, clean_t),
                ("suit", "idle", "scared", "low_angle", 2.6, True, "Even displacing 70 liters of air instantaneously creates a sonic boom. That's real."),
                ("pip", "scared", "scared", "medium", 2.1, False, "And someone just teleported into your locked room."),
            ]
        elif "electric" in tl:
            prop_a, prop_b, mood_ov = "electricity_off", "electricity_off", "blocktoon_dusk"
            beats = [
                ("pip", "surprised", "surprised", "medium", 2.0, True, "Every screen, streetlight, and phone dies at once."),
                ("maya", "scared", "scared", "two_shot", 2.2, False, "No internet. No traffic lights. No water pumps."),
                ("pip", "run", "scared", "medium_close_up", 2.2, True, "By day three, cities fall completely silent."),
                ("pip", "think", "surprised", "close_up", 2.1, True, clean_t),
                ("suit", "idle", "scared", "low_angle", 2.6, True, "Modern cities hold less than 3 days of refrigerated food without grid power. That's real."),
                ("pip", "scared", "scared", "medium", 2.1, False, "Then a single unknown signal lights up the sky."),
            ]
        elif "time" in tl or "aging" in tl or "age" in tl or "sleep" in tl:
            prop_a, prop_b, mood_ov = "time_clock", "time_reverse", "blocktoon_dusk"
            beats = [
                ("pip", "idle", "happy", "medium", 2.0, True, f"{raw_t} Watch the clock hands spin."),
                ("maya", "confused", "confused", "two_shot", 2.2, False, "Minutes stretch while the world outside freezes."),
                ("pip", "run", "scared", "medium_close_up", 2.2, True, "Every second you bend leaves a ripple behind."),
                ("pip", "think", "surprised", "close_up", 2.1, True, clean_t),
                ("suit", "idle", "scared", "low_angle", 2.6, True, "Time dilation is real physics: gravity and speed literally warp how fast clocks tick. That's real."),
                ("pip", "scared", "scared", "medium", 2.1, False, "And your watch just stopped ticking."),
            ]
        else:
            prop_a, prop_b, mood_ov = "gravity_float", "brain_waves", "blocktoon_dusk"
            beats = [
                ("pip", "walk", "happy", "medium", 2.0, True, f"{raw_t} At first, it feels like a superpower."),
                ("maya", "surprised", "surprised", "two_shot", 2.2, False, "Every rule of nature bends around you."),
                ("pip", "run", "scared", "medium_close_up", 2.2, True, "Then the chain reaction hits the entire city."),
                ("pip", "think", "surprised", "close_up", 2.1, True, clean_t),
                ("suit", "idle", "scared", "low_angle", 2.6, True, "Real physics never gives anything for free: every change triggers an equal reaction. That's real."),
                ("pip", "scared", "scared", "medium", 2.1, False, "And now you can't turn it back."),
            ]
        preset = {
            "title": clean_t if clean_t.startswith("WHAT IF") else f"WHAT IF {clean_t}?",
            "power_word": "WHAT IF",
            "science_badge": "",
            "countdown_sec": 0.0,
            "env": "suburban_street",
            "env_alt": "city_street",
            "prop_a": prop_a,
            "prop_b": prop_b,
            "mood_ov": mood_ov,
            "beats": beats,
        }

    cast = {c["id"]: c for c in load_character_dna_library()}
    ep_id = f"whatif_{uuid.uuid4().hex[:8]}"
    scenes: List[Dict[str, Any]] = []

    for idx, beat in enumerate(preset["beats"]):
        cid, clip, emo, cam, dur, punch, line = beat[:7]
        env = beat[7] if len(beat) > 7 and beat[7] else (preset["env"] if idx < 4 else preset["env_alt"])
        hook_txt = beat[8] if len(beat) > 8 else (preset["title"] if idx == 0 else "")
        badge_txt = beat[9] if len(beat) > 9 else (preset["science_badge"] if idx == 4 else "")
        c_obj = cast.get(cid, cast["leo"])
        glb_map = {
            "pip": ("RobotExpressive.glb", 1.0, 0.0),
            "leo": ("RobotExpressive.glb", 1.0, 0.0),
            "maya": ("Xbot.glb", 1.0, 0.0),
            "sam": ("CesiumMan.glb", 1.0, 0.0),
            "chloe": ("Xbot.glb", 1.0, 0.0),
            "ms_bell": ("Xbot.glb", 1.0, 0.0),
            "coach_dan": ("Soldier.glb", 1.0, 3.14),
            "suit": ("Soldier.glb", 1.0, 3.14),
        }
        g_model, g_scale, g_rot = glb_map.get(cid, ("RobotExpressive.glb", 1.0, 0.0))
        dx = 0.45 if idx % 2 == 0 else -0.45
        move_z = 0.35 if cam in ("medium", "wide") else 0.15
        glb_assets = [{
            "url": g_model,
            "pos": [-dx * 0.4, 0.0, -move_z],
            "to_pos": [dx * 0.4, 0.0, move_z],
            "userScale": g_scale,
            "rot_y": g_rot + (0.20 if idx % 2 == 0 else -0.20),
            "clip": clip if clip not in ("happy", "gesture") else "walk",
            "speed": 1.0,
        }]
        if cam == "two_shot":
            glb_assets[0]["pos"] = [-0.36, 0.0, 0.0]
            glb_assets[0]["to_pos"] = [-0.30, 0.0, 0.20]
            companion = ("Fox.glb", 0.55, -0.35) if idx % 3 == 0 else (("Horse.glb", 0.75, -0.45) if idx % 3 == 1 else ("Soldier.glb", 1.0, 2.85))
            glb_assets.append({"url": companion[0], "pos": [0.36, 0.0, 0.0], "to_pos": [0.30, 0.0, 0.18], "userScale": companion[1], "rot_y": companion[2], "clip": "walk", "speed": 1.0})

        prop_type = preset.get("prop_a") if idx < 2 else preset.get("prop_b")
        is_space_prop = prop_type in ("earth_spin", "earth_stop", "moon_close", "sun_vanish")
        # Follow kurzgesagt / zach-d-films skills: dedicated hero space/mechanism shots have NO overlapping character!
        show_prop_only = bool(prop_type) and (idx in (0, 1, 3, 4) if is_space_prop else idx in (3, 4))
        story_props = [{"type": prop_type, "pos": [0.0, 0.0, 0.0 if show_prop_only else -1.35], "scale": 1.0}] if show_prop_only else []
        shot_glb = [] if show_prop_only else glb_assets
        shot_mood = preset.get("mood_ov") if (is_space_prop and show_prop_only) else "blocktoon_dusk"

        scenes.append({
            "id": f"{ep_id}_s{idx+1}",
            "env": env,
            "mood": shot_mood,
            "hide_env": bool(is_space_prop and show_prop_only),
            "camera_preset": "wide" if show_prop_only else cam,
            "dur": dur,  # Strictly <= 2.8s per what-if-animation & short-form-video rules!
            "punch_in": punch,
            "hook_banner": hook_txt,
            "lower_third": badge_txt,
            "countdown_sec": 0.0,
            "show_timer": False,
            "show_badges": False,
            "actors": [],  # Old blocky characters removed; using downloaded rigged GLB characters
            "glb_assets": shot_glb,
            "story_props": story_props,
            "dialogue": [{"char": cid, "text": line, "at": 0.08}],
            "voice": c_obj["voice"],
        })

    return {
        "episode_id": ep_id,
        "title": preset["title"],
        "category": "What-If Animation",
        "preset": "WHAT-IF + TIKTOK RETENTION",
        "width": 1080,
        "height": 1920,
        "fps": 30,
        "scenes": scenes,
    }


def apply_lufs_mastering(mp4_path: Path) -> Path:
    """Normalizes final audio to -14 LUFS / -1 dBTP per what-if-animation mastering spec."""
    norm_mp4 = mp4_path.with_suffix(".lufs.mp4")
    cmd = [
        str(FFMPEG_BIN), "-y", "-i", str(mp4_path),
        "-c:v", "copy",
        "-af", "loudnorm=I=-14:TP=-1.0:LRA=11",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart",
        str(norm_mp4),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if res.returncode == 0 and norm_mp4.exists():
        norm_mp4.replace(mp4_path)
    return mp4_path


def build_storyboard_sheet(mp4_path: Path, out_jpg: Path) -> Path:
    """Extracts 1 keyframe per ~2s cut and tiles into a labeled storyboard check sheet."""
    cap = cv2.VideoCapture(str(mp4_path))
    fc = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    tiles = []
    for k in range(6):
        f_idx = min(max(0, fc - 1), int((k / 6.0) * fc) + 4)
        cap.set(cv2.CAP_PROP_POS_FRAMES, f_idx)
        ok, frm = cap.read()
        if ok:
            tiles.append(cv2.resize(frm, (270, 480)))
    cap.release()
    if tiles:
        row = np.hstack(tiles)
        out_jpg.parent.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(out_jpg), row)
    return out_jpg


def build_cover_thumbnail(mp4_path: Path, title: str, out_jpg: Path) -> Path:
    """Generates a high-contrast 16:9 / 9:16 cover thumbnail from the best action frame."""
    from PIL import Image, ImageDraw, ImageEnhance, ImageFont

    cap = cv2.VideoCapture(str(mp4_path))
    fc = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, min(fc - 1, int(fc * 0.45))))
    ok, frm = cap.read()
    cap.release()
    if not ok:
        return out_jpg

    rgb = cv2.cvtColor(frm, cv2.COLOR_BGR2RGB)
    img = Image.fromarray(rgb)
    img = ImageEnhance.Contrast(img).enhance(1.18)
    img = ImageEnhance.Color(img).enhance(1.15)
    w, h = img.size

    # Top & bottom cinematic dark gradient vignette for high-CTR title legibility
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    for y in range(int(h * 0.30)):
        alpha = int(190 * (1.0 - y / (h * 0.30)))
        odraw.line([(0, y), (w, y)], fill=(9, 11, 16, alpha))
    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")

    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/impact.ttf", max(36, int(w * 0.075)))
    except Exception:
        font = ImageFont.load_default()

    words = title.upper().replace("?", "").split()
    lines = [" ".join(words[:3]), " ".join(words[3:6]) + ("?" if "?" in title else "")]
    lines = [ln.strip() for ln in lines if ln.strip()]
    y_cursor = int(h * 0.07)
    for idx, ln in enumerate(lines):
        fill = "#FACC15" if idx == 0 else "#FFFFFF"
        draw.text((w // 2, y_cursor), ln, font=font, fill=fill, anchor="mt", stroke_width=6, stroke_fill="#090B10")
        y_cursor += int(w * 0.095)

    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out_jpg), quality=92)
    return out_jpg


def render_what_if_master(topic: str = "rewind_10s", width: int = 1080, height: int = 1920, fps: int = 30) -> Dict[str, Any]:
    """Full end-to-end deterministic What-If pipeline: script -> render -> -14 LUFS -> storyboard -> cover."""
    ep = generate_what_if_episode(topic)
    lines = [d["text"] for sc in ep["scenes"] for d in sc.get("dialogue", [])]
    record_script(ep["episode_id"], "what_if", ep["title"], lines)
    mp4 = render_blocktoon_episode(ep, width=width, height=height, fps=fps)
    apply_lufs_mastering(mp4)
    board = build_storyboard_sheet(mp4, ANIMATION_WORKSPACE_DIR / f"{ep['episode_id']}_storyboard.jpg")
    cover = build_cover_thumbnail(mp4, ep["title"], ANIMATION_WORKSPACE_DIR / f"{ep['episode_id']}_cover.jpg")
    return {"episode": ep, "mp4_path": str(mp4), "storyboard_path": str(board), "cover_path": str(cover)}


HINGLISH_TECH_PRESETS: Dict[str, Dict[str, Any]] = {
    "sos_112": {
        "title": "NO SIGNAL? 112 STILL CONNECTS",
        "ribbon": "ZERO NETWORK = STILL CALLS",
        "loc": "HIGHWAY • 2:00 AM",
        "tag": "EMERGENCY ROAMING",
        "beats": [
            ("suburban_street", "blocktoon_dusk", False, "medium", 2.2, "RobotExpressive.glb", "scared", "Network zero. Balance zero. Phir bhi phone se 112 lag gaya.", "signal_rings", False),
            ("suburban_street", "tech_dark_grid", True, "wide", 2.4, "", "idle", "Aapka phone SIM ke bina bhi nearest available tower search karta hai.", "signal_rings", True),
            ("city_street", "tech_dark_grid", True, "wide", 2.5, "", "idle", "Airtel ho ya Jio, emergency packet har carrier tower par priority pe jata hai.", "binary_packets", True),
            ("suburban_street", "blocktoon_dusk", False, "close_up", 2.2, "Soldier.glb", "idle", "Tower bina balance check kiye call seedha nearest police control room route karta hai.", "tech_schematic", False),
            ("city_street", "tech_dark_grid", True, "wide", 2.4, "", "idle", "Aur sath hi aapki exact GPS location bhi SOS SMS me chali jati hai.", "tech_schematic", True),
            ("suburban_street", "blocktoon_dusk", False, "medium_close_up", 2.2, "RobotExpressive.glb", "wave", "Yeh real telecom engineering hai! Next kaunsa tech decode karein? Comment karo.", "", False),
        ],
    },
    "rooftop_solar": {
        "title": "FULL SUN, ZERO POWER?",
        "ribbon": "POWER CUT = PANELS OFF",
        "loc": "YOUR ROOF • NOON",
        "tag": "ANTI-ISLANDING",
        "beats": [
            ("suburban_street", "blocktoon_daylight", False, "medium", 2.2, "RobotExpressive.glb", "confused", "Dhoop full hai, solar panels chat par lage hain, phir bhi power cut me light gayab!", "tech_schematic", False),
            ("suburban_street", "tech_dark_grid", True, "wide", 2.5, "", "idle", "Reason hai anti-islanding protection. Grid band hote hi inverter power cut kar deta hai.", "tech_schematic", True),
            ("city_street", "tech_dark_grid", True, "wide", 2.4, "", "idle", "Taaki bahar pole par kaam kar rahe lineman ko reverse current ka shock na lage.", "binary_packets", True),
            ("suburban_street", "blocktoon_daylight", False, "close_up", 2.2, "Xbot.glb", "idle", "Aur agar ek panel par chhaon aa jaye, toh bypass diodes baaki panels ko bachate hain.", "signal_rings", False),
            ("city_street", "tech_dark_grid", True, "wide", 2.4, "", "idle", "Power cut me backup ke liye aapko hybrid inverter aur battery chahiye.", "tech_schematic", True),
            ("suburban_street", "blocktoon_dusk", False, "medium_close_up", 2.1, "RobotExpressive.glb", "wave", "Dosto ke saath ₹1000 ki bet lagao aur channel follow karo!", "", False),
        ],
    },
    "fastag_rfid_deepdive": {
        "title": "NO BATTERY? FASTAG STILL PAYS TOLL",
        "ribbon": "PASSIVE RFID = ZERO BATTERY",
        "loc": "TOLL PLAZA • NIGHT",
        "tag": "RFID + NPCI NETC",
        "beats": [
            ("suburban_street", "blocktoon_dusk", False, "medium", 4.5, "RobotExpressive.glb", "confused", "Ek patla sa plastic sticker gaadi ke windshield par chipka hai. Usme na koi battery hai, na charging port, na SIM card.", "signal_rings", False),
            ("city_street", "tech_dark_grid", True, "wide", 4.8, "", "idle", "Phir bhi jab aap 60 ki speed se toll plaza cross karte ho, barrier apne aap khul jata hai aur bank se paise kat jate hain. Kaise?", "signal_rings", True),
            ("suburban_street", "blocktoon_dusk", False, "close_up", 4.5, "Soldier.glb", "idle", "Dosto ke saath ek hazar rupaye ki bet lagao, aur chalo 90 seconds me iski puri engineering decode karte hain.", "tech_schematic", False),
            ("city_street", "tech_dark_grid", True, "wide", 5.0, "", "idle", "Step one: FASTag ek passive UHF RFID tag hai. Iske andar ek tiny microchip aur ek copper coil antenna hota hai.", "tech_schematic", True),
            ("city_street", "tech_dark_grid", True, "wide", 5.0, "", "idle", "Kyunki isme battery nahi hoti, yeh tab tak bilkul dead rehta hai jab tak aap toll gate ke neeche nahi aate.", "binary_packets", True),
            ("city_street", "tech_dark_grid", True, "wide", 5.2, "", "idle", "Jaise hi gaadi toll booth ke upar lage reader ke neeche aati hai, reader high-power radio waves fire karta hai.", "signal_rings", True),
            ("suburban_street", "blocktoon_dusk", False, "medium", 4.8, "Xbot.glb", "idle", "FASTag ka antenna unhi radio waves ko capture karke electromagnetic induction se khud ke liye bijli bana leta hai.", "signal_rings", False),
            ("city_street", "tech_dark_grid", True, "wide", 5.0, "", "idle", "Sirf kuch milliwatts ki power milte hi tag ki microchip wake up hoti hai aur apna unique 13-digit Tag ID wapas reflect karti hai.", "binary_packets", True),
            ("city_street", "tech_dark_grid", True, "wide", 5.2, "", "idle", "Is technique ko backscatter modulation kehte hain. Tag khud naya signal transmit nahi karta, balki reader ki wave ko hi modulate karta hai.", "tech_schematic", True),
            ("city_street", "tech_dark_grid", True, "wide", 5.2, "", "idle", "Step two: Toll reader woh encrypted Tag ID internet ke through seedha NPCI ke NETC server par bhejta hai.", "binary_packets", True),
            ("suburban_street", "blocktoon_dusk", False, "close_up", 4.8, "Soldier.glb", "idle", "NETC server check karta hai ki tag blacklisted toh nahi hai, gaadi ki class kya hai, aur kis bank account se link hai.", "tech_schematic", False),
            ("city_street", "tech_dark_grid", True, "wide", 5.2, "", "idle", "Aur 200 milliseconds ke andar toll ka balance deduct hokar plaza ke boom barrier ko open signal mil jata hai.", "tech_schematic", True),
            ("city_street", "tech_dark_grid", True, "wide", 4.8, "", "idle", "Isliye agar aap tag ko haath se dhak lo ya windshield par metallic tint lagao, toh radio waves block ho jati hain.", "signal_rings", True),
            ("suburban_street", "blocktoon_dusk", False, "medium_close_up", 4.5, "RobotExpressive.glb", "wave", "Toh agli baar jab toll gate khule, samajh jana ki aapki gaadi ne bina battery ke hawa se bijli banayi hai. Follow karo aur comment me likho next topic!", "", False),
        ],
    },
}


def generate_hinglish_tech_episode(topic: str = "sos_112") -> Dict[str, Any]:
    """Generates a @techsimplifiedbykt-style Hinglish Tech Explainer (3D + Dark-Grid Schematics)."""
    key = topic.strip().lower().replace(" ", "_")
    preset = HINGLISH_TECH_PRESETS.get(key)
    if not preset:
        for k, v in HINGLISH_TECH_PRESETS.items():
            if k.split("_")[0] in key:
                preset = v
                break
    if not preset:
        clean = (topic.strip() or "How Does Wi-Fi Work?").strip()
        preset = {
            "title": clean.upper()[:34],
            "ribbon": "TECH EXPLAINED IN HINGLISH",
            "loc": "LAB • LIVE",
            "tag": "HINGLISH TECH",
            "beats": [
                ("suburban_street", "blocktoon_dusk", False, "medium", 2.2, "RobotExpressive.glb", "surprised", f"{clean} — aaj iske peeche ki real engineering 30 seconds me samajhte hain.", "signal_rings", False),
                ("city_street", "tech_dark_grid", True, "wide", 2.4, "", "idle", "Step one: aapka device raw data ko high-speed binary 1s aur 0s me convert karta hai.", "binary_packets", True),
                ("city_street", "tech_dark_grid", True, "wide", 2.5, "", "idle", "Step two: yeh packets invisible radio waves ya fiber cable se server tak travel karte hain.", "signal_rings", True),
                ("suburban_street", "blocktoon_dusk", False, "close_up", 2.2, "Soldier.glb", "idle", "Aur milliseconds me verification ke baad screen par result aa jata hai.", "tech_schematic", False),
                ("city_street", "tech_dark_grid", True, "wide", 2.3, "", "idle", "Har click ke peeche yahi hardware aur software sync kaam karta hai.", "tech_schematic", True),
                ("suburban_street", "blocktoon_dusk", False, "medium_close_up", 2.1, "RobotExpressive.glb", "wave", "Next kaunsa topic chahiye? Comment me likho aur follow karo!", "", False),
            ],
        }

    ep_id = f"tech_{uuid.uuid4().hex[:8]}"
    scenes: List[Dict[str, Any]] = []
    fastag_cycle = ["toll_plaza_car", "npci_server_flow", "dusk_study", "rfid_chip_xray", "toll_plaza_car", "rfid_chip_xray", "dusk_study", "rfid_chip_xray", "npci_server_flow", "npci_server_flow", "dusk_study", "toll_plaza_car", "rfid_chip_xray", "dusk_study"]
    solar_cycle = ["rooftop_solar_house", "npci_server_flow", "dusk_study", "rooftop_solar_house", "npci_server_flow", "dusk_study"]
    default_cycle = ["dusk_study", "npci_server_flow", "deep_space_earth", "dusk_study", "npci_server_flow", "dusk_study"]

    for idx, (env, mood, hide_env, cam, dur, glb, clip, line, prop, prop_only) in enumerate(preset["beats"]):
        if "fastag" in key or "rfid" in key:
            sc_type = fastag_cycle[idx % len(fastag_cycle)]
        elif "solar" in key:
            sc_type = solar_cycle[idx % len(solar_cycle)]
        else:
            sc_type = default_cycle[idx % len(default_cycle)]

        use_3d = sc_type == "dusk_study"
        actors_3d = [{"char": "pip" if idx % 2 == 0 else "maya", "pos": [0.0, 0.0, 0.0], "rot_y": 0.15 if idx % 2 == 0 else -0.15, "clip": clip, "emotion": "surprised" if idx == 0 else "happy"}] if use_3d else []
        vehicles_3d = [{"type": "car", "color": "#38BDF8", "pos": [1.3, 0, -1.1], "rot_y": -0.4}] if (use_3d and "fastag" in key) else []

        scenes.append({
            "id": f"{ep_id}_s{idx+1}",
            "use_3d": use_3d,
            "scene_type": sc_type,
            "env": env,
            "mood": "blocktoon_dusk" if use_3d else mood,
            "hide_env": not use_3d,
            "camera_preset": cam,
            "dur": dur,
            "punch_in": idx in (0, 2, 4),
            "pose": "wave" if clip == "wave" else ("confused" if clip == "confused" else ("point" if prop_only else "idle")),
            "diagram": "",
            "show_char": False,
            "tech_loc": preset["loc"],
            "tech_tag": preset["tag"],
            "sub_config": {"style": "tech_lime", "yRatio": 0.21, "maxWordsPerLine": 3, "sizeRatio": 0.027},
            "actors": actors_3d,
            "vehicles": vehicles_3d,
            "glb_assets": [],
            "story_props": [],
            "dialogue": [{"char": "pip" if idx % 2 == 0 else "maya", "text": line, "at": 0.06}],
            "voice": {"id": "hi-IN-MadhurNeural", "pitch": "+2Hz", "rate": "+8%"},
        })

    return {
        "episode_id": ep_id,
        "title": preset["title"],
        "ribbon": preset.get("ribbon", "HINGLISH TECH"),
        "category": "Hinglish Tech Explainer",
        "preset": "TECHSIMPLIFIED HINGLISH",
        "width": 1080,
        "height": 1920,
        "fps": 24,
        "scenes": scenes,
    }


def render_hinglish_tech_master(topic: str = "sos_112", width: int = 1080, height: int = 1920, fps: int = 24) -> Dict[str, Any]:
    """Renders Hinglish Tech Explainer using lightweight 2D hand-drawn Canvas + -14 LUFS mastering."""
    ep = generate_hinglish_tech_episode(topic)
    lines = [d["text"] for sc in ep["scenes"] for d in sc.get("dialogue", [])]
    record_script(ep["episode_id"], "tech_hinglish", ep["title"], lines)
    mp4 = render_handdrawn_hinglish_episode(ep, width=width, height=height, fps=fps)
    apply_lufs_mastering(mp4)
    board = build_storyboard_sheet(mp4, ANIMATION_WORKSPACE_DIR / f"{ep['episode_id']}_storyboard.jpg")
    cover = build_cover_thumbnail(mp4, ep["title"], ANIMATION_WORKSPACE_DIR / f"{ep['episode_id']}_cover.jpg")
    return {"episode": ep, "mp4_path": str(mp4), "storyboard_path": str(board), "cover_path": str(cover)}
