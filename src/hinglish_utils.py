"""
Hinglish Romanization and Dictionary Post-Processing Utility.
Provides transliteration from Devanagari script to clean phonetic Roman/Latin script
along with vocabulary normalization for Indian conversational code-switching.
"""

import re

# Comprehensive Devanagari to Roman phonetic transliteration mapping
DEV_VOWELS = {
    'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
    'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
    'अं': 'an', 'अः': 'ah', 'ँ': 'n'
}

DEV_MATRAS = {
    'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo',
    'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
    'ं': 'n', 'ः': 'h', '्': '', '़': ''
}

DEV_CONSONANTS = {
    'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
    'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
    'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
    'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
    'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
    'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
    'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
    'क्ष': 'ksh', 'त्र': 'tra', 'ज्ञ': 'gya',
    'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f'
}

# Common conversational words dictionary
HINGLISH_VOCAB_MAP = {
    "हाँ": "haan", "हां": "haan", "नहीं": "nahin", "नही": "nahin",
    "क्या": "kya", "कैसे": "kaise", "क्यों": "kyun", "क्यो": "kyun",
    "अच्छा": "achha", "अच्छी": "achhi", "अच्छे": "achhe",
    "भाई": "bhai", "यार": "yaar", "नमस्ते": "namaste", "धन्यवाद": "dhanyawad",
    "पैसा": "paisa", "पैसे": "paise", "काम": "kaam", "बात": "baat", "बातें": "baatein",
    "समझ": "samajh", "देखो": "dekho", "सुनों": "suno", "सुनो": "suno",
    "करो": "karo", "करना": "karna", "करते": "karte", "होगा": "hoga", "होगी": "hogi",
    "बहुत": "bahut", "सब": "sab", "लोग": "log", "लोगों": "logon",
    "वीडियो": "video", "फॉलो": "follow", "लाइक": "like", "शेयर": "share",
    "सब्सक्राइब": "subscribe", "दोस्तो": "dosto", "दोस्तों": "doston",
    "आज": "aaj", "कल": "kal", "समय": "samay", "जिंदगी": "zindagi",
    "बताओ": "batao", "बोल": "bol", "बोलो": "bolo", "लेकिन": "lekin",
    "मगर": "magar", "पर": "par", "और": "aur", "भी": "bhi", "तो": "to",
    "ये": "yeh", "यह": "yeh", "वो": "woh", "वह": "woh", "हम": "hum",
    "तुम": "tum", "आप": "aap", "मेरा": "mera", "मेरी": "meri", "मेरे": "mere",
    "तेरा": "tera", "तेरी": "teri", "तेरे": "tere", "उनका": "unka", "उनकी": "unki",
    "अपना": "apna", "अपनी": "apni", "अपने": "apne", "वाला": "wala", "वाली": "wali"
}


def transliterate_devanagari_to_roman(text: str) -> str:
    """
    Phonetically transliterates Devanagari text into clean Roman/Latin script.
    
    Args:
        text: Devanagari or mixed script string.
        
    Returns:
        str: Romanized Hinglish text.
    """
    words = text.split()
    converted_words = []
    punc_chars = '.,!?;:\'"()[]{}-—_…'

    for word in words:
        clean_w = word.strip(punc_chars)
        # Check dictionary first
        if clean_w in HINGLISH_VOCAB_MAP:
            # Preserve trailing punctuation
            prefix = word[:len(word) - len(word.lstrip(punc_chars))]
            suffix = word[len(word.rstrip(punc_chars)):]
            converted_words.append(prefix + HINGLISH_VOCAB_MAP[clean_w] + suffix)
            continue

        # Transliterate character by character
        roman_chars = []
        i = 0
        n = len(word)
        while i < n:
            ch = word[i]
            # Vowels
            if ch in DEV_VOWELS:
                roman_chars.append(DEV_VOWELS[ch])
                i += 1
            # Matras
            elif ch in DEV_MATRAS:
                roman_chars.append(DEV_MATRAS[ch])
                i += 1
            # Consonants
            elif ch in DEV_CONSONANTS:
                base = DEV_CONSONANTS[ch]
                # Lookahead for matra or halant
                if i + 1 < n and word[i + 1] in DEV_MATRAS:
                    roman_chars.append(base)
                else:
                    # Inherent 'a' if not at the very end of word
                    inherent = 'a' if (i + 1 < n and word[i + 1] in DEV_CONSONANTS) else ''
                    roman_chars.append(base + inherent)
                i += 1
            else:
                roman_chars.append(ch)
                i += 1

        converted_words.append("".join(roman_chars))

    return " ".join(converted_words)


def clean_hinglish_text(text: str) -> str:
    """
    Normalizes Hinglish text: converts any stray Devanagari characters,
    cleans punctuation spacing, and applies common Hinglish colloquial fixes.
    
    Args:
        text: Source text.
        
    Returns:
        str: Clean Romanized Hinglish text.
    """
    # Check if text contains Devanagari range (0x0900 to 0x097F)
    has_devanagari = bool(re.search(r'[\u0900-\u097F]', text))
    if has_devanagari:
        text = transliterate_devanagari_to_roman(text)

    # Post-clean duplicate spaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text
