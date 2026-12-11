"""Semantic Story Intent Parser, Concept Truth Validator & Anti-Confusion Guard."""

from __future__ import annotations

import re
from typing import Dict, List, Tuple

from src.video_engine.schemas import ConceptTruth, StoryIntent

BANNED_TEMPLATE_PHRASES: Tuple[str, ...] = (
    "what actually happens in the first",
    "but how would that look",
    "and then it hits me",
    "pattern sabse fast",
    "kal hi gayab ho jaye",
    "unexpected twist nobody plans for",
    "everyone imagines the movie version",
    "recent coverage:",
    " - bbc",
    " - britannica",
    "pros, cons, debate, arguments",
    "isiliye jitna simple dikhta hai",
    "that is why",
    "stage 2:",
    "stage 3:",
)

_CONCEPT_TRUTHS: Dict[str, ConceptTruth] = {
    "invisibility": ConceptTruth(
        concept_key="invisibility",
        definition="Optical invisibility: light bends or passes cleanly around the protagonist so their body casts no opaque image and cannot be seen by others or mirrors.",
        hypothetical_rules=[
            "Nobody else can see the protagonist's body, face, or reflection in a mirror.",
            "The protagonist still has physical mass: footsteps sound, doors swing, objects bumped still move or fall.",
            "Voice and breath remain audible, creating social shock when speaking while unseen.",
            "Rain, dust, or spilled paint can briefly outline their silhouette in space.",
        ],
        forbidden_confusions=[
            "x-ray vision",
            "xray vision",
            "see through walls",
            "seeing through walls",
            "look through walls",
            "night vision",
            "wear a mask",
            "wearing a mask",
            "only invisible in reflections",
            "shape shift",
        ],
        visual_mechanisms=[
            "mirror reflection missing while apartment room remains solid",
            "waving hand in front of commuter who does not react",
            "coffee cup lifted in mid-air startling bystander",
            "footsteps appearing on rainy sidewalk with faint translucent outline",
        ],
    ),
    "teleportation": ConceptTruth(
        concept_key="teleportation",
        definition="Instantaneous spatial relocation from location A to location B without traversing the space between them.",
        hypothetical_rules=[
            "Displacement happens instantaneously between origin and destination.",
            "Air rushes into the empty vacuum left behind (acoustic snap) and air at destination must displace.",
            "Momentum or orientation must remain consistent across jumps.",
        ],
        forbidden_confusions=[
            "super speed",
            "running fast",
            "sprinting through streets",
            "flying through clouds",
        ],
        visual_mechanisms=[
            "protagonist vanishes from desk and lands mid-stride in sunlit plaza",
            "papers flutter inward into vacated chair from air displacement",
        ],
    ),
    "time_stopping": ConceptTruth(
        concept_key="time_stopping",
        definition="Everything else in the universe freezes cleanly at a single instant while the protagonist keeps moving in real time.",
        hypothetical_rules=[
            "Clocks, falling raindrops, and bystanders freeze mid-motion.",
            "Air resistance and light photons pose real physical edge cases around the protagonist.",
            "Moving objects still obeys forces when restarted.",
        ],
        forbidden_confusions=[
            "time travel",
            "visiting the past",
            "going to the future",
            "dinosaur era",
            "future skyline",
        ],
        visual_mechanisms=[
            "spilled water drops frozen in mid-air while protagonist walks past cafe tables",
            "protagonist gently catches a mid-fall ceramic cup before resuming time",
        ],
    ),
    "mind_reading": ConceptTruth(
        concept_key="mind_reading",
        definition="Perceiving unspoken internal thoughts and emotions of nearby people without controlling them.",
        hypothetical_rules=[
            "Protagonist hears private thoughts in crowded rooms (information overload).",
            "Does NOT let the protagonist force or puppet other people's choices.",
        ],
        forbidden_confusions=[
            "mind control",
            "hypnotize",
            "forcing people to obey",
            "telekinesis",
        ],
        visual_mechanisms=[
            "quiet train car overwhelmed by overlapping unspoken thought cues",
            "protagonist hearing polite smile vs real anxious thought of colleague",
        ],
    ),
    "flying": ConceptTruth(
        concept_key="flying",
        definition="Sustained self-propelled lift and directional flight through air independent of ground support.",
        hypothetical_rules=[
            "Protagonist generates upward lift at will rather than merely gliding or falling slowly.",
            "High altitude introduces wind shear, freezing temperatures, and thin air.",
        ],
        forbidden_confusions=[
            "falling slowly",
            "parachuting",
            "gliding downward only",
        ],
        visual_mechanisms=[
            "protagonist's sneakers lift cleanly off rooftop asphalt against evening breeze",
            "jacket whips in cold upper wind as city lights shrink far below",
        ],
    ),
    "cloning": ConceptTruth(
        concept_key="cloning",
        definition="Creating autonomous physical duplicates of the same protagonist sharing original appearance.",
        hypothetical_rules=[
            "Each duplicate has identical physical appearance and independent movement.",
            "Coordination, food, sleep, and identity conflict multiply quickly.",
        ],
        forbidden_confusions=[
            "shape shifting",
            "transforming into animals",
            "disguising as other people",
        ],
        visual_mechanisms=[
            "two identical protagonists arguing at kitchen table over one coffee mug",
            "five duplicates crowding hallway each claiming original priority",
        ],
    ),
    "zero_gravity": ConceptTruth(
        concept_key="zero_gravity",
        definition="Loss of gravitational pull on Earth: unbound objects, water, people, and air drift freely outward.",
        hypothetical_rules=[
            "Unanchored cups, furniture, water, and people float upward smoothly.",
            "Without gravity holding the atmosphere, outdoor air pressure begins escaping upward.",
        ],
        forbidden_confusions=["underwater swimming", "invisibility"],
        visual_mechanisms=[
            "coffee detaches from mug as spherical globule inside kitchen",
            "chairs and books rise toward ceiling before protagonist grabs doorframe",
        ],
    ),
    "underwater_breathing": ConceptTruth(
        concept_key="underwater_breathing",
        definition="Extracting dissolved oxygen directly from water like aquatic biology while enduring underwater pressure and cold.",
        hypothetical_rules=[
            "Protagonist inhales water comfortably without scuba tank, but crushing hydrostatic pressure and cold still govern deep dives.",
        ],
        forbidden_confusions=["holding breath", "submarine suit only"],
        visual_mechanisms=[
            "protagonist exhales calm stream beneath sunlit surface beside schooling fish",
            "diving deeper into cool blue twilight as water pressure compresses wrist watch",
        ],
    ),
    "black_hole": ConceptTruth(
        concept_key="black_hole",
        definition="Falling across an event horizon where spacetime curvature traps light, stretches matter tidally, and warps external time.",
        hypothetical_rules=[
            "Event horizon marks the one-way escape boundary.",
            "Tidal stretching pulls along radial gradient; outside clocks accelerate dramatically relative to traveler.",
        ],
        forbidden_confusions=["wormhole portal to candy land", "invisibility"],
        visual_mechanisms=[
            "distorted photon ring warping background starfield around dark horizon sphere",
            "astronaut watch ticking seconds while distant mission telemetry ages decades",
        ],
    ),
    "time_travel": ConceptTruth(
        concept_key="time_travel",
        definition="Moving across eras (past or future) with causal paradoxes and irreversible timeline ripple effects.",
        hypothetical_rules=[
            "A small action in another era alters downstream present history.",
            "Device or portal anchors transition between distinct period environments.",
        ],
        forbidden_confusions=["simply pausing clocks in place", "teleporting across street"],
        visual_mechanisms=[
            "protagonist activates brass wrist chronometer as modern lab morphs into 1920s workshop",
            "returning to slightly altered present hallway where one photo changed",
        ],
    ),
}


def strip_prompt_wrappers(prompt: str) -> str:
    """Extracts the clean narrative premise without command boilerplate or duration tails."""
    txt = re.sub(r"\s+", " ", (prompt or "").strip())
    txt = re.sub(
        r"^(?:create|make|build|generate|write|explain)\s+(?:a|an|me)?\s*"
        r"(?:realistic|cinematic|3d|2d|animated|short|educational|hinglish|english|hindi|\d+[- ]?(?:sec|second|min|minute)s?|\s)+"
        r"(?:movie|video|film|story|documentary|reel|short|explainer|animation)?\s*(?:about|on|of)?\s*",
        "",
        txt,
        flags=re.I,
    )
    txt = re.sub(
        r"\.\s*(?:show one consistent|make it feel like|use a deeper|include captions|keep visuals).*$",
        "",
        txt,
        flags=re.I,
    )
    # Separate a story premise from production-only instructions. UI prompts
    # often append render settings after the narrative; feeding that tail into
    # the story generator makes it echo those settings as dialogue.
    txt = re.split(
        r"\b(?:use concrete actions|use a stylized|make it a \d+[- ]?(?:second|sec)|"
        r"make it a vertical|include (?:synchronized )?(?:narration|captions)|"
        r"synchronized narration and captions|never imply that|do not imply that|"
        r"keep the (?:same|character)|ensure (?:the )?(?:captions|subtitles)|"
        r"with (?:a )?cinematic camera|cinematic camera moves)\b",
        txt,
        maxsplit=1,
        flags=re.I,
    )[0]
    txt = re.sub(r"\bin\s+\d+\s*(?:sec|second|seconds|min|minute|minutes)\b", "", txt, flags=re.I).strip(" .,:;-")
    return txt or (prompt or "An unexpected turning point").strip()[:90]


def detect_concept_key(prompt: str) -> str:
    low = (prompt or "").lower()
    if any(k in low for k in ("headphone", "earbud", "smartwatch", "product ad", "advertisement", "commercial", "sneaker")):
        return "product_ad"
    if any(k in low for k in ("invisib", "unseen", "gayab", "adrishya")):
        return "invisibility"
    if any(k in low for k in ("teleport", "blink anywhere", "instant travel")):
        return "teleportation"
    if any(k in low for k in ("time stop", "freeze time", "stopped time", "stop time")):
        return "time_stopping"
    if any(k in low for k in ("time travel", "travel back in time", "time machine")):
        return "time_travel"
    if any(k in low for k in ("read mind", "mind reading", "hear thoughts")):
        return "mind_reading"
    if any(k in low for k in ("gravity stop", "no gravity", "zero gravity", "gravity disappeared")):
        return "zero_gravity"
    if any(k in low for k in ("breathe underwater", "gills", "underwater")):
        return "underwater_breathing"
    if "black hole" in low or "event horizon" in low:
        return "black_hole"
    if any(k in low for k in ("could fly", "if i fly", "ability to fly", "human flight")):
        return "flying"
    if any(k in low for k in ("clone myself", "cloning", "duplicates of myself")):
        return "cloning"
    return "general_story" if any(k in low for k in ("what if", "story", "protagonist", "character", "movie", "3d")) else "visual_explainer"


def parse_story_intent(
    prompt: str,
    style_id: str = "realistic_3d_animation",
    language: str = "English",
    duration_sec: float = 36.0,
    aspect_ratio: str = "16:9",
) -> StoryIntent:
    low = (prompt or "").lower()
    clean = strip_prompt_wrappers(prompt)
    concept = detect_concept_key(prompt)

    is_character = (
        concept in _CONCEPT_TRUTHS
        or any(
            k in low
            for k in (
                "what if",
                "protagonist",
                "character",
                "movie",
                "story",
                "3d",
                "animated",
                "i became",
                "i had",
                "if humans",
                "person discovering",
            )
        )
        or style_id in ("realistic_3d_animation", "stylized_3d_cartoon", "paper_billions_comedy", "anime_sakuga_2d", "pixar_3d")
    )

    if "what if" in low or concept in _CONCEPT_TRUTHS:
        fmt = "what_if_narrative"
    elif "documentary" in low or "history" in style_id:
        fmt = "historical_doc"
    elif is_character:
        fmt = "cinematic_story"
    else:
        fmt = "explainer"

    subject = (
        "one persistent human protagonist"
        if is_character
        else f"visual system explaining {clean[:50]}"
    )

    return StoryIntent(
        raw_prompt=prompt,
        clean_topic=clean,
        subject=subject,
        core_concept=concept,
        story_format=fmt,  # type: ignore[arg-type]
        production_mode="character_driven_story" if is_character else "visual_explainer",
        visual_style=style_id or "realistic_3d_animation",
        language=language or "English",
        camera_style="cinematic_film_direction" if is_character else "diagrammatic_motion_direction",
        aspect_ratio=aspect_ratio or "16:9",
        target_duration_sec=max(12.0, float(duration_sec or 36.0)),
    )


def validate_concept_truth(intent: StoryIntent) -> ConceptTruth:
    if intent.core_concept in _CONCEPT_TRUTHS:
        return _CONCEPT_TRUTHS[intent.core_concept]
    return ConceptTruth(
        concept_key=intent.core_concept,
        definition=f"Faithful, coherent causal depiction of: {intent.clean_topic}",
        hypothetical_rules=[
            "Every visual shot directly demonstrates what the narration describes.",
            "No unexplained plot switches, magic powers outside the premise, or contradictory props.",
        ],
        forbidden_confusions=[
            "abstract galaxy background",
            "random neon particle loop",
        ],
        visual_mechanisms=[
            f"concrete environment interaction illustrating {intent.clean_topic[:55]}",
        ],
    )


def find_concept_confusions(text: str, truth: ConceptTruth) -> List[str]:
    low = (text or "").lower()
    hits: List[str] = []
    for bad in truth.forbidden_confusions:
        if bad.lower() in low:
            hits.append(f"Concept confusion detected: '{bad}' contradicts {truth.concept_key}")
    for tpl in BANNED_TEMPLATE_PHRASES:
        if tpl in low:
            hits.append(f"Banned boilerplate phrase leaked: '{tpl}'")
    return hits


def sanitize_research_facts(facts: List[str], intent: StoryIntent, truth: ConceptTruth) -> List[str]:
    """Removes dirty RSS prefixes, publisher suffixes, and off-topic confusion snippets."""
    cleaned: List[str] = []
    topic_tokens = {w.lower() for w in re.findall(r"[a-zA-Z]{4,}", intent.clean_topic)}
    for raw in facts or []:
        s = re.sub(r"^(?:recent coverage:|breaking:|watch:)\s*", "", str(raw or "").strip(), flags=re.I)
        s = re.sub(
            r"\s*[|\u2014-]\s*(?:BBC|Britannica|Wikipedia|CNN|Reuters|YouTube|TechCrunch|The Verge|Nature|ScienceDaily|Wired|Forbes|NYTimes|MIT News|Phys\.org).*$",
            "",
            s,
            flags=re.I,
        ).strip()
        if len(s) < 24 or len(s) > 210:
            continue
        if "|" in s or "http" in s.lower():
            continue
        if find_concept_confusions(s, truth):
            continue
        # Require at least one semantic token match or accept general physics context carefully
        s_low = s.lower()
        if topic_tokens and not any(tok in s_low for tok in topic_tokens):
            continue
        if s not in cleaned:
            cleaned.append(s)
    return cleaned
