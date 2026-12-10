"""
Trend Finder Bridge for NEXUS Autopilot Discovery.
Integrates the 8-pillar (40-niche) A-H seed registry, GDELT DOC 2.0, domain trust scoring,
publisher corroboration, approved_feeds.json ingestion, and Lemo-Opuscar style/mode mapping.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

import requests

from src.config import WORKSPACE_DIR

TREND_OUTPUT_DIR = WORKSPACE_DIR / "trend_output"

TREND_CATEGORIES: Dict[str, List[Dict[str, str]]] = {
    "A": [
        {"niche": "What-If Physics & Impossible Scenarios", "category": "What If & Future Science", "subreddit": "AskScience", "rss": "https://www.sciencedaily.com/rss/top/science.xml", "query": "what if physics gravity time black holes impossible science scenarios"},
        {"niche": "Space What-Ifs & Cosmic Mysteries", "category": "What If & Future Science", "subreddit": "space", "rss": "https://www.nasa.gov/news-release/feed/", "query": "space discoveries exoplanets black holes cosmic mysteries future missions"},
        {"niche": "Human Body & Biological Limits", "category": "What If & Future Science", "subreddit": "biology", "rss": "https://www.sciencedaily.com/rss/mind_brain.xml", "query": "human body extreme limits biology neuroscience surprising experiments"},
        {"niche": "AI Futures & Future Technology", "category": "What If & Future Science", "subreddit": "Futurology", "rss": "https://www.bbc.com/future/feed.rss", "query": "AI future scenarios robotics emerging technology future of humanity"},
        {"niche": "Climate & Extreme Earth Scenarios", "category": "What If & Future Science", "subreddit": "climate", "rss": "https://www.bbc.com/future/feed.rss", "query": "extreme climate Earth scenarios oceans atmosphere climate science"},
    ],
    "B": [
        {"niche": "Ancient Battles & Turning Points", "category": "Historical Battles & Conflicts", "subreddit": "AskHistorians", "rss": "https://www.smithsonianmag.com/rss/history/", "query": "ancient battles historical turning points empires military history"},
        {"niche": "Medieval Battles & Kingdom Rivalries", "category": "Historical Battles & Conflicts", "subreddit": "MedievalHistory", "rss": "https://daily.jstor.org/feed/", "query": "medieval battles kingdoms rivalries castles historical campaigns"},
        {"niche": "World War History & Historical Context", "category": "Historical Battles & Conflicts", "subreddit": "AskHistorians", "rss": "https://www.smithsonianmag.com/rss/history/", "query": "World War history causes turning points historical context"},
        {"niche": "Naval History & Exploration", "category": "Historical Battles & Conflicts", "subreddit": "History", "rss": "https://daily.jstor.org/feed/", "query": "naval history historic sea battles exploration maritime history"},
        {"niche": "Historical Rivalries & Famous Leaders", "category": "Historical Battles & Conflicts", "subreddit": "history", "rss": "https://www.smithsonianmag.com/rss/history/", "query": "historical rivalries famous leaders political conflicts leadership decisions"},
    ],
    "C": [
        {"niche": "Strategy & Military History", "category": "Strategy & Tactics", "subreddit": "WarCollege", "rss": "https://warontherocks.com/feed/", "query": "military history grand strategy doctrine historical strategic decisions"},
        {"niche": "Chess Strategy & Legendary Rivalries", "category": "Strategy & Tactics", "subreddit": "chess", "rss": "https://feeds.bbci.co.uk/sport/rss.xml", "query": "chess strategy grandmasters rivalries game theory famous matches"},
        {"niche": "Sports Tactics & Match Analysis", "category": "Strategy & Tactics", "subreddit": "sports", "rss": "https://feeds.bbci.co.uk/sport/rss.xml", "query": "sports tactics strategy formations coaching match analysis"},
        {"niche": "Diplomacy & Geopolitical Strategy", "category": "Strategy & Tactics", "subreddit": "geopolitics", "rss": "https://warontherocks.com/feed/", "query": "diplomacy geopolitical strategy alliances negotiations historical decisions"},
        {"niche": "Game Theory & Decision Science", "category": "Strategy & Tactics", "subreddit": "AskSocialScience", "rss": "https://www.sciencedaily.com/rss/top/society.xml", "query": "game theory decision science cooperation competition strategic dilemmas"},
    ],
    "D": [
        {"niche": "Viral Internet Stories & Memes", "category": "Current Trends & Viral Stories", "subreddit": "OutOfTheLoop", "rss": "https://www.theverge.com/rss/index.xml", "query": "viral internet trends memes online culture stories explained"},
        {"niche": "Current Science Discoveries", "category": "Current Trends & Viral Stories", "subreddit": "science", "rss": "https://www.sciencedaily.com/rss/top/science.xml", "query": "latest science discoveries research breakthrough new study"},
        {"niche": "AI & Technology Launches", "category": "Current Trends & Viral Stories", "subreddit": "artificial", "rss": "https://www.theverge.com/rss/index.xml", "query": "new AI technology launches products breakthroughs tools"},
        {"niche": "Internet Mysteries & Digital Incidents", "category": "Current Trends & Viral Stories", "subreddit": "technology", "rss": "https://krebsonsecurity.com/feed/", "query": "internet mystery cybersecurity incident online scam digital investigation"},
        {"niche": "Current World Stories With Historical Context", "category": "Current Trends & Viral Stories", "subreddit": "worldnews", "rss": "https://feeds.bbci.co.uk/news/world/rss.xml", "query": "major world news stories historical context explainers"},
    ],
    "E": [
        {"niche": "Rise & Fall of Empires", "category": "Empires & Alternate History", "subreddit": "history", "rss": "https://www.smithsonianmag.com/rss/history/", "query": "rise and fall of empires civilization collapse historical causes"},
        {"niche": "Lost Civilizations & Archaeology", "category": "Empires & Alternate History", "subreddit": "Archaeology", "rss": "https://daily.jstor.org/feed/", "query": "archaeological discoveries lost civilizations ancient cities artifacts"},
        {"niche": "Alternate History & Counterfactuals", "category": "Empires & Alternate History", "subreddit": "AlternateHistory", "rss": "https://www.smithsonianmag.com/rss/history/", "query": "alternate history counterfactual history what if historical turning points"},
        {"niche": "Mythology & Legendary Figures", "category": "Empires & Alternate History", "subreddit": "mythology", "rss": "https://daily.jstor.org/feed/", "query": "world mythology legendary figures ancient myths cultural origins"},
        {"niche": "Ancient Inventions & Forgotten Knowledge", "category": "Empires & Alternate History", "subreddit": "AskHistorians", "rss": "https://www.smithsonianmag.com/rss/history/", "query": "ancient inventions forgotten technology historical engineering"},
    ],
    "F": [
        {"niche": "Animal Adaptations & Evolution", "category": "Nature & Survival", "subreddit": "natureismetal", "rss": "https://www.sciencedaily.com/rss/top/science.xml", "query": "animal adaptations evolution unusual survival behaviors"},
        {"niche": "Deep Ocean & Unknown Life", "category": "Nature & Survival", "subreddit": "oceanography", "rss": "https://www.bbc.com/future/feed.rss", "query": "deep ocean discoveries marine life underwater mysteries"},
        {"niche": "Extreme Environments & Survival", "category": "Nature & Survival", "subreddit": "Survival", "rss": "https://www.bbc.com/future/feed.rss", "query": "extreme environments survival adaptations deserts arctic deep sea"},
        {"niche": "Volcanoes, Earthquakes & Natural Forces", "category": "Nature & Survival", "subreddit": "geology", "rss": "https://www.sciencedaily.com/rss/top/environment.xml", "query": "volcano earthquake tectonic plates extreme natural forces"},
        {"niche": "Climate, Ecosystems & Planetary Change", "category": "Nature & Survival", "subreddit": "environment", "rss": "https://www.bbc.com/future/feed.rss", "query": "ecosystems climate change biodiversity planetary environment science"},
    ],
    "G": [
        {"niche": "Gaming Lore & Hidden Stories", "category": "Gaming & Sports Strategy", "subreddit": "gaming", "rss": "https://www.ign.com/rss/articles/feed", "query": "video game lore hidden stories characters fictional worlds"},
        {"niche": "Game Design & Competitive Strategy", "category": "Gaming & Sports Strategy", "subreddit": "truegaming", "rss": "https://www.ign.com/rss/articles/feed", "query": "game design strategy game mechanics competitive systems"},
        {"niche": "Cricket Strategy & Records", "category": "Gaming & Sports Strategy", "subreddit": "Cricket", "rss": "https://www.espncricinfo.com/rss/content/story/feeds/0.xml", "query": "cricket strategy tactics records historic matches player rivalries"},
        {"niche": "Football Tactics & Rivalries", "category": "Gaming & Sports Strategy", "subreddit": "soccer", "rss": "https://feeds.bbci.co.uk/sport/football/rss.xml", "query": "football tactics formations rivalries historic matches strategy"},
        {"niche": "Formula 1 Engineering & Race Strategy", "category": "Gaming & Sports Strategy", "subreddit": "formula1", "rss": "https://www.formula1.com/content/fom-website/en/latest/all.xml", "query": "Formula 1 race strategy engineering regulations rivalries"},
    ],
    "H": [
        {"niche": "Engineering Failures & Lessons", "category": "Engineering & Disasters", "subreddit": "engineering", "rss": "https://www.sciencedaily.com/rss/top/technology.xml", "query": "engineering failures structural failures safety lessons investigations"},
        {"niche": "Inventions That Changed History", "category": "Engineering & Disasters", "subreddit": "technology", "rss": "https://www.bbc.com/future/feed.rss", "query": "inventions that changed history engineering breakthroughs"},
        {"niche": "Space Engineering & Missions", "category": "Engineering & Disasters", "subreddit": "space", "rss": "https://www.nasa.gov/news-release/feed/", "query": "spacecraft engineering space missions rocket technology discoveries"},
        {"niche": "Historic Disasters & Prevention Lessons", "category": "Engineering & Disasters", "subreddit": "History", "rss": "https://daily.jstor.org/feed/", "query": "historical disasters engineering failures causes prevention lessons"},
        {"niche": "Ancient Engineering & Architecture", "category": "Engineering & Disasters", "subreddit": "Archaeology", "rss": "https://www.smithsonianmag.com/rss/history/", "query": "ancient engineering architecture megastructures construction discoveries"},
    ],
}

DOMAIN_TRUST: Dict[str, float] = {
    "nasa.gov": 0.99,
    "esa.int": 0.97,
    "nature.com": 0.99,
    "science.org": 0.98,
    "arxiv.org": 0.96,
    "smithsonianmag.com": 0.96,
    "daily.jstor.org": 0.95,
    "bbc.com": 0.93,
    "bbc.co.uk": 0.93,
    "bbci.co.uk": 0.93,
    "sciencedaily.com": 0.88,
    "quantamagazine.org": 0.96,
    "warontherocks.com": 0.83,
    "formula1.com": 0.86,
    "espncricinfo.com": 0.84,
    "theverge.com": 0.82,
    "ign.com": 0.78,
    "krebsonsecurity.com": 0.90,
    "news.google.com": 0.38,
    "reddit.com": 0.25,
    "api.gdeltproject.org": 0.35,
}

CATEGORY_OPUSCAR_DEFAULTS: Dict[str, Dict[str, str]] = {
    "A": {"opuscar_style": "flat-space-explainer", "render_mode": "hybrid_2d_3d", "ref_video": "animref/oversimplified_ref.mp4"},
    "B": {"opuscar_style": "map-explainer", "render_mode": "hybrid_2d_3d", "ref_video": "animref/reanimate_ref_01.mp4"},
    "C": {"opuscar_style": "telestrator", "render_mode": "code_2d", "ref_video": "animref/oversimplified_ref_02.mp4"},
    "D": {"opuscar_style": "caption-news", "render_mode": "hyper_render_magi2", "ref_video": "animref/handdrawn_comedy_ref.mp4"},
    "E": {"opuscar_style": "engraving", "render_mode": "hybrid_2d_3d", "ref_video": "animref/reanimate_ref_02.mp4"},
    "F": {"opuscar_style": "colored-pencil", "render_mode": "hyper_render_magi2", "ref_video": "animref/oversimplified_ref_03.mp4"},
    "G": {"opuscar_style": "pixel-rpg", "render_mode": "code_3d", "ref_video": "animref/handdrawn_comedy_ref.mp4"},
    "H": {"opuscar_style": "blueprint", "render_mode": "code_2d", "ref_video": "animref/oversimplified_ref.mp4"},
}


def trust_for_url(url: str) -> float:
    """Returns conservative publisher domain trust in [0.25, 0.99]."""
    try:
        domain = (urlparse(url).hostname or "").lower().removeprefix("www.")
    except ValueError:
        return 0.50
    for known, score in DOMAIN_TRUST.items():
        if domain == known or domain.endswith("." + known):
            return score
    return 0.55


def load_approved_feeds(path: Optional[Path] = None) -> List[Dict[str, str]]:
    """Loads manually approved HTTPS feeds from trend_output/approved_feeds.json."""
    target = path or (TREND_OUTPUT_DIR / "approved_feeds.json")
    if not target.exists():
        return []
    try:
        rows = json.loads(target.read_text(encoding="utf-8"))
        out: List[Dict[str, str]] = []
        for row in rows if isinstance(rows, list) else []:
            url = str(row.get("url", "")).strip()
            key = str(row.get("category_key", "D")).strip().upper()
            if url.startswith("https://") and key in TREND_CATEGORIES:
                out.append({
                    "niche": str(row.get("niche") or "Approved Source").strip(),
                    "category": f"Approved ({key})",
                    "category_key": key,
                    "subreddit": "",
                    "rss": url,
                    "query": str(row.get("niche") or row.get("name") or "approved trend").strip(),
                    "opuscar_style": str(row.get("opuscar_style") or CATEGORY_OPUSCAR_DEFAULTS[key]["opuscar_style"]),
                    "render_mode": str(row.get("render_mode") or CATEGORY_OPUSCAR_DEFAULTS[key]["render_mode"]),
                })
        return out
    except Exception:
        return []


def fetch_gdelt_topics(query: str, limit: int = 4, lookback_days: int = 7) -> List[Dict[str, Any]]:
    """Fetches GDELT DOC 2.0 article discovery signals with domain trust scoring."""
    try:
        resp = requests.get(
            "https://api.gdeltproject.org/api/v2/doc/doc",
            params={
                "query": query,
                "mode": "ArtList",
                "format": "json",
                "maxrecords": max(1, min(15, limit)),
                "timespan": f"{lookback_days}d",
                "sort": "HybridRel",
            },
            headers={"User-Agent": "ArtemisStudio/3.0"},
            timeout=5.0,
        )
        resp.raise_for_status()
        articles = resp.json().get("articles", []) or []
        out: List[Dict[str, Any]] = []
        for art in articles[:limit]:
            title = re.sub(r"\s+", " ", str(art.get("title") or "")).strip()
            url = str(art.get("url") or "").strip()
            if title and url:
                out.append({
                    "title": title,
                    "url": url,
                    "source_platform": "gdelt",
                    "published_at": art.get("seendate"),
                    "trust_score": trust_for_url(url),
                })
        return out
    except Exception:
        return []


def evaluate_evidence_corroboration(evidence: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Computes publisher corroboration status and trust metrics matching animated_story_trend_finder."""
    direct_domains = set()
    best_trust = 0.0
    for ev in evidence:
        src = str(ev.get("source_platform") or "")
        url = str(ev.get("url") or "")
        trust = float(ev.get("trust_score") or trust_for_url(url))
        if src in ("rss", "publisher_rss", "wikipedia") and trust >= 0.72:
            dom = (urlparse(url).hostname or "").lower().removeprefix("www.")
            if dom:
                direct_domains.add(dom)
            best_trust = max(best_trust, trust)

    if len(direct_domains) >= 2 and best_trust >= 0.75:
        status = "multiple_independent_publishers_found"
    elif best_trust >= 0.75:
        status = "credible_publisher_found_single_source"
    else:
        status = "discovery_signal_only"
    return {
        "evidence_status": status,
        "independent_publisher_count": len(direct_domains),
        "best_direct_source_trust": round(best_trust, 2),
    }
