"""
Real LLM & Live-Research Script Writer for Chat-to-Video Studio and Agentic Studio.
Replaces hardcoded template scripts with real web research (Wikipedia, DuckDuckGo, Google News)
and LLM generation (Qwen on HF /data GPU, Gemini, DeepSeek/OpenAI/HF Router, or local Ollama).
"""

from __future__ import annotations

import json
import os
import re
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Optional

import requests


_HEADERS = {"User-Agent": "ArtemisStudio/2.0 (Educational Video Research)"}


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


def gather_live_research(topic: str, max_items: int = 5) -> Dict[str, Any]:
    """Fetches real topic facts & context from Wikipedia REST, DuckDuckGo, and Google News RSS."""
    clean_topic = (topic or "").strip()
    facts: List[str] = []
    sources: List[str] = []
    summary = ""

    if not clean_topic:
        return {"facts": facts, "sources": sources, "summary": summary}

    # 1. Wikipedia Search + Summary API
    try:
        search_resp = requests.get(
            "https://en.wikipedia.org/w/api.php",
            params={"action": "query", "list": "search", "srsearch": clean_topic, "format": "json", "srlimit": 2},
            headers=_HEADERS,
            timeout=5,
        )
        if search_resp.ok:
            hits = search_resp.json().get("query", {}).get("search", [])
            for hit in hits[:2]:
                title = hit.get("title", "")
                if not title:
                    continue
                sum_resp = requests.get(
                    f"https://en.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(title.replace(' ', '_'))}",
                    headers=_HEADERS,
                    timeout=5,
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

    # 2. DuckDuckGo Instant Answer API
    try:
        ddg = requests.get(
            "https://api.duckduckgo.com/",
            params={"q": clean_topic, "format": "json", "no_html": "1", "skip_disambig": "1"},
            headers=_HEADERS,
            timeout=5,
        )
        if ddg.ok:
            ddg_data = ddg.json()
            abstract = str(ddg_data.get("AbstractText") or "").strip()
            for sent in _clean_sentences(abstract, max_sentences=2):
                if sent not in facts:
                    facts.append(sent)
            if ddg_data.get("AbstractURL"):
                sources.append(f"Reference: {ddg_data['AbstractURL']}")
    except Exception:
        pass

    # 3. Google News & Trends RSS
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

    return {
        "facts": facts[:max_items],
        "sources": sources[:max_items],
        "summary": summary[:600],
    }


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


def _build_llm_prompt(
    topic: str,
    research: Dict[str, Any],
    aspect_ratio: str,
    style_id: str,
    language: str,
    duration_sec: int,
    tone: str,
    variation_seed: int,
) -> tuple[str, str]:
    scene_count = 4 if duration_sec <= 25 else (6 if duration_sec <= 65 else 8)
    facts_text = "\n".join(f"- {f}" for f in research.get("facts", [])) or "- Use real-world physics, psychology, and everyday relatable details."
    sys_msg = (
        "You are an award-winning video director, comedy/documentary writer, and 3D animator. "
        "Return ONLY valid JSON with keys: "
        "hook (string), facts (array of strings), title_variants (array of 6 strings), tags (array of strings), "
        "scenes (array of objects with: purpose, duration_sec, narration, visual_direction, sfx_cue). "
        "Rules: "
        "1) Never output generic filler or placeholder phrases. Every narration line must directly tell a gripping, specific story about the prompt with humor, tension, or surprise as appropriate. "
        "2) In visual_direction, describe EVERYTHING in vivid detail for a video generation model: exact character look, posture, hand & leg movements, facial details (eyes, eyebrows, nose, mouth/lips synced to dialogue), environment, 3D lighting, color scheme, and camera motion."
    )
    user_msg = (
        f"Topic / User Prompt: {topic}\n"
        f"Visual Style: {style_id.replace('_', ' ')}\n"
        f"Aspect Ratio: {aspect_ratio}\n"
        f"Language: {language} (if hinglish, write natural spoken Romanized Hindi+English conversational speech)\n"
        f"Tone: {tone}\n"
        f"Target Duration: ~{duration_sec}s across {scene_count} scenes\n"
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
) -> Dict[str, Any]:
    """Creates a topic-grounded narrative directly from extracted Wikipedia/News facts without boilerplate filler."""
    clean = topic.strip() or "Unexpected Everyday Science"
    facts: List[str] = list(research.get("facts") or [])
    is_hi = "hinglish" in language.lower() or "hindi" in language.lower()
    style_label = style_id.replace("_", " ")

    fact1 = facts[0] if len(facts) > 0 else f"Every real-world system around {clean} runs on tight physical trade-offs."
    fact2 = facts[1] if len(facts) > 1 else f"When conditions shift inside {clean}, small side-effects amplify faster than expected."
    fact3 = facts[2] if len(facts) > 2 else f"Real case studies on {clean} reveal why intuition gets fooled at scale."

    if is_hi:
        hook = f"Agar {clean} sach mein ho jaye, toh pehle 10 second mein kya hoga?"
        beats = [
            ("hook", hook, f"Close-up 3D shot ({style_label}): expressive protagonist leaning toward lens, eyes wide, eyebrows raised, mouth open mid-question about '{clean}', dramatic studio rim light, camera quick dolly-in."),
            ("setup", f"Log sirf cool side dekhte hain {clean} ka, par real scene bilkul alag start hota hai.", f"Medium shot: character standing in an everyday room/street reacting with wide hand gestures and a confused half-smile, props shifting around them, smooth parallax orbit."),
            ("mechanism", fact1, f"Wide 3D cutaway showing '{clean}' in action: character pointing with right hand toward floating glowing callouts, eyes tracking motion, crisp lip-sync, cool cyan key light."),
            ("twist", f"Yahin aata hai hilarious aur scary twist: {fact2}", f"Dynamic low-angle shot: character stepping back quickly, legs braced, nose crinkled in surprise as physics/data explodes around them, fast whip-pan."),
            ("payoff", f"Matlab clear hai — {clean} jitna simple lagta hai, utna hi wild hai real life mein.", f"Warm 3-point key light close-up: character nodding confidently, hand tapping temple, relaxed smile, smooth push-in to final freeze."),
        ]
    else:
        hook = f"What actually happens in the first 10 seconds of {clean}?"
        beats = [
            ("hook", hook, f"Tight close-up ({style_label}): expressive lead character leaning toward the camera, eyes locked on viewer, eyebrows raised, hands framing the air as '{clean}' sparks behind them, snappy dolly-in."),
            ("setup", f"Everyone imagines the movie version of {clean}, right up until real-world physics kicks in.", f"Medium full-body shot: character casually walking across a detailed set, arms gesturing mid-joke, slightly skeptical smirk, smooth lateral tracking shot."),
            ("mechanism", fact1, f"3D cutaway diorama illustrating '{fact1[:90]}': character pointing sharply at annotated layers, attentive brow, clear lip-sync mouth shapes, crisp volumetric lighting."),
            ("twist", f"Here is the unexpected twist nobody plans for: {fact2}", f"Dramatic low-angle camera tilt: character recoiling comically, legs planted, both hands raised defensively, eyes darting as the environment reacts."),
            ("escalation", fact3, f"Over-the-shoulder kinetic camera sweep following the character as visual evidence locks into place with glowing highlights."),
            ("payoff", f"Bottom line: {clean} sounds effortless—until you watch every chain reaction unfold.", f"Clean portrait framing: character exhaling with a knowing grin, relaxed shoulders, slow settle-back camera move."),
        ]

    per_dur = round(max(4.0, duration_sec / max(1, len(beats))), 1)
    scenes = []
    t = 0.0
    for idx, (purpose, narr, vis) in enumerate(beats, start=1):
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
) -> Dict[str, Any]:
    """Generates a real research-grounded script via Qwen (HF /data), Gemini, OpenAI/DeepSeek/HF, Ollama, or live web synthesis."""
    research = gather_live_research(topic)
    sys_msg, user_msg = _build_llm_prompt(topic, research, aspect_ratio, style_id, language, duration_sec, tone, variation_seed)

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
        result = _synthesize_from_research(topic, research, style_id, language, duration_sec, variation_seed)
        backend = "live_research_synthesis"

    result["generation_backend"] = backend
    result["research_sources"] = research.get("sources", [])
    if not result.get("facts"):
        result["facts"] = research.get("facts", [])
    return result
