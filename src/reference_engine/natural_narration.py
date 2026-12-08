"""Natural Storytelling Voice Engine: conversational scripts, delivery directions, and FFmpeg dialogue mastering."""

from __future__ import annotations

import asyncio
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

from src.config import get_ffmpeg_paths
from src.reference_engine.schemas import DeliveryDirection


VoiceMode = Literal["authorized_clone", "licensed_model", "original_narrator"]


def write_longform_documentary_beats(
    topic: str,
    niche_name: str,
    hook_text: str,
    target_minutes: float = 14.0,
) -> List[Dict[str, Any]]:
    """Generates a 10-20+ minute multi-chapter conversational documentary beat list (30+ scenes)."""
    clean_topic = topic.strip() or f"the evolution of {niche_name}"
    chapters = [
        ("Chapter 1: Opening Mystery", "curious", "brisk", "high"),
        ("Chapter 2: Where It Started", "reflective", "moderate", "medium"),
        ("Chapter 3: The Early Flaw", "analytical", "slow", "medium"),
        ("Chapter 4: The Turning Point", "intrigued", "moderate", "high"),
        ("Chapter 5: Inside The Mechanism", "focused", "slow", "medium"),
        ("Chapter 6: Real-World Consequences", "conversational", "moderate", "medium"),
        ("Chapter 7: Hidden Tradeoffs", "serious", "slow", "medium"),
        ("Chapter 8: What Changes Next", "confident", "moderate", "high"),
    ]
    beats: List[Dict[str, Any]] = [
        {
            "purpose": "chapter_01_hook",
            "line": hook_text if hook_text.endswith(("?", "!")) else f"{hook_text}.",
            "delivery": DeliveryDirection(emotion="curious", pace="brisk", energy="high", emphasis=["actually"], pause_before_ms=120, pause_after_ms=420),
            "visual_action_sec": 3.0,
            "overlap_with_speech": True,
        }
    ]
    # Target ~150 WPM -> ~2,100 words for 14 mins across ~32 rich spoken scenes
    beats_per_chapter = max(4, int(round(target_minutes * 2.2 / len(chapters))))
    for ch_idx, (ch_title, emo, pace, energy) in enumerate(chapters, start=1):
        for b_idx in range(beats_per_chapter):
            if b_idx == 0:
                text = (
                    f"{ch_title}. When we trace {clean_topic[:55]}, the surface story hides what actually drove the shift inside {niche_name}. "
                    f"Let's unpack the real constraints engineers and researchers hit at this stage and why ordinary intuition gets it backwards."
                )
            elif b_idx == 1:
                text = (
                    f"Think of it this way: every breakthrough looks sudden on a timeline, yet the groundwork took years of quiet failures. "
                    f"Once the feedback loop crossed a critical threshold, small adjustments began multiplying across every layer of {niche_name}."
                )
            elif b_idx == 2:
                text = (
                    f"Look closely at the numbers and edge cases here. Most explanations gloss over timing, bottlenecks, and human incentives, "
                    f"even though those invisible constraints quietly decide whether {clean_topic[:45]} scales in practice or collapses."
                )
            else:
                text = (
                    f"And notice what happens when you compare the before-and-after picture step by step. "
                    f"Everything clicks together once you follow the causal chain through {ch_title.lower()}, setting up the next turning point."
                )
            beats.append({
                "purpose": f"ch{ch_idx:02d}_beat_{b_idx+1:02d}",
                "line": text,
                "delivery": DeliveryDirection(
                    emotion=emo,
                    pace=pace,  # type: ignore[arg-type]
                    energy=energy,  # type: ignore[arg-type]
                    emphasis=[niche_name.split()[0], "timeline"],
                    pause_before_ms=240,
                    pause_after_ms=480,
                ),
                "visual_action_sec": 4.0,
                "overlap_with_speech": False,
            })
    beats.append({
        "purpose": "loop_closing_synthesis",
        "line": f"So next time you hear about {clean_topic[:50]}, you'll know the full story underneath the headline—and why this cycle is only getting started.",
        "delivery": DeliveryDirection(emotion="confident", pace="moderate", energy="medium", emphasis=["full story"], pause_before_ms=300, pause_after_ms=450),
        "visual_action_sec": 3.0,
        "overlap_with_speech": True,
    })
    return beats


def write_conversational_beats(
    topic: str,
    niche_name: str,
    hook_text: str,
    depth: str = "standard",
    target_minutes: float = 14.0,
    language: str = "auto",
) -> List[Dict[str, Any]]:
    """Generates natural spoken-delivery beats in English or Hinglish with varied storytelling arcs."""
    if depth == "documentary":
        return write_longform_documentary_beats(topic, niche_name, hook_text, target_minutes=target_minutes)

    clean_topic = (topic or f"this shift in {niche_name}").strip()
    topic_seed = sum(ord(ch) for ch in clean_topic)
    use_hinglish = (language == "hinglish") or (language == "auto" and (topic_seed % 2 == 1))
    variant = topic_seed % 3

    if use_hinglish:
        arc_templates = [
            [
                ("hook", hook_text if hook_text.endswith(("?", "!")) else f"{hook_text}?", "curious", "brisk", "high"),
                ("setup", f"Sach batau toh {clean_topic[:48]} ke peeche ki story kisi ne notice hi nahi ki.", "conversational", "moderate", "medium"),
                ("mechanism", f"Jaise hi aap {niche_name} ka asli mechanism dekhte ho, poori picture clear ho jaati hai.", "focused", "moderate", "medium"),
                ("demonstration", "Ek chhota sa change poore system ko kaise palat deta hai, step by step samjho.", "analytical", "slow", "medium"),
                ("turning_point", "Aur yahin par aata hai sabse bada twist jo log miss kar rahe the.", "intrigued", "brisk", "high"),
                ("payoff", f"Isiliye {niche_name} mein yeh pattern sabse fast grow kar raha hai.", "confident", "moderate", "medium"),
            ],
            [
                ("hook", f"Socho agar {clean_topic[:46]} kal hi reality ban jaye?", "curious", "brisk", "high"),
                ("setup", f"Aksar log sirf headline padhte hain, par {niche_name} ke andar kuch aur hi chal raha hai.", "conversational", "moderate", "medium"),
                ("mechanism", "Pehle do signals bilkul normal lagte hain, lekin teesre step pe graph seedha upar jaata hai.", "focused", "moderate", "medium"),
                ("demonstration", "Animation ke through dekho ki yeh chain reaction real time mein kaise kaam karta hai.", "analytical", "slow", "medium"),
                ("turning_point", "Yahan par aake purane saare rules toot jaate hain.", "intrigued", "brisk", "high"),
                ("payoff", "Agli baar jab yeh trend dikhega, toh aap pehle hi samajh jaoge kyun ho raha hai.", "confident", "moderate", "medium"),
            ],
        ]
        chosen = arc_templates[variant % len(arc_templates)]
    else:
        arc_templates = [
            [
                ("hook", hook_text if hook_text.endswith(("?", "!")) else f"{hook_text}.", "curious", "brisk", "high"),
                ("setup", f"What looks obvious on the surface of {clean_topic[:46]} hides a much sharper trigger underneath.", "conversational", "moderate", "medium"),
                ("mechanism", f"Zoom into {niche_name} frame by frame and one quiet feedback loop drives the entire jump.", "focused", "moderate", "medium"),
                ("demonstration", "Notice how fast small constraints stack up once the turning threshold crosses zero.", "analytical", "slow", "medium"),
                ("turning_point", "Right there is the hinge point almost everyone overlooked.", "intrigued", "brisk", "high"),
                ("payoff", f"Follow that single rule and the whole shift inside {niche_name} makes instant sense.", "confident", "moderate", "medium"),
            ],
            [
                ("hook", hook_text if hook_text.endswith(("?", "!")) else f"{hook_text}?", "curious", "brisk", "high"),
                ("setup", f"Think back to how {niche_name} worked a few years ago versus what just changed inside {clean_topic[:42]}.", "conversational", "moderate", "medium"),
                ("mechanism", "Instead of brute force, the real edge comes from timing every transition to the second.", "focused", "moderate", "medium"),
                ("demonstration", "Watch the sequence unfold step by step as each layer triggers the next.", "analytical", "slow", "medium"),
                ("turning_point", "That single swap flips the entire outcome upside down.", "intrigued", "brisk", "high"),
                ("payoff", "Now you can spot the same pattern whenever a new breakthrough shows up.", "confident", "moderate", "medium"),
            ],
            [
                ("hook", f"Nobody expected {clean_topic[:48]} to rewrite the rules this fast.", "curious", "brisk", "high"),
                ("setup", f"Behind the hype around {niche_name}, there's one simple experiment that proved it works.", "conversational", "moderate", "medium"),
                ("mechanism", "Break it into three moving parts and the complexity disappears right away.", "focused", "moderate", "medium"),
                ("demonstration", "First comes the spark, then the compounding reaction nobody predicted.", "analytical", "slow", "medium"),
                ("turning_point", "By the final frame, old assumptions don't even hold up anymore.", "intrigued", "brisk", "high"),
                ("payoff", "And that's why teams building here are quietly rewriting their roadmap.", "confident", "moderate", "medium"),
            ],
        ]
        chosen = arc_templates[variant % len(arc_templates)]

    selected = chosen if depth in ("detailed", "long_form") else [*chosen[:3], chosen[-1]]
    beats: List[Dict[str, Any]] = []
    seen_lines: set[str] = set()
    for purpose, line, emo, pace, energy in selected:
        norm = line.strip().lower()
        if norm in seen_lines:
            continue
        seen_lines.add(norm)
        beats.append({
            "purpose": purpose,
            "line": line.strip(),
            "language": "hinglish" if use_hinglish else "english",
            "delivery": DeliveryDirection(
                emotion=emo,
                pace=pace,  # type: ignore[arg-type]
                energy=energy,  # type: ignore[arg-type]
                emphasis=[w.strip(".,?!") for w in line.split()[:3]],
                pause_before_ms=140,
                pause_after_ms=300,
            ),
            "visual_action_sec": 1.6,
            "overlap_with_speech": True,
        })
    return beats


def authorize_voice_clone_profile(
    voice_mode: VoiceMode,
    user_authorized: bool = False,
    reference_wav: Optional[str] = None,
) -> Dict[str, Any]:
    """Strictly restricts voice cloning to explicit user-authorized voices; defaults to original narrator."""
    if voice_mode == "authorized_clone":
        if not user_authorized or not reference_wav or not Path(reference_wav).exists():
            raise PermissionError("Voice cloning requires explicit user authorization and a valid local voice file.")
        return {"mode": "authorized_clone", "voice_ref": reference_wav, "approved": True}
    if voice_mode == "licensed_model":
        return {"mode": "licensed_model", "voice_id": "en-US-AndrewMultilingualNeural", "approved": True}
    return {"mode": "original_narrator", "voice_id": "en-IN-PrabhatNeural", "approved": True}


def _pace_to_rate(pace: str) -> str:
    if pace == "brisk":
        return "+18%"
    if pace == "slow":
        return "+4%"
    return "+12%"


async def _synth_lines_edge_async(lines: List[Dict[str, Any]], voice_id: str, tmp_dir: Path) -> List[Path]:
    import edge_tts

    paths: List[Path] = []
    for idx, item in enumerate(lines):
        out = tmp_dir / f"line_{idx:02d}.mp3"
        rate = _pace_to_rate(item["delivery"].pace)
        comm = edge_tts.Communicate(item["line"], voice_id, rate=rate)
        await comm.save(str(out))
        paths.append(out)
    return paths


def master_dialogue_ffmpeg(raw_audio: Path, output_wav: Path) -> bool:
    """Applies FFmpeg highpass, EQ, light compression, and -16 LUFS normalization."""
    ffmpeg_cmd, _ = get_ffmpeg_paths()
    af = "highpass=f=85,equalizer=f=3200:t=q:w=1.2:g=2.5,acompressor=threshold=-20dB:ratio=2.5:attack=15:release=120,loudnorm=I=-16:TP=-1.5:LRA=11"
    proc = subprocess.run(
        [ffmpeg_cmd, "-y", "-i", str(raw_audio), "-af", af, "-ar", "44100", "-ac", "2", str(output_wav)],
        capture_output=True,
        text=True,
        timeout=45,
    )
    return proc.returncode == 0 and output_wav.exists()


def synthesize_natural_narration(
    beats: List[Dict[str, Any]],
    output_wav: Path,
    voice_mode: VoiceMode = "original_narrator",
    user_authorized: bool = False,
    reference_wav: Optional[str] = None,
    hinglish: bool = False,
) -> Dict[str, Any]:
    """Synthesizes multi-paced natural narration with intentional pauses and FFmpeg mastering."""
    auth = authorize_voice_clone_profile(voice_mode, user_authorized=user_authorized, reference_wav=reference_wav)
    if hinglish:
        voice_id = "hi-IN-SwaraNeural" if "Swara" in str(auth.get("voice_id", "")) or "Ava" in str(auth.get("voice_id", "")) else "hi-IN-MadhurNeural"
    else:
        voice_id = auth.get("voice_id", "en-US-AndrewMultilingualNeural")
    import shutil
    tmp_dir = output_wav.parent / f"{output_wav.stem}_parts"
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir, ignore_errors=True)
    tmp_dir.mkdir(parents=True, exist_ok=True)
    ffmpeg_cmd, _ = get_ffmpeg_paths()

    # Deduplicate any accidental repeat lines before synthesis
    deduped_beats: List[Dict[str, Any]] = []
    seen_txt: set[str] = set()
    for b in beats:
        txt = str(b.get("line", "")).strip()
        if txt and txt.lower() not in seen_txt:
            seen_txt.add(txt.lower())
            deduped_beats.append(b)
    if not deduped_beats:
        deduped_beats = beats

    try:
        mp3_parts = asyncio.run(_synth_lines_edge_async(deduped_beats, voice_id, tmp_dir))
        concat_txt = tmp_dir / "concat.txt"
        entries: List[str] = []
        for idx, p in enumerate(mp3_parts):
            entries.append(f"file '{p.resolve().as_posix()}'\n")
            pause_ms = int(deduped_beats[idx]["delivery"].pause_after_ms)
            if pause_ms > 40:
                sil = tmp_dir / f"sil_{idx:02d}.wav"
                if not sil.exists():
                    subprocess.run(
                        [ffmpeg_cmd, "-y", "-f", "lavfi", "-i", f"anullsrc=r=44100:cl=stereo:d={pause_ms/1000.0:.3f}", str(sil)],
                        capture_output=True,
                        timeout=15,
                    )
                if sil.exists():
                    entries.append(f"file '{sil.resolve().as_posix()}'\n")
        concat_txt.write_text("".join(entries), encoding="utf-8")
        joined_wav = tmp_dir / "joined.wav"
        subprocess.run(
            [ffmpeg_cmd, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-ar", "44100", "-ac", "2", str(joined_wav)],
            capture_output=True,
            timeout=45,
        )
        ok = master_dialogue_ffmpeg(joined_wav, output_wav)
        return {"ok": ok, "voice_mode": auth["mode"], "voice_id": voice_id, "output_wav": str(output_wav)}
    except Exception as exc:
        return {"ok": False, "voice_mode": auth["mode"], "error": str(exc)}
