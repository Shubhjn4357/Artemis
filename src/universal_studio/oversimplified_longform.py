"""
10-Minute OverSimplified-Style 16:9 Science Video Pipeline.
1. Generates & locks a complete 8-Part (~10 min) Science Storyboard first (`storyboard.json`).
2. Renders each part (`part_01.mp4` .. `part_08.mp4`) independently with `oversimplified_canvas.html`
   and 12-voice EN/HI `[emotion]`-tagged Edge-TTS narration.
3. Stitches all parts via FFmpeg `concat` + `-14 LUFS` loudness mastering.
"""

from __future__ import annotations

import asyncio
import base64
import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List

import numpy as np
import soundfile as sf
from PIL import Image
from playwright.sync_api import sync_playwright

from src.animation_studio.handdrawn_renderer import _tts_pcm
from src.config import FFMPEG_BIN, OUTPUT_DIR, WORKSPACE_DIR
from src.universal_studio.emotion_voice_library import (
    compute_voice_prosody,
    parse_emotion_script,
    pick_random_voice,
)

OS_CANVAS_HTML = (
    Path(__file__).resolve().parents[1]
    / "animation_studio"
    / "hybrid_renderer"
    / "oversimplified_canvas.html"
)


def build_10min_science_storyboard(
    episode_id: str,
    title: str,
    language: str = "hinglish",
    target_total_sec: int = 600,
) -> Dict[str, Any]:
    """Build a consistent 8-part (~10 min = 600s) OverSimplified-style Science storyboard."""
    chapters = [
        ("Part 1: The Weirdest Mystery", "stage_crowd", "proton", "maya", "QUANTUM?!", [
            ("proton", "Wait — kya ek atom ek hi time pe do alag jagah ho sakta hai?[shock]", "stage_crowd"),
            ("maya", "No way! Physics ke rules tod rahe ho kya?[angry]", "lab_gag"),
            ("proton", "Trust me Maya, quantum world mein rules bilkul ulte hain![curious]", "map_diagram"),
            ("maya", "That's illegal![shock]", "lab_gag"),
            ("proton", "Tell that to the electron — abhi dekho kaise![excited]", "action_blast"),
        ]),
        ("Part 2: Classical Bits vs Qubits", "map_diagram", "maya", "proton", "0 AND 1", [
            ("proton", "Normal computer sirf zero ya one samajhta hai, jaise ek light switch.[neutral]", "lab_gag"),
            ("maya", "Boring! Phir qubit kya karta hai?[curious]", "stage_crowd"),
            ("proton", "Qubit superposition mein zero aur one dono ek saath hold karta hai![excited]", "map_diagram"),
            ("bob", "Wait — dono ek saath?! Mera dimaag ghoom gaya![shock]", "lab_gag"),
            ("proton", "Aur jab 300 qubits milte hain, combinations poore universe ke atoms se zyada hote hain![heroic]", "action_blast"),
        ]),
        ("Part 3: The Double Slit Shock", "action_blast", "proton", "bob", "WAVE = PARTICLE", [
            ("proton", "Scientists ne electrons ko do slits se fire kiya![curious]", "action_blast"),
            ("bob", "Easy, do lines banengi![happy]", "lab_gag"),
            ("proton", "Galat! Unhone interference wave pattern bana diya![shock]", "map_diagram"),
            ("maya", "Camera lagao! Pakdo inhe![angry]", "stage_crowd"),
            ("proton", "Jaise hi camera lagaya... electrons ne behave karna hi badal diya![fear]", "lab_gag"),
        ]),
        ("Part 4: Spooky Entanglement", "map_diagram", "bob", "maya", "FASTER THAN LIGHT?", [
            ("proton", "Do entangled particles universe ke opposite corners mein rakh do.[curious]", "map_diagram"),
            ("maya", "Okay, ab ek ko spin karo![excited]", "action_blast"),
            ("proton", "Doosra bina kisi signal ke turant react karta hai![shock]", "map_diagram"),
            ("bob", "Einstein ne kaha tha yeh spooky hai![confused]", "lab_gag"),
            ("proton", "Par experiments ne har baar prove kiya — entanglement 100% real hai![heroic]", "stage_crowd"),
        ]),
        ("Part 5: Why Scaling Is Brutal", "lab_gag", "proton", "bob", "-273°C COOLING", [
            ("bob", "Toh phone mein quantum chip kyun nahi daal dete?[curious]", "lab_gag"),
            ("proton", "Kyunki ek chhoti si heat wave poore quantum state ko tod deti hai![angry]", "action_blast"),
            ("maya", "Isliye inhe outer space se bhi zyada thanda rakha jaata hai![shock]", "lab_gag"),
            ("bob", "Dude... uncool! Literally minus 273 degree Celsius![cry]", "stage_crowd"),
        ]),
        ("Part 6: Cracking Encryption", "stage_crowd", "maya", "proton", "MOLECULE SIM", [
            ("proton", "Classical supercomputer ko ek protein simulate karne mein saalon lagte hain.[sad]", "lab_gag"),
            ("maya", "Aur quantum computer?[curious]", "stage_crowd"),
            ("proton", "Woh atoms ke behavior ko minutes mein model karke nayi medicines dhoondh sakta hai![heroic]", "action_blast"),
            ("bob", "Matlab passwords bhi khatre mein hain?[fear]", "lab_gag"),
            ("proton", "Bilkul! Isliye duniya post-quantum encryption bana rahi hai![excited]", "map_diagram"),
        ]),
        ("Part 7: Black Holes & Space", "map_diagram", "proton", "maya", "HAWKING RADIATION", [
            ("proton", "Stephen Hawking ne dikhaya ki black holes bhi hamesha ke liye nahi rehte.[curious]", "map_diagram"),
            ("maya", "Wait — black hole evaporate kaise ho sakta hai?[shock]", "lab_gag"),
            ("proton", "Event horizon par quantum fluctuations energy leak karti hain![excited]", "action_blast"),
            ("bob", "Space aur quantum mechanics yahin aa kar takraate hain![heroic]", "stage_crowd"),
        ]),
        ("Part 8: The Next 30 Years", "stage_crowd", "maya", "proton", "FUTURE READY", [
            ("proton", "Agle tees saal mein quantum sensors aur AI milkar poori science badal denge![excited]", "stage_crowd"),
            ("maya", "Aur tumhe kaunsa science mystery agle 10-min episode mein chahiye?[curious]", "lab_gag"),
            ("bob", "Comment mein batao aur channel subscribe zaroor karna![happy]", "stage_crowd"),
        ]),
    ]

    parts: List[Dict[str, Any]] = []
    for p_idx, (chap_title, default_set, actor, sidekick, callout, dialogue_beats) in enumerate(chapters, start=1):
        voice_a = pick_random_voice(language, "male")
        voice_b = pick_random_voice(language, "female")
        scenes: List[Dict[str, Any]] = [{
            "id": f"p{p_idx:02d}_s01",
            "dur": 2.2,
            "set_type": "chapter_card",
            "chapter_title": chap_title,
            "callout": callout,
            "actor": actor,
            "sidekick": None,
            "narration": f"{chap_title}.[heroic]",
            "voice": voice_a,
            "comedic_zoom": False,
        }]
        for b_idx, (spk, line_txt, set_override) in enumerate(dialogue_beats, start=2):
            scenes.append({
                "id": f"p{p_idx:02d}_s{b_idx:02d}",
                "dur": 0.0,  # Driven tightly by TTS speech length + 0.14s (zero dead air!)
                "set_type": set_override or default_set,
                "chapter_title": chap_title,
                "callout": callout,
                "actor": spk,
                "sidekick": sidekick if spk != sidekick else actor,
                "narration": line_txt,
                "voice": voice_b if spk == "maya" else voice_a,
                "comedic_zoom": "[shock]" in line_txt or "[angry]" in line_txt,
            })
        parts.append({"part_num": p_idx, "chapter_title": chap_title, "scenes": scenes})

    return {
        "episode_id": episode_id,
        "title": title,
        "style": "oversimplified_16_9_science",
        "resolution": {"width": 1280, "height": 720},
        "fps": 24,
        "target_total_sec": target_total_sec,
        "parts": parts,
    }


def render_single_part(part: Dict[str, Any], parts_dir: Path, width: int = 1280, height: int = 720, fps: int = 24) -> Path:
    """Render one modular part MP4 cleanly via Edge-TTS + Playwright Canvas + FFmpeg."""
    p_num = part["part_num"]
    out_mp4 = parts_dir / f"part_{p_num:02d}.mp4"
    wav_path = parts_dir / f"part_{p_num:02d}.wav"
    if out_mp4.exists() and out_mp4.stat().st_size > 100_000:
        return out_mp4

    SR = 24000
    mix = np.zeros((SR * 10, 2), dtype=np.float32)
    cursor = 0.0
    prepared_scenes: List[Dict[str, Any]] = []

    for sc in part["scenes"]:
        clean_txt, emo_key, emo_spec = parse_emotion_script(sc["narration"])
        v_prosody = compute_voice_prosody(sc["voice"], emo_spec)
        pcm = asyncio.run(_tts_pcm(clean_txt, v_prosody["id"], v_prosody["pitch"], v_prosody["rate"]))
        ldur = len(pcm) / float(SR)
        dur = max(float(sc.get("dur", 0.0)), ldur + 0.14)
        i0 = int((cursor + 0.05) * SR)
        if i0 + len(pcm) + SR > len(mix):
            mix = np.vstack([mix, np.zeros((i0 + len(pcm) + SR - len(mix), 2), dtype=np.float32)])
        mix[i0 : i0 + len(pcm)] += pcm * 1.15
        prepared_scenes.append({
            **sc,
            "dur": dur,
            "ldur": ldur,
            "emotion": emo_key,
            "caption": clean_txt[:78] + ("..." if len(clean_txt) > 78 else ""),
        })
        cursor += dur

    # Add subtle 110 BPM background pulse bed (-25 dB) so there is zero dead silence
    total_samples = max(1, int(cursor * SR))
    t_arr = np.arange(total_samples, dtype=np.float32) / float(SR)
    beat_env = np.exp(-((t_arr % (60.0 / 110.0)) * 7.5))
    pad = (np.sin(2 * np.pi * 220.0 * t_arr) * 0.015 + np.sin(2 * np.pi * 330.0 * t_arr) * 0.01) * beat_env
    mix[:total_samples, 0] += pad
    mix[:total_samples, 1] += pad
    sf.write(str(wav_path), np.clip(mix[:total_samples], -0.95, 0.95), SR, subtype="PCM_16")

    proc = subprocess.Popen(
        [
            str(FFMPEG_BIN), "-y", "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
            "-i", str(wav_path), "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-r", str(fps),
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", str(out_mp4),
        ],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        pg = b.new_page(viewport={"width": width, "height": height})
        pg.goto(OS_CANVAS_HTML.resolve().as_uri())
        try:
            for sc in prepared_scenes:
                n_frames = max(1, int(round(sc["dur"] * fps)))
                for f_idx in range(n_frames):
                    lt = f_idx / float(fps)
                    sc["talking"] = 0.15 <= lt <= (0.15 + sc["ldur"])
                    durl = pg.evaluate("([s, t]) => window.renderAt(s, t)", [sc, lt])
                    proc.stdin.write(base64.b64decode(durl.split(",", 1)[1]))
        finally:
            b.close()
            if proc.stdin:
                proc.stdin.close()
            proc.wait()
            wav_path.unlink(missing_ok=True)
    return out_mp4


def stitch_and_master_parts(part_paths: List[Path], final_mp4: Path) -> Path:
    """Concatenate all rendered parts seamlessly and master to -14 LUFS."""
    final_mp4.parent.mkdir(parents=True, exist_ok=True)
    list_file = final_mp4.with_suffix(".concat.txt")
    list_file.write_text("\n".join(f"file '{p.resolve().as_posix()}'" for p in part_paths), encoding="utf-8")
    raw_cat = final_mp4.with_suffix(".rawcat.mp4")

    subprocess.run(
        [str(FFMPEG_BIN), "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c", "copy", str(raw_cat)],
        capture_output=True, check=True,
    )
    subprocess.run(
        [
            str(FFMPEG_BIN), "-y", "-i", str(raw_cat),
            "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", str(final_mp4),
        ],
        capture_output=True, check=True,
    )
    list_file.unlink(missing_ok=True)
    raw_cat.unlink(missing_ok=True)
    return final_mp4


def produce_10min_oversimplified_science(
    episode_id: str = "os_science_quantum_01",
    title: str = "Quantum Physics & Reality Explained (OverSimplified Style)",
    language: str = "hinglish",
) -> Dict[str, Any]:
    """Full Storyboard -> Part-by-Part Render -> Stitch -> Storyboard Sheet pipeline."""
    proj_dir = WORKSPACE_DIR / "longform_projects" / episode_id
    parts_dir = proj_dir / "parts"
    parts_dir.mkdir(parents=True, exist_ok=True)

    # 1. Storyboard First
    sb_path = proj_dir / "storyboard.json"
    if sb_path.exists():
        sb = json.loads(sb_path.read_text(encoding="utf-8"))
    else:
        sb = build_10min_science_storyboard(episode_id, title, language=language)
        sb_path.write_text(json.dumps(sb, indent=2), encoding="utf-8")

    # 2. Render Parts 1..8
    part_mp4s: List[Path] = []
    for part in sb["parts"]:
        mp4 = render_single_part(part, parts_dir)
        part_mp4s.append(mp4)
        print(f"[OverSimplified 10m] Rendered {mp4.name} ({round(mp4.stat().st_size/(1024*1024), 2)} MB)", flush=True)

    # 3. Stitch & -14 LUFS Master
    final_mp4 = OUTPUT_DIR / "longform" / f"{episode_id}_10min.mp4"
    stitch_and_master_parts(part_mp4s, final_mp4)

    # 4. Extract 8-part visual storyboard sheet
    thumbs: List[Image.Image] = []
    for i, pmp4 in enumerate(part_mp4s):
        t_img = parts_dir / f"thumb_{i+1:02d}.jpg"
        subprocess.run([str(FFMPEG_BIN), "-y", "-ss", "5.0", "-i", str(pmp4), "-frames:v", "1", str(t_img)], capture_output=True)
        if t_img.exists():
            thumbs.append(Image.open(t_img).resize((320, 180)))
    sheet_path = proj_dir / f"{episode_id}_storyboard.jpg"
    if thumbs:
        grid = Image.new("RGB", (320 * 4, 180 * 2))
        for idx, im in enumerate(thumbs[:8]):
            grid.paste(im, ((idx % 4) * 320, (idx // 4) * 180))
        grid.save(sheet_path, quality=90)

    return {"episode_id": episode_id, "storyboard_path": str(sb_path), "final_mp4": str(final_mp4), "sheet_path": str(sheet_path)}


if __name__ == "__main__":
    res = produce_10min_oversimplified_science()
    print("LONGFORM_DONE:", json.dumps(res, indent=2))
