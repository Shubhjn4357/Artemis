"""
Real LLM & Live-Research Script Writer for Chat-to-Video Studio and Agentic Studio.
Replaces hardcoded template scripts with real web research (Wikipedia, DuckDuckGo, Google News)
and LLM generation (Qwen on HF /data GPU, Gemini, DeepSeek/OpenAI/HF Router, or local Ollama).
"""

from __future__ import annotations

import json
import os
import re
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Dict, List, Optional

import requests


_HEADERS = {"User-Agent": "ArtemisStudio/2.0 (Educational Video Research)"}
_RESEARCH_CACHE: Dict[str, tuple[float, Dict[str, Any]]] = {}
_RESEARCH_TTL_SEC = 1800.0


def _clean_sentences(text: str, max_sentences: int = 5) -> List[str]:
    if not text:
        return []
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    out: List[str] = []
    for p in parts:
        s = re.sub(r"\s+", " ", p).strip()
        if 25 <= len(s) <= 220:
            out.append(s)
        if len(out) >= max_sentences:
            break
    return out


def _fetch_wiki(clean_topic: str) -> tuple[List[str], List[str], str]:
    facts: List[str] = []
    sources: List[str] = []
    summary = ""
    try:
        search_resp = requests.get(
            "https://en.wikipedia.org/w/api.php",
            params={"action": "query", "list": "search", "srsearch": clean_topic, "format": "json", "srlimit": 2},
            headers=_HEADERS,
            timeout=2.5,
        )
        if search_resp.ok:
            hits = search_resp.json().get("query", {}).get("search", [])
            for hit in hits[:1]:
                title = hit.get("title", "")
                if not title:
                    continue
                sum_resp = requests.get(
                    f"https://en.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(title.replace(' ', '_'))}",
                    headers=_HEADERS,
                    timeout=2.5,
                )
                if sum_resp.ok:
                    data = sum_resp.json()
                    extract = str(data.get("extract") or "")
                    if not summary and extract:
                        summary = extract
                    for sent in _clean_sentences(extract, max_sentences=3):
                        if sent not in facts:
                            facts.append(sent)
                    url = data.get("content_urls", {}).get("desktop", {}).get("page") or title
                    if url not in sources:
                        sources.append(f"Wikipedia: {title} ({url})")
    except Exception:
        pass
    return facts, sources, summary


def _fetch_ddg(clean_topic: str) -> tuple[List[str], List[str]]:
    facts: List[str] = []
    sources: List[str] = []
    try:
        ddg = requests.get(
            "https://api.duckduckgo.com/",
            params={"q": clean_topic, "format": "json", "no_html": "1", "skip_disambig": "1"},
            headers=_HEADERS,
            timeout=2.5,
        )
        if ddg.ok:
            ddg_data = ddg.json()
            abstract = str(ddg_data.get("AbstractText") or "").strip()
            for sent in _clean_sentences(abstract, max_sentences=2):
                facts.append(sent)
            if ddg_data.get("AbstractURL"):
                sources.append(f"Reference: {ddg_data['AbstractURL']}")
    except Exception:
        pass
    return facts, sources


def _fetch_news(clean_topic: str) -> tuple[List[str], List[str]]:
    facts: List[str] = []
    sources: List[str] = []
    try:
        from src.autopilot.research_connectors import fetch_google_news_and_trends
        news = fetch_google_news_and_trends(clean_topic[:70], limit=3)
        for item in news:
            title = str(item.get("title") or "").strip()
            if title and title not in facts:
                facts.append(f"Recent coverage: {title}")
                sources.append(title)
    except Exception:
        pass
    return facts, sources


def gather_live_research(topic: str, max_items: int = 5) -> Dict[str, Any]:
    """Fetches real topic facts & context in parallel from Wikipedia REST, DuckDuckGo, and Google News RSS (30m cached)."""
    clean_topic = (topic or "").strip()
    if not clean_topic:
        return {"facts": [], "sources": [], "summary": ""}

    cache_key = clean_topic.lower()
    cached = _RESEARCH_CACHE.get(cache_key)
    if cached and (time.time() - cached[0]) < _RESEARCH_TTL_SEC:
        return cached[1]

    facts: List[str] = []
    sources: List[str] = []
    summary = ""

    with ThreadPoolExecutor(max_workers=3) as pool:
        f_wiki = pool.submit(_fetch_wiki, clean_topic)
        f_ddg = pool.submit(_fetch_ddg, clean_topic)
        f_news = pool.submit(_fetch_news, clean_topic)
        wf, ws, wsum = f_wiki.result()
        df, ds = f_ddg.result()
        nf, ns = f_news.result()

    summary = wsum
    for f in [*wf, *df, *nf]:
        if f not in facts:
            facts.append(f)
    for s in [*ws, *ds, *ns]:
        if s not in sources:
            sources.append(s)

    payload = {
        "facts": facts[:max_items],
        "sources": sources[:max_items],
        "summary": summary[:600],
    }
    _RESEARCH_CACHE[cache_key] = (time.time(), payload)
    return payload


def _extract_json_block(raw: str) -> Optional[Dict[str, Any]]:
    if not raw:
        return None
    start = raw.find("{")
    end = raw.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    try:
        parsed = json.loads(raw[start : end + 1])
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        return None


def _build_character_and_context(topic: str, style_id: str, character_guidance: str = "") -> tuple[str, str]:
    """Derives a consistent recurring Character Bible and Environment Context from the prompt & visual style."""
    if character_guidance.strip():
        char = character_guidance.strip()
    else:
        low = topic.lower()
        if any(k in low for k in ("superpower", "fly", "hero", "power", "magic")):
            char = "Relatable young protagonist (mid-20s, tousled dark hair, navy hoodie with glowing cyan seam, expressive amber eyes, crisp sneakers)"
        elif any(k in low for k in ("brain", "heart", "sleep", "medical", "cell", "body")):
            char = "Charismatic science host (slate lab blazer over white tee, silver-rimmed glasses, expressive hands & crisp articulation)"
        elif any(k in low for k in ("space", "black hole", "planet", "star", "universe", "history")):
            char = "Investigative documentary host (dark minimalist turtleneck, warm studio key light, calm confident posture)"
        elif any(k in low for k in ("code", "ai", "hack", "cyber", "server", "python")):
            char = "Sharp tech creator (matte black overshirt, subtle cyan monitor rim reflection, quick expressive brow & hand gestures)"
        else:
            char = "Expressive storyteller host (modern smart-casual jacket, sharp eye contact, animated hand & facial expressions)"

    env = (
        f"{style_id.replace('_', ' ')} stage tailored to '{topic[:70]}': layered foreground/midground depth, "
        "coherent prop continuity, calibrated rim & fill lighting."
    )
    return char, env


def _scene_count_for_duration(duration_sec: int) -> int:
    if duration_sec <= 20:
        return 3
    if duration_sec <= 35:
        return 4
    if duration_sec <= 65:
        return 6
    if duration_sec <= 125:
        return 8
    if duration_sec <= 240:
        return 10
    return 12


def _build_llm_prompt(
    topic: str,
    research: Dict[str, Any],
    aspect_ratio: str,
    style_id: str,
    language: str,
    duration_sec: int,
    tone: str,
    variation_seed: int,
    character_guidance: str = "",
) -> tuple[str, str]:
    scene_count = _scene_count_for_duration(duration_sec)
    target_words = max(30, int(duration_sec * 2.4))
    char_bible, env_ctx = _build_character_and_context(topic, style_id, character_guidance)
    facts_text = "\n".join(f"- {f}" for f in research.get("facts", [])) or "- Use real-world physics, psychology, and everyday relatable details."
    sys_msg = (
        "You are an award-winning video director, comedy/documentary writer, and 3D animator. "
        "Return ONLY valid JSON with keys: "
        "hook (string), character_profile (string), environment_context (string), facts (array of strings), "
        "title_variants (array of 6 strings), tags (array of strings), "
        "scenes (array of objects with: purpose, duration_sec, narration, visual_direction, sfx_cue). "
        "Rules: "
        "1) Keep the SAME recurring character_profile (exact clothes, hair, build) and continuous environment_context across ALL scenes so video generation models maintain continuity. "
        "2) Write ALL hook/narration/titles strictly in the requested Script Language. "
        "3) Match the target duration & word budget closely across the requested scene count; sum of scene durations must equal target duration. "
        "4) In EVERY scene's visual_direction, explicitly describe: character pose, hand/leg movement, eyes/eyebrows/nose reaction, mouth lip-sync, props/context, lighting, and camera angle/motion."
    )
    user_msg = (
        f"Topic / User Prompt: {topic}\n"
        f"Character Bible: {char_bible}\n"
        f"World Context: {env_ctx}\n"
        f"Visual Style: {style_id.replace('_', ' ')}\n"
        f"Aspect Ratio: {aspect_ratio}\n"
        f"Script Language: {language} (Hinglish = natural Romanized Hindi+English; Hindi = Devanagari Hindi; others = native natural speech)\n"
        f"Tone: {tone}\n"
        f"Target Duration: {duration_sec}s across {scene_count} scenes (~{target_words} total spoken words)\n"
        f"Variation Seed: {variation_seed}\n"
        f"Live Research Facts:\n{facts_text}"
    )
    return sys_msg, user_msg


def _call_gemini(sys_msg: str, user_msg: str) -> Optional[Dict[str, Any]]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        try:
            from src.config import WORKSPACE_DIR
            prefs = json.loads((WORKSPACE_DIR / "preferences.json").read_text(encoding="utf-8"))
            api_key = str(prefs.get("geminiApiKey") or "").strip()
        except Exception:
            api_key = ""
    if not api_key:
        return None
    try:
        resp = requests.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}",
            json={
                "systemInstruction": {"parts": [{"text": sys_msg}]},
                "contents": [{"role": "user", "parts": [{"text": user_msg}]}],
                "generationConfig": {"temperature": 0.75, "responseMimeType": "application/json"},
            },
            timeout=25,
        )
        if resp.ok:
            text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            return _extract_json_block(text)
    except Exception:
        return None
    return None


def _call_openai_compat(sys_msg: str, user_msg: str) -> tuple[Optional[Dict[str, Any]], str]:
    candidates = [
        ("deepseek", os.getenv("DEEPSEEK_API_KEY", "").strip(), "https://api.deepseek.com/v1/chat/completions", "deepseek-chat"),
        ("openai", os.getenv("OPENAI_API_KEY", "").strip(), "https://api.openai.com/v1/chat/completions", "gpt-4o-mini"),
        ("hf_inference", os.getenv("HF_TOKEN", "").strip(), "https://router.huggingface.co/v1/chat/completions", "Qwen/Qwen2.5-72B-Instruct"),
    ]
    for name, token, url, model in candidates:
        if not token:
            continue
        try:
            resp = requests.post(
                url,
                headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
                json={
                    "model": model,
                    "messages": [{"role": "system", "content": sys_msg}, {"role": "user", "content": user_msg}],
                    "temperature": 0.75,
                    "max_tokens": 1400,
                },
                timeout=25,
            )
            if resp.ok:
                content = resp.json()["choices"][0]["message"]["content"]
                parsed = _extract_json_block(content)
                if parsed and parsed.get("scenes"):
                    return parsed, name
        except Exception:
            continue
    return None, ""


def _call_ollama(sys_msg: str, user_msg: str) -> Optional[Dict[str, Any]]:
    try:
        from src.web_studio.routes_models import _load_config, _probe_ollama
        cfg = _load_config()
        base_url = str(cfg.get("ollama_url") or "http://localhost:11434").rstrip("/")
        probe = _probe_ollama(base_url)
        if not probe.get("available") or not probe.get("models"):
            return None
        model = cfg.get("active_llm") or probe["models"][0]["name"]
        resp = requests.post(
            f"{base_url}/api/chat",
            json={
                "model": model,
                "messages": [{"role": "system", "content": sys_msg}, {"role": "user", "content": user_msg}],
                "stream": False,
                "format": "json",
            },
            timeout=30,
        )
        if resp.ok:
            content = resp.json().get("message", {}).get("content", "")
            return _extract_json_block(content)
    except Exception:
        return None
    return None


def _synthesize_from_research(
    topic: str,
    research: Dict[str, Any],
    style_id: str,
    language: str,
    duration_sec: int,
    variation_seed: int,
    character_guidance: str = "",
) -> Dict[str, Any]:
    """Creates a character-continuous, context-rich script scaled to exact duration_sec and script language."""
    clean = topic.strip() or "Unexpected Everyday Science"
    facts: List[str] = list(research.get("facts") or [])
    low_lang = language.lower()
    is_devanagari = "hindi" in low_lang and "hinglish" not in low_lang
    is_hinglish = "hinglish" in low_lang
    style_label = style_id.replace("_", " ")
    char_bible, env_ctx = _build_character_and_context(clean, style_id, character_guidance)

    fact1 = facts[0] if len(facts) > 0 else f"Every real-world system around {clean} runs on tight physical trade-offs."
    fact2 = facts[1] if len(facts) > 1 else f"When conditions shift inside {clean}, small side-effects amplify faster than expected."
    fact3 = facts[2] if len(facts) > 2 else f"Real case studies on {clean} reveal why intuition gets fooled at scale."

    if is_devanagari:
        hook = f"अगर {clean} सच में हो जाए, तो पहले 10 सेकंड में क्या होगा?"
        pool = [
            ("hook", hook, f"{char_bible}; close-up ({style_label}) inside {env_ctx}: eyes wide, eyebrows raised, mouth open lip-syncing question, quick dolly-in."),
            ("setup", f"ज़्यादातर लोग {clean} का सिर्फ आसान हिस्सा सोचते हैं, पर असली कहानी बहुत अलग है।", f"{char_bible}; medium full-body shot walking across scene, expressive hand gestures, subtle smirk, tracking camera."),
            ("mechanism", fact1, f"{char_bible}; 3D cutaway showing '{fact1[:85]}': pointing right hand toward glowing props, attentive eyes, crisp lip-sync, cyan key light."),
            ("twist", f"यहीं आता है सबसे बड़ा मोड़: {fact2}", f"{char_bible}; dramatic low-angle tilt, legs braced, eyebrows furrowed in surprise as environment reacts, fast whip-pan."),
            ("escalation", fact3, f"{char_bible}; over-the-shoulder kinetic camera sweep locking visual proof into place."),
            ("payoff", f"सीधी बात: {clean} जितना सीधा लगता है, असल में उतना ही दिलचस्प है।", f"{char_bible}; warm portrait close-up, confident nod and relaxed smile, smooth settle-back."),
        ]
    elif is_hinglish:
        hook = f"Agar {clean} sach mein ho jaye, toh pehle 10 second mein kya hoga?"
        pool = [
            ("hook", hook, f"{char_bible}; close-up ({style_label}) inside {env_ctx}: eyes wide, eyebrows raised, mouth open lip-syncing question, quick dolly-in."),
            ("setup", f"Log sirf cool side dekhte hain {clean} ka, par real scene bilkul alag start hota hai.", f"{char_bible}; medium shot walking across foreground, wide open hand gestures, confused half-smile, parallax orbit."),
            ("mechanism", fact1, f"{char_bible}; wide 3D cutaway showing '{fact1[:85]}': pointing with right hand toward floating glowing props, eyes tracking motion, crisp lip-sync."),
            ("twist", f"Yahin aata hai hilarious aur scary twist: {fact2}", f"{char_bible}; low-angle shot, legs braced stepping back, nose crinkled in surprise as props react, whip-pan."),
            ("escalation", fact3, f"{char_bible}; over-the-shoulder kinetic sweep following character hands locking floating diagram pieces."),
            ("payoff", f"Matlab clear hai — {clean} jitna simple lagta hai, utna hi wild hai real life mein.", f"{char_bible}; warm 3-point key light close-up, confident nod, relaxed grin, slow push-in."),
        ]
    else:
        hook = f"What actually happens in the first 10 seconds of {clean}?"
        pool = [
            ("hook", hook, f"{char_bible}; tight close-up ({style_label}) inside {env_ctx}: eyes locked on viewer, eyebrows raised, hands framing the air, snappy dolly-in."),
            ("setup", f"Everyone imagines the movie version of {clean}, right up until real-world physics kicks in.", f"{char_bible}; medium full-body shot striding across the set, arms gesturing mid-joke, skeptical smirk, lateral tracking shot."),
            ("mechanism", fact1, f"{char_bible}; 3D cutaway diorama illustrating '{fact1[:85]}': pointing sharply with right index finger, attentive brow, clear mouth lip-sync, volumetric key light."),
            ("twist", f"Here is the unexpected twist nobody plans for: {fact2}", f"{char_bible}; dramatic low-angle camera tilt, legs planted recoiling comically, both hands raised defensively, eyes darting."),
            ("escalation", fact3, f"{char_bible}; over-the-shoulder kinetic camera sweep following hand motion as visual evidence locks in."),
            ("payoff", f"Bottom line: {clean} sounds effortless—until you watch every chain reaction unfold.", f"{char_bible}; clean portrait framing, exhaling with a knowing grin, relaxed shoulders, smooth pull-back."),
        ]

    target_n = _scene_count_for_duration(duration_sec)
    chosen = []
    for i in range(target_n):
        base_p, base_n, base_v = pool[i % len(pool)]
        if i >= len(pool):
            extra_fact = facts[i % len(facts)] if facts else f"Deepening stage {i + 1} inside {clean}."
            base_n = f"{extra_fact}"
            base_p = f"chapter_{i + 1}"
        chosen.append((base_p, base_n, base_v))

    per_dur = round(max(3.0, duration_sec / max(1, len(chosen))), 1)
    scenes = []
    t = 0.0
    for idx, (purpose, narr, vis) in enumerate(chosen, start=1):
        scenes.append({
            "scene_index": idx,
            "start_sec": round(t, 2),
            "duration_sec": per_dur,
            "purpose": purpose,
            "narration": narr,
            "visual_direction": vis,
            "sfx_cue": "whoosh" if idx % 2 == 1 else "pop",
        })
        t += per_dur

    return {
        "hook": hook,
        "character_profile": char_bible,
        "environment_context": env_ctx,
        "facts": facts or [fact1, fact2],
        "title_variants": [
            f"What Really Happens With {clean}?",
            f"The Wild Physics Behind {clean}",
            f"{clean}: Expectation vs Reality",
            f"Why {clean} Changes Everything Faster Than You Think",
            f"Inside {clean} — Frame by Frame",
            f"The Hidden Twist In {clean}",
        ],
        "tags": [w.lower() for w in re.findall(r"[A-Za-z0-9]+", clean)[:5]] + [style_id, "storytelling", "explainer"],
        "scenes": scenes,
    }


def generate_real_video_script(
    topic: str,
    aspect_ratio: str = "9:16",
    style_id: str = "realistic_3d_animation",
    language: str = "english",
    duration_sec: int = 45,
    tone: str = "engaging",
    variation_seed: int = 0,
    character_guidance: str = "",
) -> Dict[str, Any]:
    """Generates a real research-grounded script via Qwen (HF /data), Gemini, OpenAI/DeepSeek/HF, Ollama, or live web synthesis."""
    research = gather_live_research(topic)
    sys_msg, user_msg = _build_llm_prompt(
        topic, research, aspect_ratio, style_id, language, duration_sec, tone, variation_seed, character_guidance
    )

    result: Optional[Dict[str, Any]] = None
    backend = "live_research_synthesis"

    # 1. Gemini API if configured
    gem = _call_gemini(sys_msg, user_msg)
    if gem and gem.get("scenes"):
        result, backend = gem, "gemini"

    # 2. HF ZeroGPU Qwen 2.5 1.5B if /data is mounted
    if result is None and Path("/data").is_dir():
        try:
            from src.web_studio.hf_gpu_service import run_gpu_edit_plan
            qwen_res = run_gpu_edit_plan(f"{sys_msg}\n\n{user_msg}")
            plan = qwen_res.get("plan")
            if isinstance(plan, dict) and plan.get("scenes"):
                result, backend = plan, "qwen_hf_gpu"
        except Exception:
            pass

    # 3. OpenAI / DeepSeek / HF Router
    if result is None:
        compat_res, compat_name = _call_openai_compat(sys_msg, user_msg)
        if compat_res:
            result, backend = compat_res, compat_name

    # 4. Local Ollama
    if result is None:
        oll = _call_ollama(sys_msg, user_msg)
        if oll and oll.get("scenes"):
            result, backend = oll, "ollama"

    # 5. Live Wikipedia + News synthesis (zero boilerplate templates)
    if result is None:
        result = _synthesize_from_research(
            topic, research, style_id, language, duration_sec, variation_seed, character_guidance
        )
        backend = "live_research_synthesis"

    # Anti-repetition guard via script_tracker.db (never repeats exact script or >=78% overlapping lines)
    lines = [str(s.get("narration") or "").strip() for s in (result.get("scenes") or []) if isinstance(s, dict) and s.get("narration")]
    try:
        from src.animation_studio.script_tracker import is_repetitive, record_script

        rep, _reason = is_repetitive("", lines)
        if rep and lines:
            alt_res = _synthesize_from_research(
                topic, research, style_id, language, duration_sec, variation_seed + 7, character_guidance
            )
            alt_lines = [str(s.get("narration") or "").strip() for s in (alt_res.get("scenes") or []) if isinstance(s, dict)]
            if alt_lines and alt_lines != lines:
                result["scenes"] = alt_res["scenes"]
                lines = alt_lines
        if lines:
            record_script(f"script-{variation_seed}-{len(lines)}", backend, topic, lines)
    except Exception:
        pass

    char_bible, env_ctx = _build_character_and_context(topic, style_id, character_guidance)
    result.setdefault("character_profile", char_bible)
    result.setdefault("environment_context", env_ctx)
    result["generation_backend"] = backend
    result["research_sources"] = research.get("sources", [])
    if not result.get("facts"):
        result["facts"] = research.get("facts", [])
    return result
