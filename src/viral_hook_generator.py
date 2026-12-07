"""
Context-Aware Viral Hook & Title Generator for YouTube Shorts.
Derives high-CTR titles and visual top-banner hooks from:
1. Spoken audio transcripts (Whisper)
2. Live chat hype velocity & spike keywords
3. Streamer identity and creator profiles (IShowSpeed, Kai Cenat, Typical Gamer, etc.)
4. Spoken language detection (Hindi, Hinglish, English)
"""

import re
from typing import Any, Dict, List, Optional, Tuple

HINDI_HOOK_TEMPLATES = [
    "WAIT FOR THE END 😭",
    "BHAI YEH KYA HO GAYA 💀",
    "YEH KAISE HUA?! 🤯",
    "BRO NE YEH KYA KAR DIYA 😂",
    "ASLI MAZA TOH ABHI AAYEGA 🔥",
    "ISNE TOH SYSTEM HANG KAR DIYA 💥",
    "LAST MEIN JO HUA DEKHO 😱",
    "KISI KO UMEED NAHI THI 🚗💨",
]

ENGLISH_HOOK_TEMPLATES = [
    "WAIT FOR THE END 😭",
    "BRO REALLY THOUGHT 💀",
    "NO WAY THIS JUST HAPPENED 🤯",
    "IS HE ACTUALLY HACKING?! 😱",
    "THE HARDEST MOMENT EVER 🔥",
    "HE THOUGHT HE WAS SAFE 😂",
    "WHAT HAPPENS NEXT WILL SHOCK YOU 🚗💨",
    "THAT ENDING WAS CRAZY 💀",
]

CHAT_KEYWORD_HOOKS = {
    ("lmao", "lol", "haha", "xd", "rofl", "haso"): [
        "BRO COULD NOT STOP LAUGHING 😂",
        "CANNOT STOP LAUGHING 😭💀",
        "FUNNIEST MOMENT EVER 🤣",
    ],
    ("omg", "wtf", "hacker", "aimbot", "god", "insane", "cheater"): [
        "IS HE ACTUALLY HACKING?! 🤯",
        "NO WAY HE HIT THAT SHOT 😱",
        "UNREAL MOMENT RIGHT HERE 🔥",
    ],
    ("rip", "f", "dead", "nooo", "lose", "died", "wasted"): [
        "WAIT FOR THE ENDING 💀",
        "BRO DID NOT SURVIVE 😭",
        "THAT ENDING HURT 💀",
    ],
    ("clutch", "win", "op", "gg", "carry", "pro"): [
        "THE ULTIMATE CLUTCH MOMENT 🔥",
        "BRO WENT FULL GOD MODE ⚡",
        "HOW DID HE PULL THIS OFF?! 🏆",
    ],
}

CREATOR_PROFILES = {
    "ishowspeed": {
        "primary_tag": "#IShowSpeed",
        "extra_hashtags": "#IShowSpeed #Speed #SpeedLive",
        "tags": ["IShowSpeed", "Speed", "Speed Live", "IShowSpeed GTA 6", "Speed Clips", "Speed Moments"],
        "emoji": "⚡"
    },
    "speed": {
        "primary_tag": "#IShowSpeed",
        "extra_hashtags": "#IShowSpeed #Speed #SpeedLive",
        "tags": ["IShowSpeed", "Speed", "Speed Live", "IShowSpeed GTA 6", "Speed Clips", "Speed Moments"],
        "emoji": "⚡"
    },
    "kai cenat": {
        "primary_tag": "#KaiCenat",
        "extra_hashtags": "#KaiCenat #KaiLive #AMP",
        "tags": ["Kai Cenat", "KaiCenat", "Kai Cenat GTA 6", "Kai Live", "AMP"],
        "emoji": "🔥"
    },
    "typical gamer": {
        "primary_tag": "#TypicalGamer",
        "extra_hashtags": "#TypicalGamer #TG #TGLive",
        "tags": ["Typical Gamer", "TypicalGamer", "TG", "Typical Gamer GTA 6", "TG Clips"],
        "emoji": "🎮"
    },
    "mythpat": {
        "primary_tag": "#Mythpat",
        "extra_hashtags": "#Mythpat #MythpatLive #GTA6India",
        "tags": ["Mythpat", "Mythpat GTA 6", "Mythpat Live", "Mythpat Gaming"],
        "emoji": "🤣"
    },
    "techno gamerz": {
        "primary_tag": "#TechnoGamerz",
        "extra_hashtags": "#TechnoGamerz #Ujjwal #UjjwalGamer",
        "tags": ["Techno Gamerz", "Ujjwal", "Techno Gamerz GTA", "TechnoGamerz Live"],
        "emoji": "💥"
    },
    "flightreacts": {
        "primary_tag": "#FlightReacts",
        "extra_hashtags": "#FlightReacts #Flight #FTC",
        "tags": ["FlightReacts", "Flight", "FlightReacts Live", "Flight Reactions", "FTC"],
        "emoji": "🐬"
    },
    "battleking": {
        "primary_tag": "#BattleKing",
        "extra_hashtags": "#BattleKing #GTA6Hindi #GTA6India",
        "tags": ["BattleKing", "GTA 6 Hindi", "GTA 6 India", "BattleKing Live"],
        "emoji": "🔥"
    }
}


def sanitize_text(text: str) -> str:
    """Removes unsupported special characters while preserving punctuation and emojis."""
    return re.sub(r"[\r\n\t]+", " ", text).strip()


def get_creator_meta(streamer_name: str) -> Dict[str, Any]:
    """Retrieves creator-specific hashtag and tagging profiles."""
    norm = streamer_name.lower().strip()
    for key, profile in CREATOR_PROFILES.items():
        if key in norm:
            return profile

    # Fallback dynamic tag for any streamer
    alnum_tag = "#" + "".join(ch for ch in streamer_name.title() if ch.isalnum())
    return {
        "primary_tag": alnum_tag,
        "extra_hashtags": f"{alnum_tag} #LiveStream",
        "tags": [streamer_name, f"{streamer_name} Live", f"{streamer_name} Clips"],
        "emoji": "🔥"
    }


def generate_viral_hook_and_title(
    streamer_name: str,
    spike_keywords: List[str],
    detected_lang: str = "en",
    transcript_text: str = "",
    game_title: str = "GTA 6"
) -> Dict[str, Any]:
    """
    Generates tailored visual hook text, creator-specific tags, and high-CTR title.
    """
    from typing import Any
    is_hindi_hinglish = detected_lang in ["hi", "hinglish"] or any(
        w in transcript_text.lower() for w in ["bhai", "kya", "kar", "gaya", "dekh", "arrey", "yaar", "yeh"]
    )

    clean_streamer = streamer_name.strip().title()
    text_corpus = (" ".join(spike_keywords) + " " + transcript_text).lower()

    # Match emotion to specific hook
    selected_hook = None
    for triggers, hooks in CHAT_KEYWORD_HOOKS.items():
        if any(trig in text_corpus for trig in triggers):
            selected_hook = hooks[0]
            break

    if not selected_hook:
        if is_hindi_hinglish:
            selected_hook = HINDI_HOOK_TEMPLATES[hash(clean_streamer) % len(HINDI_HOOK_TEMPLATES)]
        else:
            selected_hook = ENGLISH_HOOK_TEMPLATES[hash(clean_streamer) % len(ENGLISH_HOOK_TEMPLATES)]

    creator_meta = get_creator_meta(clean_streamer)
    primary_tag = creator_meta["primary_tag"]
    extra_hashtags = creator_meta["extra_hashtags"]
    emoji = creator_meta["emoji"]

    badge_text = f"🔴 {clean_streamer.upper()} {primary_tag}"
    keyword_highlight = spike_keywords[0].upper() if spike_keywords else "INSANE"

    # Formulate high-CTR YouTube Video Title (< 70 chars for mobile feed)
    if is_hindi_hinglish:
        title = f"{clean_streamer} CRAZY MOMENT! {keyword_highlight} 😭 {primary_tag} #Shorts"
    else:
        title = f"{clean_streamer} {keyword_highlight} MOMENT! {emoji} {primary_tag} #Shorts"

    if len(title) > 65:
        title = f"{clean_streamer} {selected_hook[:20]} {emoji} {primary_tag} #Shorts"

    description = (
        f"{selected_hook}\n\n"
        f"Insane live moment of {clean_streamer} playing {game_title}!\n"
        f"Chat reaction: {' '.join(spike_keywords[:4])}\n\n"
        f"Subscribe to @lifetale.official for more viral gaming moments!\n\n"
        f"{extra_hashtags} #Shorts #Gaming #{game_title.replace(' ', '')} #Viral"
    )

    tags = list(dict.fromkeys(creator_meta["tags"] + ["Shorts", "Gaming", game_title, clean_streamer, "Viral", "Clips"]))

    return {
        "hook_text": selected_hook,
        "badge_text": badge_text,
        "title": sanitize_text(title),
        "description": description,
        "tags": tags,
    }
