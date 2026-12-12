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
                    for sent in _clean_sentences(extract, max_sentences=6):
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
                source_url = str(item.get("url") or "").strip()
                sources.append(f"News: {title} ({source_url})" if source_url else title)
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
        "1) NEVER repeat the same sentence, opener, or phrasing across scenes. Every scene must advance the story with a new fact, twist, joke, or visual reveal. "
        "2) Start with a scroll-stopping 0-2s hook that creates an immediate curiosity gap. "
        "3) Keep the SAME recurring character_profile (exact clothes, hair, build) and continuous environment_context across ALL scenes. "
        "4) Write ALL hook/narration/titles strictly in the requested Script Language. "
        "5) Match the target duration & word budget closely across the requested scene count."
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


def _call_openuncensored(sys_msg: str, user_msg: str, story_mode: str = "auto") -> tuple[Optional[Dict[str, Any]], str]:
    """Use the configured OpenAI-compatible hosted catalogue; never exposes its key to the browser."""
    api_key = os.getenv("OPENUNCENSORED_API_KEY", "").strip()
    if not api_key:
        return None, ""
    try:
        from src.video_engine.llm_model_registry import choose_openuncensored_story_model
        model_id = choose_openuncensored_story_model(story_mode)
        if not model_id:
            return None, ""
        resp = requests.post(
            "https://api.openuncensored.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model_id,
                "messages": [{"role": "system", "content": sys_msg}, {"role": "user", "content": user_msg}],
                "temperature": 0.75,
                "max_tokens": 1800,
                "response_format": {"type": "json_object"},
                "routing": {"strategy": "quality"},
            },
            timeout=75,
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        parsed = _extract_json_block(content)
        if parsed and isinstance(parsed.get("scenes"), list):
            return parsed, f"openuncensored:{model_id}"
    except Exception:
        return None, ""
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
    """Synthesizes a concept-validated, non-boilerplate story grounded in cleaned research & StoryIntent."""
    from src.video_engine.characters import build_character_bible
    from src.video_engine.concept_validator import parse_story_intent
    from src.video_engine.story_intelligence import generate_validated_story

    intent = parse_story_intent(
        prompt=topic,
        style_id=style_id,
        language=language,
        duration_sec=float(duration_sec),
    )
    bible = build_character_bible(intent, project_id=f"synth{variation_seed}", seed=42 + variation_seed, character_guidance=character_guidance)
    validated = generate_validated_story(intent=intent, character_block=bible.canonical_prompt_block, raw_research=research, variation_seed=variation_seed)
    scenes = validated["scenes"]
    per_dur = round(max(3.0, duration_sec / max(1, len(scenes))), 1)
    formatted_scenes = []
    t = 0.0
    for idx, sc in enumerate(scenes, start=1):
        act = sc.get("action") or sc.get("visual_direction") or f"acts out {sc.get('purpose', 'beat')}"
        loc = sc.get("location") or "detailed studio stage"
        formatted_scenes.append({
            "scene_index": idx,
            "start_sec": round(t, 2),
            "duration_sec": per_dur,
            "purpose": sc.get("purpose", "beat"),
            "narration": sc.get("narration", ""),
            "action": act,
            "location": loc,
            "props": sc.get("props", []),
            "emotion": sc.get("emotion", "conversational"),
            "visual_direction": f"{bible.canonical_prompt_block}; {act} in {loc}.",
            "sfx_cue": "cinematic_hit" if idx == 1 else "whoosh",
        })
        t += per_dur

    return {
        "hook": validated["hook"],
        "character_profile": bible.canonical_prompt_block,
        "environment_context": formatted_scenes[0]["location"] if formatted_scenes else "studio stage",
        "facts": validated["facts"],
        "title_variants": validated.get("title_variants", []),
        "tags": validated.get("tags", []),
        "scenes": formatted_scenes,
        "intent": validated.get("intent"),
        "concept_truth": validated.get("concept_truth"),
        "quality_validation": validated.get("quality_validation"),
        "generation_backend": validated.get("generation_backend", "story_intelligence"),
        "research_sources": research.get("sources", []),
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
    interactive_chat: bool = False,
    research_context: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Unified script generator backed by StoryIntent, ConceptTruth validation, and live web research."""
    research = gather_live_research(topic)
    context = research_context if isinstance(research_context, dict) else {}
    evidence_rows = context.get("evidence") if isinstance(context.get("evidence"), list) else []
    context_facts: List[str] = []
    context_sources: List[str] = []
    for row in evidence_rows[:8]:
        if not isinstance(row, dict):
            continue
        title = re.sub(r"\s+", " ", str(row.get("title") or "")).strip()
        summary = re.sub(r"\s+", " ", str(row.get("description") or row.get("summary") or row.get("snippet") or "")).strip()
        fact = f"{title}: {summary}".strip(": ") if summary else title
        if 24 <= len(fact) <= 300 and fact not in context_facts:
            context_facts.append(fact)
        source = str(row.get("url") or "").strip()
        if source and source not in context_sources:
            context_sources.append(source)
    existing_facts = list(research.get("facts") or [])
    research["facts"] = (context_facts + [fact for fact in existing_facts if fact not in context_facts])[:8]
    research["sources"] = list(dict.fromkeys([*context_sources, *(research.get("sources") or [])]))[:8]
    from src.video_engine.characters import build_character_bible
    from src.video_engine.concept_validator import parse_story_intent
    from src.video_engine.story_intelligence import generate_validated_story

    intent = parse_story_intent(
        prompt=topic,
        style_id=style_id,
        language=language,
        duration_sec=float(duration_sec),
        aspect_ratio=aspect_ratio,
    )
    bible = build_character_bible(intent, project_id=f"gen{variation_seed}", seed=42 + variation_seed, character_guidance=character_guidance)
    validated = generate_validated_story(
        intent=intent,
        character_block=bible.canonical_prompt_block,
        raw_research=research,
        variation_seed=variation_seed,
        interactive_chat=interactive_chat,
        story_direction=str(context.get("story_direction") or ""),
    )
    scenes = validated["scenes"]
    per_dur = round(max(3.0, duration_sec / max(1, len(scenes))), 1)
    out_scenes = []
    t = 0.0
    for idx, sc in enumerate(scenes, start=1):
        d = float(sc.get("duration_sec") or per_dur)
        act = sc.get("action") or sc.get("visual_direction") or "acts clearly on beat"
        loc = sc.get("location") or "detailed foreground stage"
        out_scenes.append({
            "scene_index": idx,
            "start_sec": round(t, 2),
            "duration_sec": d,
            "purpose": sc.get("purpose", "beat"),
            "narration": sc.get("narration", ""),
            "action": act,
            "location": loc,
            "props": sc.get("props", []),
            "emotion": sc.get("emotion", "conversational"),
            "visual_direction": sc.get("visual_direction") or f"{bible.canonical_prompt_block}; {act} in {loc}.",
            "sfx_cue": "cinematic_hit" if idx == 1 else "whoosh",
        })
        t += d

    return {
        "hook": validated["hook"],
        "character_profile": bible.canonical_prompt_block,
        "environment_context": out_scenes[0]["location"] if out_scenes else "studio stage",
        "facts": validated["facts"],
        "title_variants": validated.get("title_variants", []),
        "tags": validated.get("tags", []),
        "scenes": out_scenes,
        "intent": validated.get("intent"),
        "concept_truth": validated.get("concept_truth"),
        "quality_validation": validated.get("quality_validation"),
        "generation_backend": validated.get("generation_backend", "story_intelligence"),
        "research_sources": research.get("sources", []),
    }
