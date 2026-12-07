"""
Unit tests for the contextual emoji and power-word caption annotation engine.
"""

import pytest
from src.emoji_captions import (
    annotate_caption_words,
    normalize_token,
    EMOJI_KEYWORD_MAP,
    POWER_WORDS,
)


def test_normalize_token():
    assert normalize_token("Hello,") == "hello"
    assert normalize_token("$100k!") == "100k"
    assert normalize_token("50%") == "50%"
    assert normalize_token("  ROCKET!! ") == "rocket"


def test_emoji_placement_and_pacing():
    sample_words = [
        {"word": "This"},
        {"word": "is"},
        {"word": "a"},
        {"word": "rocket"},        # idx 3: emoji 🚀
        {"word": "going"},
        {"word": "to"},
        {"word": "the"},
        {"word": "moon"},
        {"word": "making"},
        {"word": "lots"},
        {"word": "of"},
        {"word": "money"},         # idx 11: emoji 💰 (gap > 3)
    ]
    emoji_map, emphasis = annotate_caption_words(sample_words, enable_emoji=True)

    assert 3 in emoji_map
    assert emoji_map[3] == "🚀"
    assert 11 in emoji_map
    assert emoji_map[11] == "💰"
    assert 3 in emphasis
    assert 11 in emphasis


def test_anti_spam_min_word_gap():
    # If two emoji words occur back to back, the second one should be skipped
    words = [
        {"word": "money"},          # idx 0: 💰
        {"word": "fire"},           # idx 1: gap is only 1 (< min_word_gap=3) -> skipped
        {"word": "the"},
        {"word": "blue"},
        {"word": "car"},            # idx 4: gap is 4 >= 3 -> 🚗
    ]
    emoji_map, _ = annotate_caption_words(words, min_word_gap=3)
    assert 0 in emoji_map
    assert 1 not in emoji_map       # Skipped due to min_word_gap
    assert 4 in emoji_map


def test_power_words_emphasis():
    words = [
        {"word": "This"},
        {"word": "is"},
        {"word": "an"},
        {"word": "insane"},         # Power word
        {"word": "secret"},         # Power word
        {"word": "with"},
        {"word": "100%"},           # Numeric / percentage
    ]
    _, emphasis = annotate_caption_words(words, enable_emoji=False, enable_emphasis=True)
    assert 3 in emphasis
    assert 4 in emphasis
    assert 6 in emphasis
    assert 0 not in emphasis


def test_hinglish_keywords():
    words = [
        {"word": "arre"},
        {"word": "bhai"},           # Hinglish: 🤝
        {"word": "ye"},
        {"word": "crore"},          # Hinglish: 💰
        {"word": "ka"},
        {"word": "dhamaka"},        # Hinglish: 💥
        {"word": "hai"},
    ]
    emoji_map, emphasis = annotate_caption_words(words, min_word_gap=1)
    assert emoji_map.get(1) == "🤝"
    assert emoji_map.get(3) == "💰"
    assert emoji_map.get(5) == "💥"
