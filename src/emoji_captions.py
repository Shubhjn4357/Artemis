"""
Contextual emoji and keyword-emphasis annotation for burned video captions.
Optimized for 0-RAM execution on Windows 11 CPU, supporting English and Hinglish.

Provides deterministic emoji placement and power-word emphasis without AI/LLM overhead.
Enforces strict rate-limiting to keep short-form captions professional and high-engagement.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Set, Tuple


# Curated keyword -> emoji mapping.
# Keys are lowercase alphanumeric tokens.
# Supports both English and common Hinglish/Hindi romanized terms for viral shorts.
EMOJI_KEYWORD_MAP: Dict[str, str] = {
    # Money & Business
    "money": "💰", "cash": "💵", "dollar": "💵", "dollars": "💵", "rich": "🤑",
    "wealth": "💰", "wealthy": "💰", "millionaire": "🤑", "billionaire": "🤑",
    "million": "💰", "billion": "💰", "crore": "💰", "lakh": "💵", "paisa": "💸",
    "profit": "📈", "revenue": "📈", "income": "💵", "salary": "💸", "price": "🏷️",
    "cost": "💲", "free": "🆓", "invest": "📊", "investment": "📊", "stock": "📈",
    "crypto": "🪙", "bitcoin": "₿", "business": "💼", "company": "🏢", "startup": "🚀",
    "deal": "🤝", "sale": "🛒", "buy": "🛒", "sell": "💸", "bank": "🏦", "tax": "🧾",
    
    # Growth, Success & Winning
    "growth": "📈", "grow": "📈", "scale": "📊", "success": "🏆", "successful": "🏆",
    "win": "🏆", "winning": "🏆", "winner": "🥇", "won": "🏆", "goal": "🎯",
    "target": "🎯", "achieve": "✅", "result": "✅", "best": "🥇", "first": "🥇",
    "top": "⬆️", "champion": "🏆", "level": "🆙", "upgrade": "⬆️", "boost": "🚀",
    "rocket": "🚀", "jeet": "🏆", "kamaal": "🤩", "shandar": "🌟",

    # Ideas, Mind & Learning
    "idea": "💡", "ideas": "💡", "think": "🤔", "thought": "💭", "smart": "🧠",
    "genius": "🧠", "brain": "🧠", "mind": "🧠", "learn": "📚", "knowledge": "🧠",
    "secret": "🤫", "truth": "💯", "fact": "📌", "facts": "💯", "focus": "🎯",
    "discover": "🔍", "soch": "🤔", "sach": "💯", "dimag": "🧠",

    # Emotion, Hype & Impact
    "love": "❤️", "heart": "❤️", "amazing": "🤩", "incredible": "🤯", "insane": "🤯",
    "crazy": "🤯", "wow": "😮", "shocking": "😱", "fire": "🔥", "lit": "🔥",
    "cool": "😎", "perfect": "👌", "epic": "🤩", "magic": "✨", "power": "⚡",
    "powerful": "💪", "strong": "💪", "danger": "⚠️", "warning": "⚠️", "boom": "💥",
    "explode": "💥", "dhamaka": "💥", "zabardast": "🔥",

    # Time & Speed
    "time": "⏰", "today": "📅", "tomorrow": "📅", "now": "⏰", "fast": "⚡",
    "quick": "⚡", "instantly": "⚡", "minute": "⏱️", "hour": "⏰", "day": "📅",
    "year": "📆", "future": "🔮", "jaldi": "⚡", "aaj": "📅",

    # People & Social
    "people": "👥", "team": "🤝", "family": "👨‍👩‍👧", "friend": "🫂", "friends": "🫂",
    "everyone": "🙌", "you": "👉", "audience": "👀", "followers": "📲", "subscribe": "🔔",
    "viral": "📈", "famous": "🌟", "boss": "💼", "bhai": "🤝", "dost": "🫂", "yaar": "🫂",

    # Tech & Lifestyle
    "ai": "🤖", "robot": "🤖", "tech": "💻", "technology": "💻", "computer": "💻",
    "phone": "📱", "internet": "🌐", "data": "📊", "code": "👨‍💻", "world": "🌍",
    "game": "🎮", "music": "🎵", "video": "🎬", "car": "🚗", "home": "🏠", "key": "🔑",
}

# High-impact power words that trigger emphasis styling
POWER_WORDS: Set[str] = {
    "never", "always", "everything", "nothing", "everyone", "nobody", "best",
    "worst", "most", "biggest", "huge", "massive", "tiny", "every", "only",
    "first", "last", "free", "now", "today", "instantly", "forever", "guaranteed",
    "proven", "secret", "truth", "fact", "actually", "exactly", "must", "need",
    "stop", "warning", "danger", "critical", "key", "important", "remember",
    "mistake", "wrong", "right", "perfect", "ultimate", "powerful", "insane",
    "crazy", "incredible", "amazing", "shocking", "viral", "million", "billion",
    "thousand", "percent", "double", "triple", "crore", "lakh", "zaroori", "dhyan",
}

_NORMALIZE_RE = re.compile(r"[^a-z0-9%]+")
_NUMBER_RE = re.compile(r"\d")


def normalize_token(text: str) -> str:
    """
    Lowercase a word and remove surrounding punctuation characters.
    
    Args:
        text: Raw word string.
        
    Returns:
        str: Clean lowercase alphanumeric token.
    """
    return _NORMALIZE_RE.sub("", (text or "").lower())


def _singularize(token: str) -> str:
    """
    Heuristic singularization to match plurals against keyword map.
    
    Args:
        token: Normalized token.
        
    Returns:
        str: Singular form candidate.
    """
    if len(token) > 4 and token.endswith("ies"):
        return token[:-3] + "y"
    if len(token) > 4 and token.endswith("es") and not token.endswith("ses"):
        return token[:-2]
    if len(token) > 3 and token.endswith("s") and not token.endswith("ss"):
        return token[:-1]
    return token


def _lookup_emoji(token: str, lookup: Dict[str, str]) -> Optional[str]:
    """
    Looks up matching emoji for a token, checking singular variants if needed.
    """
    if not token:
        return None
    if token in lookup:
        return lookup[token]
    singular = _singularize(token)
    if singular != token and singular in lookup:
        return lookup[singular]
    return None


def annotate_caption_words(
    words: List[Dict[str, Any]],
    custom_cues: Optional[List[Dict[str, str]]] = None,
    *,
    enable_emoji: bool = True,
    enable_emphasis: bool = True,
    max_emojis: int = 8,
    min_word_gap: int = 3,
    repeat_gap: int = 8,
) -> Tuple[Dict[int, str], Set[int]]:
    """
    Annotates a list of word dictionaries with contextual emojis and emphasis flags.
    
    Args:
        words: List of dicts with 'word' or 'text' key.
        custom_cues: Optional extra keyword-to-emoji mappings.
        enable_emoji: Whether to inject emojis.
        enable_emphasis: Whether to mark power words and numbers.
        max_emojis: Maximum emojis per clip.
        min_word_gap: Minimum words between consecutive emojis.
        repeat_gap: Minimum words before repeating the same emoji.
        
    Returns:
        Tuple[Dict[int, str], Set[int]]:
            - emoji_by_index: Mapping of word index to emoji string.
            - emphasis_indices: Set of word indices that should have emphasis color.
    """
    emoji_by_index: Dict[int, str] = {}
    emphasis_indices: Set[int] = set()

    if not words:
        return emoji_by_index, emphasis_indices

    lookup = dict(EMOJI_KEYWORD_MAP)
    if custom_cues:
        for cue in custom_cues:
            kw = normalize_token(cue.get("keyword", ""))
            em = cue.get("emoji", "").strip()
            if kw and em:
                lookup[kw] = em

    last_emoji_word = -(min_word_gap + 1)
    recent_emoji: Dict[str, int] = {}
    emoji_count = 0

    for idx, word_item in enumerate(words):
        raw = str(word_item.get("word") or word_item.get("text") or "")
        token = normalize_token(raw)
        if not token:
            continue

        is_number = bool(_NUMBER_RE.search(token))
        emoji = _lookup_emoji(token, lookup) if enable_emoji else None

        # Determine emphasis: emoji words, power words, or numeric/percentage tokens
        if enable_emphasis and (emoji or token in POWER_WORDS or is_number):
            emphasis_indices.add(idx)

        # Enforce emoji frequency and anti-spam spacing rules
        if not emoji or emoji_count >= max_emojis:
            continue
        if idx - last_emoji_word < min_word_gap:
            continue
        if idx - recent_emoji.get(emoji, -(repeat_gap + 1)) < repeat_gap:
            continue

        emoji_by_index[idx] = emoji
        emphasis_indices.add(idx)
        last_emoji_word = idx
        recent_emoji[emoji] = idx
        emoji_count += 1

    return emoji_by_index, emphasis_indices
