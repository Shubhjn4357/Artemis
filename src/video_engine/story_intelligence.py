"""Dynamic Story Intelligence, Causal Narrative Builder & Originality Validator."""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from src.video_engine.concept_validator import (
    BANNED_TEMPLATE_PHRASES,
    find_concept_confusions,
    parse_story_intent,
    sanitize_research_facts,
    validate_concept_truth,
)
from src.video_engine.schemas import ConceptTruth, StoryIntent


def _spoken_beats_for_concept(
    intent: StoryIntent,
    truth: ConceptTruth,
    facts: List[str],
    language: str,
    variation_seed: int,
) -> Optional[Tuple[str, List[Dict[str, Any]]]]:
    """
    Constructs premise-true causal scenes with explicit physical actions & conversational narration
    for rich hypothetical / cinematic stories when no remote LLM API is active.
    """
    low_lang = language.lower()
    is_hi_dev = "hindi" in low_lang and "hinglish" not in low_lang
    is_hinglish = "hinglish" in low_lang
    alt = variation_seed % 2

    if intent.core_concept == "invisibility":
        if is_hi_dev:
            beats = [
                ("discovery", "कल्पना कीजिए आप सुबह आइने के सामने खड़े होते हैं, और आपका प्रतिबिंब दिखना ही बंद हो जाता है।",
                 "looks down at hands vanishing before bathroom mirror, stunned wide eyes, slow dolly in", "modern apartment bathroom", "mirror glowing softly, water faucet"),
                ("test", "पहले तो यह किसी जादुई शक्ति जैसा लगता है — आप भीड़ भरी गली में चलते हैं और कोई आपको देख नहीं पाता।",
                 "waves hand inches from hurried pedestrian at crosswalk who walks past without noticing", "busy city sidewalk", "coffee kiosk, passing bicycle"),
                ("rule_established", "लेकिन कुछ ही मिनट में एक सच्चाई सामने आती है: लोग आपको देख नहीं सकते, पर आपका वज़न और आवाज़ अब भी असली हैं।",
                 "accidentally brushes a ceramic mug off cafe counter and froze as startled barista turns toward the sound", "warm neighborhood cafe", "ceramic coffee cup, espresso counter"),
                ("consequence", "दरवाज़े के सेंसर अभी भी आपके कदम गिनते हैं, और बारिश की बूंदें हवा में आपका पूरा आकार बना देती हैं।",
                 "steps into fine evening rain as droplets cascade over an invisible human silhouette under streetlight", "rain-slick evening street", "amber streetlamp, automatic glass door"),
                ("payoff", "अदृश्य होने का मतलब आज़ादी नहीं, बल्कि एक ऐसी दुनिया में रहना है जो आपकी मौजूदगी महसूस करके भी आपको पहचान नहीं सकती।",
                 "watches friend walk straight past park bench, exhales quiet breath into cool air as silhouette shimmers faintly", "quiet city park bench at dusk", "wooden bench, warm park lanterns"),
            ]
        elif is_hinglish:
            beats = [
                ("discovery", "Socho tum subah aaine ke saamne khade hote ho, aur achanak tumhara apna reflection gayab ho jaata hai.",
                 "stares at bathroom mirror as hands turn transparent and vanish cleanly in soft morning light", "modern apartment mirror", "ceramic sink, toothbrush cup"),
                ("test", "Pehle second mein yeh duniya ka sabse cool superpower lagta hai — tum bheed ke beech se guzarte ho aur kisi ki nazar tum par nahi rukti.",
                 "walks casually past commuter at crosswalk waving hand while commuter keeps looking straight ahead", "morning city crosswalk", "coffee stand, passing taxi"),
                ("rule_established", "Par do minute baad ajeeb sach saamne aata hai: log tumhe dekh nahi sakte, lekin tumhara wazan aur aawaz ab bhi wahin hain.",
                 "bumps into stack of menus on cafe counter, rattling spoons as surprised barista spins toward empty space", "corner espresso cafe", "wooden counter, steel spoon tray"),
                ("consequence", "Bheed mein har kadam par takrane ka darr rehta hai, aur baarish ki boondein hawa mein tumhari outline draw kar deti hain.",
                 "steps outside under evening rain where raindrops trace a hollow translucent human shape under streetlight", "wet evening street sidewalk", "glowing streetlamp, automatic glass door"),
                ("payoff", "Tab samajh aata hai ki invisible hona sirf chhupna nahi hai — yeh us duniya mein akela rehna hai jisse tum chhoo sakte ho par woh tumhe dekh nahi sakti.",
                 "sits quietly beside oblivious friend on bench, reaching halfway before lowering hand in thoughtful pause", "dusk park bench", "wooden slats, soft amber streetlight"),
            ]
        else:
            hook_line = (
                "Imagine standing in front of your bathroom mirror one morning, raising your hand, and seeing empty wall behind where you should be."
                if alt == 0
                else "Nobody flinches when you walk right across the room, because light now bends cleanly around every inch of you."
            )
            beats = [
                ("discovery", hook_line,
                 "stands inches from bathroom mirror holding up fingers that fade cleanly into empty tiled reflection, eyebrows lifting in shock",
                 "bright modern apartment bathroom", "wall mirror, porcelain sink"),
                ("test", "At first it feels weightless and intoxicating. You wave a hand directly in front of a rushing stranger, and their eyes never pause for a fraction of a second.",
                 "waves open palm past approaching commuter on crosswalk who stares ahead completely unbothered",
                 "sunlit morning city sidewalk", "brick storefront, crosswalk stripes"),
                ("rule_established", "Then the hidden rule hits you: invisibility erases how light bounces off your skin, not your weight, your footsteps, or the sound of your voice.",
                 "sidesteps through doorway as sneaker squeaks on hardwood and bumps a hanging brass coat rack",
                 "busy neighborhood cafe entrance", "glass swing door, brass coat stand, porcelain mug"),
                ("consequence", "Inside a quiet cafe, a bumped coffee cup clatters across the counter all by itself — and outside, fine rain begins sketching your exact hollow outline in mid-air.",
                 "bumps ceramic mug into saucer while barista gasps at moving cup, then steps out under drizzle showing translucent silhouette",
                 "rainy evening curb outside cafe", "porcelain saucer, streetlight glow, falling rain"),
                ("payoff", "Being invisible doesn't hand you effortless control over the world. You still have to navigate crowded rooms that cannot see you coming — and cannot see you at all.",
                 "pauses beside a lit window watching friends laugh indoors before stepping slowly along the rain-lit street",
                 "quiet twilight street beside warm window", "warm cafe glass window, damp pavement"),
            ]
        return beats[0][1], [
            {
                "purpose": p,
                "narration": narr,
                "action": act,
                "location": loc,
                "props": [x.strip() for x in props.split(",")],
                "emotion": "curious" if i == 0 else ("surprised" if i in (2, 3) else "thoughtful"),
            }
            for i, (p, narr, act, loc, props) in enumerate(beats)
        ]

    if intent.core_concept == "zero_gravity":
        beats = [
            ("discovery", "The first clue wouldn't come from the sky. It would be your morning coffee rising cleanly out of its mug as a floating silver sphere.",
             "watches dark coffee lift out of ceramic mug and shimmer mid-air while feet drift off wooden kitchen floor", "warm sunlit apartment kitchen", ["ceramic mug", "wooden table"]),
            ("test", "You push off a bookcase and glide effortlessly across the living room — until you realize there is no friction left to stop your momentum cleanly.",
             "pushes gently from bookshelf and floats slowly toward ceiling lamp, arms reaching out to steady", "apartment living room", ["bookshelf", "pendant lamp"]),
            ("consequence", "Without Earth's downward pull anchoring everything in place, loose cars, harbor water, and even the thin blanket of breathable air start drifting outward.",
             "looks through tall apartment window watching stray park leaves and mist rise smoothly into pale blue sky", "apartment window overlooking city park", ["windowpane", "floating leaves"]),
            ("payoff", "Gravity wasn't holding us back — it was quietly holding the entire ocean and atmosphere right where life needs them.",
             "anchors both hands carefully around doorframe rail, steadying breathing as dust motes drift around lights", "apartment corridor doorway", ["doorframe", "floating notebook"]),
        ]
        return beats[0][1], [
            {"purpose": p, "narration": narr, "action": act, "location": loc, "props": props, "emotion": "amazed" if i < 2 else "serious"}
            for i, (p, narr, act, loc, props) in enumerate(beats)
        ]

    if intent.core_concept == "underwater_breathing":
        beats = [
            ("discovery", "You slip beneath the ocean surface, forget to hold your breath, and take a slow, effortless inhale straight from cold seawater.",
             "glides below sunlit surface exhaling gentle stream then breathing calmly as silver fish dart nearby", "sunlit shallow coral cove", ["sunbeams", "schooling fish"]),
            ("test", "For the first hundred feet, the ocean opens up like a silent weightless city where no scuba tank holds you down.",
             "kicks fins smoothly through kelp arches hovering level beside striped reef fish", "clear emerald kelp forest", ["tall kelp stalks", "sunlit ripples"]),
            ("consequence", "Keep swimming downward, though, and biology hits a wall: crushing water pressure squeezes every lung cavity while freezing darkness swallows light.",
             "descends into deep sapphire twilight checking cracking dial on wristwatch while glancing upward at shrinking light", "deep oceanic drop-off trench", ["waterproof wristwatch", "deep blue shelf"]),
            ("payoff", "Breathing water removes only half the barrier — the deep sea still belongs to creatures built for pressure, not just oxygen.",
             "turns upward kicking steadily back toward warm golden surface shimmer", "ascending sunlit ocean water column", ["ascending bubbles", "golden surface ripples"]),
        ]
        return beats[0][1], [
            {"purpose": p, "narration": narr, "action": act, "location": loc, "props": props, "emotion": "wonder" if i < 2 else "focused"}
            for i, (p, narr, act, loc, props) in enumerate(beats)
        ]

    if intent.core_concept == "black_hole":
        beats = [
            ("discovery", "At the edge of a black hole, darkness doesn't swallow light cleanly — it bends the entire starry sky into a blazing golden halo around a pitch-black sphere.",
             "hovers in sleek visor spacesuit inside cockpit cupola staring out at warped bright photon ring around black event horizon", "orbiting observation cupola", ["helmet visor reflection", "instrument glass"]),
            ("test", "Cross the outer orbit and gravity pulls noticeably harder on your boots than on your helmet — the first gentle tug of tidal stretching.",
             "braces gloved hands along cabin rail as floating stylus dips sharply toward deck plate facing black sphere", "tilting spacecraft observation deck", ["floating stylus", "steel handhold"]),
            ("consequence", "Meanwhile, time around your wrist ticks along at an ordinary beat while distant radio signals from Earth fast-forward through centuries in minutes.",
             "glances down at digital mission clock advancing steadily while blurred radio spectrogram races across monitor", "dimly lit telemetry console bay", ["wrist timer", "amber telemetry console"]),
            ("payoff", "Inside the event horizon, every future path points strictly inward — turning space itself into an inescapable one-way direction.",
             "watches warped starlight shrink to a narrow overhead crescent as cabin lights glow warm amber", "deep gravity cupola interior", ["overhead glass arc", "console lights"]),
        ]
        return beats[0][1], [
            {"purpose": p, "narration": narr, "action": act, "location": loc, "props": props, "emotion": "awestruck" if i < 2 else "tense"}
            for i, (p, narr, act, loc, props) in enumerate(beats)
        ]

    if intent.core_concept == "time_travel":
        beats = [
            ("discovery", "It wouldn't begin with a glowing portal in the sky. Just a dusty brass chronometer on a wooden workbench ticking backward for half a second.",
             "leans closer over cluttered oak workbench holding old brass pocket chronometer flickering backward by one tick", "late-night workshop desk", ["brass chronometer", "warm desk lamp", "schematic notebook"]),
            ("test", "When the dial locks on a single morning ten years earlier, the modern glass lab around you dissolves into cedar bookshelves and wet autumn rain outside.",
             "steadies breathing on chair edge as tungsten monitor light shifts cleanly into warm 2010s cedar workshop", "nostalgic autumn study room", ["cedar bookcase", "rain-streaked window"]),
            ("consequence", "Moving even one misplaced letter off that wooden table seems harmless — until you jump home and notice an unfamiliar photograph framed on your own wall.",
             "walks back into apartment hallway and freezes staring at an altered framed family photo hanging beside front door", "apartment entryway hallway", ["framed photograph", "brass house key"]),
            ("payoff", "True time travel isn't about rewriting huge events in history — it's realizing how fragile every ordinary moment already is.",
             "places the brass chronometer gently back into velvet case and closes the lid decisively", "quiet workshop desk under soft key light", ["velvet watch box", "warm lamp"]),
        ]
        return beats[0][1], [
            {"purpose": p, "narration": narr, "action": act, "location": loc, "props": props, "emotion": "intrigued" if i < 2 else "reflective"}
            for i, (p, narr, act, loc, props) in enumerate(beats)
        ]

    if intent.core_concept == "product_ad":
        beats = [
            ("hero_reveal", "Real quiet doesn't need gimmicks — just acoustic precision shaped cleanly around every note.",
             "places sleek matte metallic wireless headphones onto backlit slate plinth as camera glides across earcup contour", "minimalist dark studio plinth", ["matte wireless headphones", "soft warm key strip"]),
            ("craftsmanship", "Soft memory-foam cushions seal out street noise while balanced internal drivers keep vocals crisp and uncolored.",
             "rotates headphone gimbal smoothly showing brushed metal hinge and stitched cushion seam under studio light", "macro acoustic studio bench", ["brushed hinge closeup", "soundwave ripple"]),
            ("everyday_use", "Step from a crowded train platform into open city streets without fighting heavy cables or muffled calls.",
             "protagonist puts on headphones stepping calmly out of busy station platform as ambient crowd fades", "sunlit commuter transit plaza", ["wireless headphones worn", "blurred train background"]),
            ("payoff", "Designed to fade into the background so only the sound stays front and center.",
             "sets headphones gently beside glowing acoustic waveform display on clean minimalist desk", "clean architectural oak desk", ["wireless headphones", "warm lamp"]),
        ]
        return beats[0][1], [
            {"purpose": p, "narration": narr, "action": act, "location": loc, "props": props, "emotion": "confident" if i in (0, 3) else "calm"}
            for i, (p, narr, act, loc, props) in enumerate(beats)
        ]

    # General clean topic narrative (never copies prompt wrapper or BBC/Britannica suffixes)
    clean_facts = facts[:]
    topic = intent.clean_topic
    target_scenes = max(4, min(12, round(intent.target_duration_sec / 25.0))) if intent.target_duration_sec >= 120 else 5

    # Long-form multi-chapter expansion (3-10+ minute videos with distinct causal progression)
    if intent.target_duration_sec >= 120:
        chapter_templates = [
            ("chapter_01_opening", f"When you first look closely at {topic}, one visual assumption quietly breaks down.", f"frames close inspection of primary focal subject for {topic}", "bright studio table", ["primary focal artifact", "calibrated key light"]),
            ("chapter_02_origins", clean_facts[0] if len(clean_facts) > 0 else f"To understand {topic}, we start with the everyday physical rule governing how it begins.", f"examines early physical setup demonstrating baseline behavior of {topic}", "archival workshop desk", ["measuring caliper", "notebook"]),
            ("chapter_03_mechanism", clean_facts[1] if len(clean_facts) > 1 else f"Step inside the active process and every force inside {topic} links directly to the next stage.", f"steps beside three-dimensional cutaway model tracing internal forces", "analytical cutaway bay", ["3D schematic rig", "scale marker"]),
            ("chapter_04_scale", clean_facts[2] if len(clean_facts) > 2 else f"Notice what shifts when time, mass, or distance scales upward by an order of magnitude.", f"compares compact laboratory prop beside wide spatial scale reference", "wide hangar scale stage", ["scale comparison rig", "laser guide"]),
            ("chapter_05_friction", f"Yet no real-world system operates without bottlenecks, energy losses, and edge cases pushing back.", f"observes resistance gauges and subtle mechanical vibration under load", "evening test bench", ["pressure gauge", "vibration sensor"]),
            ("chapter_06_turning_point", f"One calibrated threshold changes the outcome completely, shifting from gradual drift to rapid momentum.", f"adjusts key control dial as surrounding light shifts dynamically", "dimmed testing chamber", ["control dial", "amber indicator"]),
            ("chapter_07_real_impact", f"Outside the lab, those same laws reshape how ordinary people navigate everyday routines.", f"walks across busy daylight walkway observing subtle environment effect", "daylight city plaza", ["streetlamp", "pedestrian backdrop"]),
            ("chapter_08_tradeoffs", f"Every advantage carries a hidden physical tradeoff that engineers and nature both have to respect.", f"weighs opposing test assemblies slowly side by side", "quiet glass overlook", ["balanced specimen", "soft dusk fill"]),
            ("chapter_09_synthesis", f"Step back and the individual stages lock into one clear, connected cause-and-effect chain.", f"turns calmly toward wide framing tying earlier visual elements together", "panoramic dusk terrace", ["wide skyline", "warm rim light"]),
            ("chapter_10_payoff", f"Once you recognize that underlying rule inside {topic}, the whole world makes sharper sense.", f"holds steady eye contact in calm close-up as twilight lights glow softly", "warm portrait bay", ["soft bokeh lanterns"]),
        ]
        sel = chapter_templates[:target_scenes]
        return sel[0][1], [
            {"purpose": p, "narration": narr, "action": act, "location": loc, "props": props, "emotion": "curious" if i == 0 else "conversational"}
            for i, (p, narr, act, loc, props) in enumerate(sel)
        ]

    if clean_facts:
        hook = f"{topic[:1].upper() + topic[1:]} hides one mechanism that changes how you see the whole picture."
        sec_beats = [
            ("premise", hook, f"looks directly into lens inside bright workshop introducing {topic}", "bright creator study room", ["scale model", "desk lamp"]),
            ("context", clean_facts[0], f"gestures calmly toward illuminated physical tabletop display of {topic}", "illuminated studio table", ["physical diagram", "scale model"]),
            ("mechanism", clean_facts[1] if len(clean_facts) > 1 else f"Every visible effect in {topic} traces back to how energy and structure interact step by step.",
             f"turns side-to-side examining three-dimensional working components of {topic}", "macro studio stage", ["cutaway prop", "directional rim light"]),
            ("consequence", clean_facts[2] if len(clean_facts) > 2 else f"Once that subtle balance shifts, small changes multiply rapidly across the entire system.",
             f"steps beside interactive cutaway showing cause-and-effect ripple", "bright analytical bay", ["moving indicator", "annotated frame"]),
            ("payoff", f"Understanding {topic} isn't memorizing trivia — it's spotting the quiet rule driving every moment.",
             f"nods warmly in medium portrait framing as key visuals settle behind", "clean studio backdrop", ["warm key light"]),
        ]
        return hook, [
            {"purpose": p, "narration": narr, "action": act, "location": loc, "props": props, "emotion": "curious" if i == 0 else "conversational"}
            for i, (p, narr, act, loc, props) in enumerate(sec_beats)
        ]

    return None


def _count_language_violations(lines: List[str], language: str) -> int:
    low_lang = (language or "english").lower()
    if "english" in low_lang:
        # Check for stray Devanagari when English selected
        return sum(1 for ln in lines if re.search(r"[\u0900-\u097F]", ln))
    if "hindi" in low_lang and "hinglish" not in low_lang:
        return sum(1 for ln in lines if not re.search(r"[\u0900-\u097F]", ln))
    return 0


def validate_and_score_story(
    scenes: List[Dict[str, Any]],
    intent: StoryIntent,
    truth: ConceptTruth,
) -> Dict[str, Any]:
    """Scores script coherence, concept accuracy, spoken naturalness, visual producibility & originality."""
    narrs = [str(s.get("narration") or "").strip() for s in scenes if isinstance(s, dict) and s.get("narration")]
    full_text = " ".join(narrs)
    failures: List[str] = []

    failures.extend(find_concept_confusions(full_text, truth))
    if len(narrs) < 3:
        failures.append("Story needs at least 3 coherent spoken scenes.")

    lang_viol = _count_language_violations(narrs, intent.language)
    if lang_viol > 0:
        failures.append(f"Language mismatch detected across {lang_viol} scene(s) for target language '{intent.language}'.")

    # Duplicate line / near-duplicate phrasing check
    norm_lines = [re.sub(r"[^a-z0-9\u0900-\u097F]+", " ", ln.lower()).strip() for ln in narrs]
    if len(set(norm_lines)) < len(norm_lines):
        failures.append("Repeated narration line detected across scenes.")

    # Visual producibility check in Mode A
    if intent.production_mode == "character_driven_story":
        abstract_terms = ("abstract galaxy", "particle swarm", "nebula clouds", "network graph only")
        for s in scenes:
            vis = str(s.get("visual_direction") or s.get("action") or "").lower()
            if any(bad in vis for bad in abstract_terms) or len(vis) < 12:
                failures.append(f"Scene {s.get('scene_index', '?')} lacks concrete character action.")
                break

    # Cross-project originality check
    rep_score = 1.0
    try:
        from src.animation_studio.script_tracker import is_repetitive
        rep, _why = is_repetitive("", narrs)
        if rep:
            rep_score = 0.2
            failures.append("Script overlaps too closely with a prior generated project.")
    except Exception:
        pass

    words = full_text.split()
    avg_len = len(words) / max(1, len(narrs))
    scores = {
        "topic_relevance": 1.0 if not failures else 0.5,
        "logical_progression": 1.0 if len(narrs) >= 4 else 0.75,
        "narrative_originality": rep_score,
        "spoken_naturalness": 1.0 if 6 <= avg_len <= 42 else 0.75,
        "emotional_engagement": 0.9,
        "visual_producibility": 0.95 if not any("character action" in f for f in failures) else 0.3,
        "continuity": 0.95,
        "ending_quality": 0.95 if len(narrs) >= 3 and len(narrs[-1].split()) >= 7 else 0.6,
    }
    return {
        "passed": len(failures) == 0,
        "scores": scores,
        "failures": failures,
    }


def _try_llm_story(
    intent: StoryIntent,
    truth: ConceptTruth,
    facts: List[str],
    character_block: str,
    variation_seed: int,
    interactive_chat: bool,
) -> Tuple[Optional[Dict[str, Any]], str]:
    from src.web_studio.llm_script_writer import _call_gemini, _call_ollama, _call_openai_compat

    target_scenes = max(4, min(10, round(intent.target_duration_sec / 6.5)))
    target_words = max(45, int(intent.target_duration_sec * 2.35))
    sys_msg = (
        "You are a senior film director and screenwriter creating a character-driven animated movie.\n"
        "Return ONLY valid JSON with keys:\n"
        "hook (string), title_variants (array of 4 strings), tags (array of strings),\n"
        "scenes (array of {purpose, narration, action, location, props, emotion, duration_sec}).\n"
        "STRICT RULES:\n"
        f"- Core concept: {truth.definition}\n"
        f"- Hypothetical rules: {'; '.join(truth.hypothetical_rules)}\n"
        f"- NEVER confuse with: {', '.join(truth.forbidden_confusions)}\n"
        "- NEVER copy prompt words like 'in 30 seconds' or 'create a 3D animation'.\n"
        "- NEVER include filler templates ('But how would that look?', 'And then it hits me', 'Pattern sabse fast', 'Isiliye').\n"
        "- Keep ONE protagonist identity across ALL scenes with specific physical actions (mirror, sidewalk, cafe, rain, etc.), no abstract galaxy particles.\n"
        "- Build a topic-specific causal story, not a generic explainer: open on a concrete mystery or what-if, reveal clues in sequence, raise a consequence, and save the explanation for the final scene.\n"
        "- Make every scene add a new fact, action, or consequence tied to this premise. Avoid reusable hooks and claims unsupported by the cleaned facts.\n"
        f"- Write strictly in {intent.language} (~{target_words} spoken words across {target_scenes} scenes) sounding like natural human storytelling."
    )
    user_msg = (
        f"Premise: {intent.clean_topic}\n"
        f"Protagonist: {character_block}\n"
        f"Production mode: {intent.production_mode} | Style: {intent.visual_style}\n"
        f"Cleaned Facts: {facts or ['Ground story in real human physics and sensory detail.']}\n"
        f"Variation seed: {variation_seed}"
    )

    for fn, label in ((_call_gemini, "gemini"),):
        res = fn(sys_msg, user_msg)
        if res and res.get("scenes"):
            return res, label

    if Path("/data").is_dir():
        try:
            from src.web_studio.hf_gpu_service import is_qwen_warm, run_gpu_edit_plan
            if not interactive_chat or is_qwen_warm():
                q_res = run_gpu_edit_plan(user_msg, sys_prompt=sys_msg)
                plan = q_res.get("plan")
                if isinstance(plan, dict) and plan.get("scenes"):
                    return plan, "qwen_hf_gpu"
        except Exception:
            pass

    c_res, c_name = _call_openai_compat(sys_msg, user_msg)
    if c_res and c_res.get("scenes"):
        return c_res, c_name

    o_res = _call_ollama(sys_msg, user_msg)
    if o_res and o_res.get("scenes"):
        return o_res, "ollama"

    return None, ""


def generate_validated_story(
    intent: StoryIntent,
    character_block: str,
    raw_research: Dict[str, Any],
    variation_seed: int = 0,
    interactive_chat: bool = False,
) -> Dict[str, Any]:
    """Generates and validates a concept-faithful, non-repetitive story for all downstream stages."""
    truth = validate_concept_truth(intent)
    clean_facts = sanitize_research_facts(raw_research.get("facts") or [], intent, truth)

    llm_data, backend = _try_llm_story(intent, truth, clean_facts, character_block, variation_seed, interactive_chat)
    chosen_scenes: List[Dict[str, Any]] = []
    hook = ""

    if llm_data and isinstance(llm_data.get("scenes"), list):
        qc = validate_and_score_story(llm_data["scenes"], intent, truth)
        if qc["passed"]:
            chosen_scenes = llm_data["scenes"]
            hook = str(llm_data.get("hook") or chosen_scenes[0].get("narration", "")).strip()

    if not chosen_scenes:
        synth = _spoken_beats_for_concept(intent, truth, clean_facts, intent.language, variation_seed)
        if synth is not None:
            hook, chosen_scenes = synth
            backend = "premise_story_architect"
        else:
            # Keep the offline path specific to this topic and its researched evidence.
            backend = "clean_narrative_synthesizer"
            topic = intent.clean_topic
            anchor_fact = clean_facts[variation_seed % len(clean_facts)] if clean_facts else ""
            second_fact = clean_facts[(variation_seed + 1) % len(clean_facts)] if len(clean_facts) > 1 else anchor_fact
            hook = (
                f"What if the answer to {topic} is hiding in one overlooked detail: {anchor_fact}"
                if anchor_fact
                else f"What is the one detail that changes how {topic} works?"
            )
            chosen_scenes = [
                {
                    "purpose": "discovery",
                    "narration": hook,
                    "action": f"examines a concrete clue connected to {topic}",
                    "location": "an everyday setting connected to the topic",
                    "props": [topic[:48], "a marked research note"],
                    "emotion": "curious",
                },
                {
                    "purpose": "investigation",
                    "narration": f"The next clue narrows it down: {second_fact}" if second_fact else f"Follow one real example of {topic}, and the obvious explanation starts to wobble.",
                    "action": f"tests the first clue against a real example of {topic}",
                    "location": "a close-up evidence table",
                    "props": ["first clue", "comparison note"],
                    "emotion": "focused",
                },
                {
                    "purpose": "consequence",
                    "narration": f"If those clues are right, {topic} leads to a consequence most people would miss on the first pass.",
                    "action": f"follows the clue to its unexpected consequence for {topic}",
                    "location": "the consequence unfolding in context",
                    "props": ["the original clue", "visible result"],
                    "emotion": "surprised",
                },
                {
                    "purpose": "payoff",
                    "narration": f"Understanding {topic} changes more than facts — it changes how you notice the world working around you.",
                    "action": f"connects the clues and reveals the cause behind {topic}",
                    "location": "the original setting, now understood",
                    "props": ["connected clues", "revealed cause"],
                    "emotion": "thoughtful",
                },
            ]

    qc_final = validate_and_score_story(chosen_scenes, intent, truth)
    lines = [str(s.get("narration") or "").strip() for s in chosen_scenes if s.get("narration")]
    try:
        from src.animation_studio.script_tracker import record_script
        if lines:
            record_script(f"ve-{variation_seed}-{len(lines)}", backend or "story_intelligence", intent.clean_topic, lines)
    except Exception:
        pass

    return {
        "intent": intent.model_dump(),
        "concept_truth": truth.model_dump(),
        "hook": hook,
        "facts": clean_facts or lines[:3],
        "scenes": chosen_scenes,
        "generation_backend": backend or "story_intelligence",
        "quality_validation": qc_final,
        "title_variants": [
            hook[:78],
            f"{intent.clean_topic[:55]} — What Actually Happens",
            f"If {intent.clean_topic[:50]} Happened Tomorrow",
            f"The Real Rule Behind {intent.clean_topic[:48]}",
        ],
        "tags": [w.lower() for w in re.findall(r"[A-Za-z0-9]+", intent.clean_topic)[:5]] + [intent.visual_style, "3d_animation", "storytelling"],
    }
