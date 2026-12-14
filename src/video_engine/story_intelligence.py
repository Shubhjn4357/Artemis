"""Dynamic Story Intelligence, Causal Narrative Builder & Originality Validator."""

from __future__ import annotations

import os
import json
import re
import time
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


_ZEROGPU_BACKOFF_UNTIL = 0.0


def _spoken_beats_for_concept(
    intent: StoryIntent,
    truth: ConceptTruth,
    facts: List[str],
    language: str,
    variation_seed: int,
    story_mode: str = "auto",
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
        # A deterministic safety net should tell a small, honest source-led story,
        # not invent a generic mechanism or claim that disconnected facts cause one another.
        first = " ".join(clean_facts[0].split())[:150].rstrip(" ,;:")
        topic_anchor = _concise_topic_anchor(topic)
        hook = f"One detail about {topic_anchor} changes the question. What does the evidence actually show?"
        fact_rows = clean_facts[:3]
        next_fact = f"A second verified detail adds context: {' '.join(fact_rows[1].split())[:150].rstrip(' ,;:')}." if len(fact_rows) > 1 else "The collected material gives us no second verified detail yet, so the story keeps that gap visible."
        final_fact = f"One more cited detail changes the timeline: {' '.join(fact_rows[2].split())[:150].rstrip(' ,;:')}." if len(fact_rows) > 2 else "Without another independent detail, we cannot claim the first fact proves a wider pattern."
        sec_beats = [
            ("hook", hook, f"pulls the source page about {topic} into frame and marks the first concrete detail", "research desk", ["source page", "marker pen"]),
            ("context", f"The first verified detail is this: {first}.", "pins the cited passage beside a labelled topic card", "document table", ["cited passage", "topic card"]),
            ("evidence", next_fact, "sets the next cited detail beside the first and traces only what the sources share", "archive wall", ["source cards", "timeline cards"]),
            ("turn", f"{final_fact} The gap stays visible instead of being filled with an invented link.", "moves the latest citation onto the timeline and leaves unsupported gaps visibly blank", "timeline board", ["citation card", "open timeline"]),
            ("payoff", f"That is the useful takeaway about {topic}: follow the cited details, and keep the unanswered parts open instead of filling them with guesswork.", "steps back from the connected citations and points to the remaining open question", "source review room", ["connected citations", "open question card"]),
        ]
        return hook, [
            {"purpose": p, "narration": narr, "action": act, "location": loc, "props": props, "emotion": "curious" if i == 0 else "conversational"}
            for i, (p, narr, act, loc, props) in enumerate(sec_beats)
        ]

    # Do not invent a real-world account when research returned no verifiable
    # facts. In auto mode, make the fallback an explicitly fictional, causal
    # story so it can still move through production without claiming truth.
    if (story_mode or "auto").lower() == "real_story":
        return None

    topic_low = topic.lower()
    seed = abs(int(variation_seed))
    names = ("Mira", "Nila", "Ari", "Dev", "Sana")
    name = names[seed % len(names)]
    if any(word in topic_low for word in ("shadow", "midnight", "what if")):
        hook = "At midnight, every shadow moves one minute ahead—except Mira’s. Why did hers stop?"
        rows = [
            ("hook", hook, "watches Mira's shadow move before she raises her hand", "rainy city crosswalk", ["streetlamp", "wet pavement"]),
            ("test", "She tests it under three streetlights; each shadow points toward the locked metro entrance.", "moves between streetlights and follows the shifting silhouettes", "empty metro steps", ["streetlights", "metro gate"]),
            ("clue", "Behind the gate, a child knocks from a maintenance tunnel marked for demolition at dawn.", "hears a knock and spots a small hand through a service grate", "sealed station tunnel", ["service grate", "demolition notice"]),
            ("turn", "Mira reaches for the lock, but her shadow jerks backward: a live rail is still powered.", "pulls her hand away as the rail flashes beneath the grate", "subway service tunnel", ["old key", "sparking rail"]),
            ("payoff", "She cuts the breaker, opens the gate, and the child walks free. Her shadow finally catches up.", "opens the safe gate and watches her shadow realign", "station entrance at dawn", ["breaker switch", "open gate"]),
        ]
    elif "rule" in topic_low or "sealed wall" in topic_low or "door opens once" in topic_low:
        hook = "A hidden rule makes one ordinary choice final: every door opens once. Why is the supposed villain guarding one?"
        rows = [
            ("hook", hook, "studies the only sealed door while a child knocks from inside", "narrow stone passage", ["sealed door", "old key"]),
            ("choice", "Courier Nila must decide whether to open it; the impossible choice cannot be undone.", "reaches for the key as the child knocks again", "sealed passage", ["brass key", "delivery satchel"]),
            ("clue", "The supposed villain blocks her, pointing to a wet crack spreading under the frame.", "spots water widening under the door", "canal-side corridor", ["wet crack", "warning mark"]),
            ("reveal", "A clue on the hinge reveals the room sits below a rising canal.", "reads the scratched hinge and looks toward the flood gauge", "underground floodgate", ["scratched hinge", "flood gauge"]),
            ("payoff", "Nila opens the door, rescues the child, and diverts the canal into an empty storage vault.", "pulls the child clear as the water drains into the vault", "canal control room", ["control lever", "empty vault"]),
        ]
    elif any(word in topic_low for word in ("weather", "storm", "rain", "flood", "orlando")):
        subject = _concise_topic_anchor(topic, max_words=5)
        hook = f"{subject.title()} turns dangerous in minutes—but why is one house still dry?"
        rows = [
            ("hook", hook, "looks from rising street water to a single dry doorway", "storm-flooded street", ["rain gauge", "dry doorway"]),
            ("setup", f"In this fictional storm story, {name} follows a trail of dry footprints toward the locked house.", "tracks footprints through the flooded block", "narrow residential street", ["footprints", "flashlight"]),
            ("clue", "A basement vent breathes warm air, and someone taps three times from below.", "kneels at the vent and hears three deliberate knocks", "house basement window", ["metal vent", "dripping keys"]),
            ("turn", "The front door is sealed by the flood; the only way in is through the rising basement stairwell.", "ties a rope to a railing before entering the water", "submerged stairwell", ["rescue rope", "handrail"]),
            ("payoff", f"{name} reaches the trapped neighbor and signals the rescue crew. The dry house was a warning, not a miracle.", "guides the neighbor toward the rescue line as lights arrive", "street at first light", ["rescue line", "emergency beacon"]),
        ]
    elif any(word in topic_low for word in ("invention", "pump", "village", "odds")):
        hook = "The village well runs dry before the wildfire arrives—can a broken bicycle save it?"
        rows = [
            ("hook", hook, "finds a dry well and smoke beyond the ridge", "village well", ["empty bucket", "smoke plume"]),
            ("setup", f"In this fictional story, {name} strips a bicycle wheel and bolts it to the old hand pump.", "turns a bicycle frame into a temporary pump drive", "repair shed", ["broken bicycle", "wrench"]),
            ("test", "The first turn only coughs dust; the pipe is cracked below the stone lip.", "watches dust rise, then finds the split pipe", "well edge", ["cracked pipe", "spare hose"]),
            ("turn", "With the fire wind shifting, the villagers brace the hose while Mira seals the joint with a tire patch.", "presses a rubber patch over the leaking joint", "well under orange sky", ["tire patch", "hose clamp"]),
            ("payoff", "Water reaches the bucket just as the first embers fall. The machine worked because everyone held one part.", "fills a bucket as neighbors pass water along the line", "village square", ["water bucket", "bicycle pump"]),
        ]
    elif any(word in topic_low for word in ("block", "town", "house", "swap", "neighbor", "city", "island")):
        subject = _concise_topic_anchor(topic, max_words=8)
        hook = f"Every morning in {subject}, one house wakes up on a completely different street."
        rows = [
            ("hook", hook, f"steps onto the porch and finds an unfamiliar street sign in {subject}", "block town street", ["house number", "street sign"]),
            ("setup", f"{name} marks chalk arrows along the curb to prove which homes moved overnight.", "draws bright chalk arrows at the base of two neighboring houses", "cobblestone block corner", ["white chalk", "house foundation"]),
            ("clue", "By noon, the baker's red chimney stands beside the clocktower, yet no one heard a sound.", "points up as a red-roofed voxel house sits next to the clocktower", "town square", ["red rooftop", "clocktower"]),
            ("turn", "Beneath the cobblestones, brass tracks glow faintly—someone is rotating the town grid from below.", "lifts a loose paving block to reveal glowing brass tracks", "underground grid junction", ["paving block", "brass tracks"]),
            ("payoff", f"{name} locks the central lever at midnight, and for the first time, every neighbor wakes up at the same address.", "pulls the brass control lever into place as morning light hits the town", "central control chamber", ["brass lever", "town map"]),
        ]
    else:
        subject = _concise_topic_anchor(topic, max_words=8)
        hook = f"What happens the moment {subject} breaks its own unspoken rule?"
        rows = [
            ("hook", hook, f"notices the first unexpected change inside {subject}", "opening scene", ["central prop", "notebook"]),
            ("setup", f"{name} tests the pattern up close, recording every shift before anyone else notices.", "measures the change and writes down the sequence", "observation post", ["measuring tape", "field notes"]),
            ("clue", "Instead of stopping, the shift speeds up—leaving one clear contradiction in plain sight.", "spots a matching clue that contradicts the first assumption", "main corridor", ["clue marker", "lantern"]),
            ("turn", "Tracing that contradiction back to its source reveals why the anomaly started in the first place.", "follows the trail directly to the hidden mechanism", "core mechanism room", ["control dial", "blueprint"]),
            ("payoff", f"Once {name} reveals the hidden rule behind {subject}, the entire mystery snaps into focus.", "resets the mechanism as the scene settles into clarity", "overlook at sunrise", ["resolved device", "town view"]),
        ]
    max_total_words = max(24, int(intent.target_duration_sec * 2.15))
    per_scene_cap = max(6, max_total_words // max(1, len(rows)))
    scenes_out = []
    for index, (purpose, narration, action, location, props) in enumerate(rows):
        words = str(narration).split()
        if sum(len(r[1].split()) for r in rows) > max_total_words and len(words) > per_scene_cap:
            narration = " ".join(words[:per_scene_cap]).rstrip(" ,;:-") + "."
        scenes_out.append({
            "purpose": purpose,
            "narration": narration,
            "action": action,
            "location": location,
            "props": props,
            "emotion": "curious" if index < 3 else "resolute",
        })
    return (scenes_out[0]["narration"] if scenes_out else hook), scenes_out


def _concise_topic_anchor(topic: str, max_words: int = 8) -> str:
    """Remove publisher suffixes and keep a short, recognizable subject label."""
    value = re.split(r"\s+(?:[-–—|:]|\|)\s+", str(topic or ""), maxsplit=1)[0]
    value = re.sub(r"\s+[-–—]\s+.*$", "", value).strip(" '’\".,:;-")
    words = value.split()
    if len(words) > max_words:
        value = " ".join(words[:max_words]).rstrip(" ,;:-")
    return value or "this subject"


def _repair_opening_hook(topic: str, scenes: List[Dict[str, Any]]) -> str:
    """Replace only a failed opener with a concise question grounded in the topic."""
    headline = str(topic or "").split(" - ", 1)[0].strip()
    collection_match = re.search(
        r"^(.+?)\s+releases\s+.+?,\s+a collection of\s+(\d{1,3})\s+([^,]+)",
        headline,
        re.IGNORECASE,
    )
    if collection_match:
        author, number, kind = collection_match.groups()
        hook = f"{author.strip()}’s collection has {number} {kind.strip().lower()}—which premise raises the biggest question?"
        if scenes:
            scenes[0]["narration"] = hook
            scenes[0]["purpose"] = scenes[0].get("purpose") or "hook"
        return hook
    title = _concise_topic_anchor(topic, max_words=10)
    lowered = title.lower()
    count_match = re.search(r"\b(\d{1,3})\s+(speculative tales|stories|essays|chapters|episodes)\b", lowered)
    if count_match:
        number, kind = count_match.groups()
        hook = f"{title.split()[0]}’s collection has {number} {kind}—which premise raises the biggest question?"
    else:
        hook = f"What detail about {title} changes how this story looks?"
    if scenes:
        scenes[0]["narration"] = hook
        scenes[0]["purpose"] = scenes[0].get("purpose") or "hook"
    return hook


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
    research_facts: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Scores script coherence, concept accuracy, spoken naturalness, visual producibility & originality."""
    narrs = [str(s.get("narration") or "").strip() for s in scenes if isinstance(s, dict) and s.get("narration")]
    full_text = " ".join(narrs)
    failures: List[str] = []

    failures.extend(find_concept_confusions(full_text, truth))
    if len(narrs) < 3:
        failures.append("Story needs at least 3 coherent spoken scenes.")

    # A valid JSON response is not automatically a usable story. Reject broad,
    # reusable hooks and scripts that drift away from their selected subject.
    stop_words = {"what", "when", "where", "which", "with", "from", "into", "that", "this", "those", "these", "their", "they", "about", "story", "stories", "interesting", "real", "true", "series", "video", "short", "all", "time", "the", "and", "for", "are", "was", "were", "has", "have", "how", "why"}
    topic_terms = [w for w in re.findall(r"[a-z0-9]+", intent.clean_topic.lower()) if len(w) >= 4 and w not in stop_words and not w.isdigit()]
    topic_hits = {term for term in topic_terms if re.search(rf"\b{re.escape(term)}\b", full_text.lower())}
    if topic_terms and not topic_hits:
        failures.append("Story script does not mention or clearly anchor to the selected topic.")

    if research_facts:
        fact_terms = {
            term for fact in research_facts for term in re.findall(r"[a-z0-9]+", str(fact).lower())
            if len(term) >= 5 and term not in stop_words and not term.isdigit()
        }
        fact_hits = {term for term in fact_terms if re.search(rf"\b{re.escape(term)}\b", full_text.lower())}
        if len(fact_hits) < min(3, max(2, len(fact_terms))):
            failures.append("Story does not use enough specific details from the supplied research; add verified context before rendering.")

    # The deterministic architect is a last-resort safety net, not a substitute
    # for a topic-specific story. Its former evidence-gap narration was passing
    # script validation and consuming a full render before Gate A rejected it.
    # Reject those reusable placeholders here so Autopilot can repair the script
    # or advance to another topic before starting expensive voice/render work.
    fallback_markers = (
        "the notes on ",
        "fictional thought experiment: imagine following ",
        "the collected material gives us no second verified detail",
        "without another independent detail, we cannot claim",
        "follow the cited details, and keep the unanswered parts open",
        "instead of filling them with guesswork",
        "the honest ending for ",
        "an honest ending for ",
        "a testable next step, not an invented real-world claim",
    )
    found_fallback_marker = next((marker for marker in fallback_markers if marker in full_text.lower()), None)
    if found_fallback_marker:
        failures.append(
            "Fallback placeholder prose is not a finished story; create a specific, evidence-led narrative or advance to another topic."
        )

    hook = narrs[0] if narrs else ""
    hook_low = hook.lower()
    hook_words = hook.split()
    curiosity_markers = ("?", "but", "yet", "until", "why", "how", "what changed", "the moment", "the detail", "one clue", "turning point", "except", "despite", "because", "imagine", "first clue", "nobody", "the first")
    if len(hook_words) < 5 or len(hook_words) > 28 or not any(marker in hook_low for marker in curiosity_markers):
        failures.append("Opening hook is too generic or does not create a clear, concise curiosity gap.")
    if "scales everywhere tomorrow" in hook_low and not any(term in intent.clean_topic.lower() for term in ("scale", "scales", "what if")):
        failures.append("Generic 'scales everywhere tomorrow' what-if hook does not match this topic.")
    purposes = [str(s.get("purpose") or "").lower() for s in scenes if isinstance(s, dict)]
    if len(set(purposes)) < min(3, len(narrs)):
        failures.append("Story beats do not have enough distinct narrative jobs.")
    if purposes and not any(word in purposes[-1] for word in ("payoff", "reveal", "conclusion", "resolve", "ending", "answer")):
        failures.append("Final scene does not resolve the story or deliver a clear payoff.")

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
        rep, _why = is_repetitive(intent.clean_topic, narrs)
        if rep and not topic_hits:
            rep_score = 0.2
            failures.append("Script overlaps too closely with a prior generated project.")
    except Exception:
        pass

    words = full_text.split()
    avg_len = len(words) / max(1, len(narrs))
    spoken_budget = max(1, int(intent.target_duration_sec * 2.4))
    if len(words) > spoken_budget:
        failures.append(
            f"Narration has {len(words)} words for a {intent.target_duration_sec:.0f}s target; keep it under {spoken_budget} words so voice and video can finish on time."
        )
    scores = {
        "topic_relevance": 1.0 if topic_hits and not any("topic" in f for f in failures) else 0.35,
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
    story_mode: str = "auto",
    story_direction: str = "",
) -> Tuple[Optional[Dict[str, Any]], str]:
    from src.web_studio.llm_script_writer import _call_gemini, _call_ollama, _call_openai_compat, _call_openuncensored
    import os

    target_scenes = max(4, min(10, round(intent.target_duration_sec / 6.5)))
    target_words = max(45, int(intent.target_duration_sec * 2.35))
    normalized_mode = (story_mode or "auto").strip().lower()
    mode_rules = {
        "real_story": (
            "Treat this as a real-world story. Keep people, dates, causes, and outcomes grounded in the supplied research. "
            "If a detail is not verified, omit it or clearly qualify it; never invent quotes or events."
        ),
        "original_fiction": (
            "Create an original fictional story inspired by the topic, with new characters and events. "
            "Research is inspiration only; never imply invented events happened in real life."
        ),
        "fantasy": (
            "Create an original fantasy story inspired by the topic, with an internally consistent magical world, "
            "new characters, escalating stakes, and a satisfying reveal. Clearly treat it as fiction, not factual news."
        ),
        "auto": (
            "Choose the strongest treatment for this topic: a researched real-world human story, an intriguing explainer, "
            "or clearly fictional/speculative storytelling. Do not force a news-summary format. Never present invented events as fact."
        ),
    }.get(normalized_mode, "Choose an original, topic-appropriate story treatment and never present invented events as fact.")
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
        "- The opening must name a concrete subject/detail from the premise and open a real curiosity gap. Never make the whole topic 'scale everywhere tomorrow' unless the user explicitly asks for that what-if.\n"
        "- Keep each spoken beat as a complete, understandable thought. Connect each new beat causally to the previous beat; do not turn a headline into unrelated generic science.\n"
        "- Every action must be drawable, show a visible change, and use at least one prop or environment detail that advances this exact story.\n"
        "- For real stories, use only the supplied source evidence; do not invent a person's motives, quotes, dates, or events. If the evidence is too thin, frame the video as a question or clearly label fiction.\n"
        f"- Story angle / required progression: {story_direction or 'Choose the most specific source-backed narrative arc for this premise.'}\n"
        f"- Story mode: {mode_rules}\n"
        f"- Write strictly in {intent.language} (~{target_words} spoken words across {target_scenes} scenes) sounding like natural human storytelling."
    )
    user_msg = (
        f"Premise: {intent.clean_topic}\n"
        f"Protagonist: {character_block}\n"
        f"Production mode: {intent.production_mode} | Style: {intent.visual_style}\n"
        f"Cleaned Facts: {facts or ['Ground story in real human physics and sensory detail.']}\n"
        f"Story mode: {normalized_mode}\n"
        f"Variation seed: {variation_seed}"
    )

    local_failure = ""
    try:
        from src.web_studio.hf_gpu_service import run_gpu_edit_plan, select_cached_story_model
        local_model = select_cached_story_model()
        if local_model:
            effective_sys_msg = sys_msg
            # The cached 1.5B model is the practical ZeroGPU story writer. The
            # full director prompt is useful for larger models but too diffuse
            # for this checkpoint; give it a short, explicit output contract.
            if local_model["model_id"] == "Qwen/Qwen2.5-1.5B-Instruct":
                effective_sys_msg = (
                    "Write a compelling short animated story. Return ONLY one compact valid JSON object: "
                    "{\"hook\":string,\"scenes\":[{\"purpose\":string,\"narration\":string,\"action\":string,\"location\":string,\"props\":[string],\"emotion\":string}]}. "
                    f"Write exactly {target_scenes} scenes in {intent.language}; narration total <= {target_words} words. "
                    "No markdown, title variants, tags, comments, or extra keys. Each narration is one short spoken sentence. "
                    "Scene 1 opens with a concrete 5-18 word curiosity-gap hook. Every scene changes the situation, "
                    "shows a drawable action and a story-relevant prop, and causally follows the prior scene. "
                    "The last scene answers the opening question. Never use generic evidence-gap filler. "
                    f"Treatment rules: {mode_rules} "
                    f"Verified facts (the only source of factual claims): {json.dumps(facts, ensure_ascii=False)} "
                    f"Story direction: {story_direction or 'Choose one specific, visual narrative arc.'} "
                    f"Premise: {intent.clean_topic}. Character: {character_block}. Style: {intent.visual_style}."
                )
            global _ZEROGPU_BACKOFF_UNTIL
            if time.monotonic() < _ZEROGPU_BACKOFF_UNTIL:
                q_res = {"ok": False, "error": "ZeroGPU temporarily unavailable after a recent queue timeout; using the validated local story fallback."}
            else:
                try:
                    q_res = run_gpu_edit_plan(user_msg, model_id=local_model["model_id"], sys_prompt=effective_sys_msg)
                except Exception as gpu_exc:
                    gpu_error = f"{type(gpu_exc).__name__}: {str(gpu_exc)[:180]}"
                    if "zerogpu" in gpu_error.lower() or "no gpu was available" in gpu_error.lower():
                        _ZEROGPU_BACKOFF_UNTIL = time.monotonic() + 300
                    q_res = {"ok": False, "error": f"ZeroGPU inference failed: {gpu_error}"}
            plan = q_res.get("plan")
            if q_res.get("ok") and isinstance(plan, dict) and plan.get("scenes"):
                device_label = q_res.get("device") or "zerogpu"
                return plan, f"local_hf:{local_model['model_id']}:{device_label}"
            if not q_res.get("ok"):
                if not local_failure:
                    local_failure = f"{local_model['model_id']} inference failed: {q_res.get('error') or 'unknown runtime error'}"
            else:
                preview = str(plan or "").replace("\n", " ")[:240]
                local_failure = f"{local_model['model_id']} returned no usable scene list; output preview: {preview or '[empty]'}"
        else:
            local_failure = "No complete local story model was selected from the verified cache"
    except Exception as exc:
        local_failure = f"Local story model raised {type(exc).__name__}: {str(exc)[:240]}"

    o_res = _call_ollama(sys_msg, user_msg)
    if o_res and o_res.get("scenes"):
        return o_res, "ollama"

    # Try connected Hugging Face Router (HF_TOKEN from env or coder_bridge_config.json)
    try:
        from src.config import WORKSPACE_DIR
        hf_token = str(os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_HUB_TOKEN") or "").strip()
        hf_model = "Qwen/Qwen2.5-72B-Instruct"
        cfg_path = WORKSPACE_DIR / "coder_bridge_config.json"
        if cfg_path.exists():
            cfg_data = json.loads(cfg_path.read_text(encoding="utf-8"))
            hf_token = hf_token or str(cfg_data.get("hf_token") or "").strip()
            hf_model = str(cfg_data.get("hf_model") or hf_model).strip() or hf_model
        if hf_token:
            import requests
            for candidate_model in dict.fromkeys([hf_model, "Qwen/Qwen2.5-7B-Instruct", "Qwen/Qwen2.5-72B-Instruct"]):
                r = requests.post(
                    "https://router.huggingface.co/v1/chat/completions",
                    headers={"Authorization": f"Bearer {hf_token}", "Content-Type": "application/json"},
                    json={
                        "model": candidate_model,
                        "messages": [{"role": "system", "content": sys_msg}, {"role": "user", "content": user_msg}],
                        "temperature": 0.65,
                        "max_tokens": 1600,
                    },
                    timeout=45,
                )
                if r.ok:
                    raw_content = str((((r.json().get("choices") or [{}])[0].get("message") or {}).get("content")) or "").strip()
                    cleaned = raw_content.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
                    start_i, end_i = cleaned.find("{"), cleaned.rfind("}")
                    if start_i >= 0 and end_i > start_i:
                        parsed = json.loads(cleaned[start_i:end_i + 1])
                        if isinstance(parsed, dict) and parsed.get("scenes"):
                            return parsed, f"hf_router:{candidate_model}"
                else:
                    local_failure += f" | HF Router ({candidate_model}) HTTP {r.status_code}: {r.text[:140]}"
    except Exception as hf_exc:
        local_failure += f" | HF Router error: {type(hf_exc).__name__}"

    # Story generation is free/local by default. Hosted providers may incur
    # charges, so they are never called just because their API key is present.
    if os.getenv("ARTEMIS_ALLOW_PAID_STORY_APIS", "false").strip().lower() in {"1", "true", "yes"}:
        ou_res, ou_model = _call_openuncensored(sys_msg, user_msg, story_mode=normalized_mode)
        if ou_res and ou_res.get("scenes"):
            return ou_res, ou_model

        res = _call_gemini(sys_msg, user_msg)
        if res and res.get("scenes"):
            return res, "gemini"

        c_res, c_name = _call_openai_compat(sys_msg, user_msg)
        if c_res and c_res.get("scenes"):
            return c_res, c_name

    return None, f"local_hf_attempt_failed:{local_failure}" if local_failure else ""


def generate_validated_story(
    intent: StoryIntent,
    character_block: str,
    raw_research: Dict[str, Any],
    variation_seed: int = 0,
    interactive_chat: bool = False,
    story_mode: str = "auto",
    story_direction: str = "",
) -> Dict[str, Any]:
    """Generates and validates a concept-faithful, non-repetitive story for all downstream stages."""
    truth = validate_concept_truth(intent)
    normalized_mode = (story_mode or "auto").strip().lower()
    clean_facts = [] if normalized_mode in {"original_fiction", "fantasy"} else sanitize_research_facts(raw_research.get("facts") or [], intent, truth)

    llm_data, backend = _try_llm_story(
        intent,
        truth,
        clean_facts,
        character_block,
        variation_seed,
        interactive_chat,
        story_mode=story_mode,
        story_direction=story_direction,
    )
    model_attempt_backend = backend
    chosen_scenes: List[Dict[str, Any]] = []
    hook = ""
    model_quality_failures: List[str] = []

    if llm_data and isinstance(llm_data.get("scenes"), list):
        qc = validate_and_score_story(llm_data["scenes"], intent, truth, clean_facts)
        if qc["passed"]:
            chosen_scenes = llm_data["scenes"]
            hook = str(llm_data.get("hook") or chosen_scenes[0].get("narration", "")).strip()
        else:
            model_quality_failures.extend(qc["failures"])
            # One targeted local-model repair gets a chance to satisfy the
            # actual gate findings before the no-model fallback is considered.
            repair_direction = (
                f"{story_direction}\nQuality review findings to fix exactly: "
                f"{'; '.join(qc['failures'])}. Preserve verified facts, shorten narration to fit the duration, "
                "and return a complete corrected JSON story."
            ).strip()
            repaired, repaired_backend = _try_llm_story(
                intent,
                truth,
                clean_facts,
                character_block,
                variation_seed + 1,
                interactive_chat,
                story_mode=story_mode,
                story_direction=repair_direction,
            )
            if repaired and isinstance(repaired.get("scenes"), list):
                repaired_qc = validate_and_score_story(repaired["scenes"], intent, truth, clean_facts)
                if repaired_qc["passed"]:
                    llm_data, backend, qc = repaired, repaired_backend or backend, repaired_qc
                    chosen_scenes = repaired["scenes"]
                    hook = str(repaired.get("hook") or chosen_scenes[0].get("narration", "")).strip()
                else:
                    model_quality_failures.extend(f"repair: {failure}" for failure in repaired_qc["failures"])
            elif repaired_backend:
                model_quality_failures.append(repaired_backend)

    if not chosen_scenes:
        synth = _spoken_beats_for_concept(intent, truth, clean_facts, intent.language, variation_seed, normalized_mode)
        if synth is not None:
            hook, chosen_scenes = synth
            backend = "premise_story_architect"
        else:
            raise RuntimeError(
                "No configured language model produced a validated topic-specific story. "
                "Refusing to substitute a generic script; connect an enabled text model and retry."
            )

    qc_final = validate_and_score_story(chosen_scenes, intent, truth, clean_facts)
    hook_failure = "Opening hook is too generic or does not create a clear, concise curiosity gap."
    if hook_failure in qc_final["failures"]:
        hook = _repair_opening_hook(intent.clean_topic, chosen_scenes)
        qc_final = validate_and_score_story(chosen_scenes, intent, truth, clean_facts)
    if not qc_final["passed"]:
        details = [*qc_final["failures"]]
        if model_quality_failures:
            details.append("Local model story/repair failed its quality checks: " + "; ".join(dict.fromkeys(model_quality_failures))[:500])
        elif model_attempt_backend.startswith("local_hf_attempt_failed:"):
            details.append("Local model diagnostic: " + model_attempt_backend.removeprefix("local_hf_attempt_failed:")[:320])
        raise RuntimeError("Story quality gate rejected the script before rendering: " + "; ".join(details))
    return {
        "intent": intent.model_dump(),
        "concept_truth": truth.model_dump(),
        "hook": hook,
        "facts": clean_facts or ["No verified research facts were supplied; the script is a clearly labeled thought experiment."],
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
