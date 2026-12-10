#!/usr/bin/env python3
"""Animated Story Trend Finder

Discovers timely story ideas for animated short-form videos, ranks them by
recency, story potential, source quality and independent corroboration, and
suggests a narrative/animation direction.

Discovery signals (not factual proof): Google News RSS, Reddit RSS, GDELT.
Evidence sources: direct publisher RSS feeds and article URLs returned by GDELT.

Install:
    python -m pip install -r requirements.txt

Run:
    python animated_story_trend_finder.py
    python animated_story_trend_finder.py --days 3 --limit 40
    python animated_story_trend_finder.py --no-gdelt --no-reddit

Outputs:
    trend_output/topics.json
    trend_output/topics.csv
    trend_output/source_health.json
    trend_output/discovered_sources.json

To approve a discovered feed, copy an entry into trend_output/approved_feeds.json
using the schema documented in README comments below. Discovered feeds are never
trusted or ingested automatically.
"""
from __future__ import annotations

import argparse
import csv
import html
import json
import logging
import math
import os
import re
import sys
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, urlencode, urljoin, urlparse, urlunparse

import feedparser
import requests
from bs4 import BeautifulSoup
from dateutil import parser as date_parser

# -----------------------------------------------------------------------------
# Runtime settings
# -----------------------------------------------------------------------------

APP_NAME = "AnimatedStoryTrendFinder/1.0"
DEFAULT_REGION = os.getenv("TREND_REGION", "IN")
DEFAULT_LANGUAGE = os.getenv("TREND_LANGUAGE", "en-IN")
DEFAULT_LOOKBACK_DAYS = int(os.getenv("TREND_LOOKBACK_DAYS", "7"))
DEFAULT_MAX_RESULTS = int(os.getenv("TREND_MAX_RESULTS", "35"))
DEFAULT_MAX_DYNAMIC_NICHES = int(os.getenv("TREND_MAX_DYNAMIC_NICHES", "24"))
MAX_WORKERS = int(os.getenv("TREND_MAX_WORKERS", "10"))
REQUEST_TIMEOUT = int(os.getenv("TREND_REQUEST_TIMEOUT", "18"))
MAX_ITEMS_PER_FEED = 30
MAX_GDELT_RECORDS = 35
MAX_NEW_SOURCE_PROBES = 8
OUTPUT_DIR = Path(os.getenv("TREND_OUTPUT_DIR", "trend_output"))

USER_AGENT = f"Mozilla/5.0 (compatible; {APP_NAME})"

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s | %(levelname)s | %(message)s",
)
log = logging.getLogger("animated-story-trend-finder")

# -----------------------------------------------------------------------------
# Content niche registry
# Keep the same five-field format: niche, category, subreddit, rss, query.
# The query is used by Google News and GDELT discovery, not as a factual source.
# -----------------------------------------------------------------------------

CATEGORIES: dict[str, list[dict[str, str]]] = {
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

# Publisher trust is domain-level and intentionally conservative.
# Unknown domains are not treated as authoritative just because they publish RSS.
DOMAIN_TRUST: dict[str, float] = {
    "nasa.gov": 0.99,
    "esa.int": 0.97,
    "nature.com": 0.99,
    "science.org": 0.98,
    "arxiv.org": 0.96,
    "smithsonianmag.com": 0.96,
    "daily.jstor.org": 0.95,
    "bbc.com": 0.93,
    "bbc.co.uk": 0.93,
    "sciencedaily.com": 0.88,
    "quantamagazine.org": 0.96,
    "warontherocks.com": 0.83,
    "formula1.com": 0.86,
    "bbci.co.uk": 0.93,
    "espncricinfo.com": 0.84,
    "theverge.com": 0.82,
    "ign.com": 0.78,
    "krebsonsecurity.com": 0.90,
    "news.google.com": 0.38,
    "reddit.com": 0.25,
    "api.gdeltproject.org": 0.35,
}

DISCOVERY_ONLY_TYPES = {"google_news", "reddit", "gdelt"}
STORY_HOOK_TERMS = {
    "what if", "why", "how", "battle", "rival", "versus", "vs", "strategy",
    "mystery", "lost", "forgotten", "discovered", "discovery", "survive",
    "survival", "failed", "failure", "secret", "ancient", "empire", "collapse",
    "first", "record", "unexpected", "experiment", "impossible", "turning point",
    "rise", "fall", "invention", "breakthrough", "explained", "hidden", "strange",
}

ANIMATION_DIRECTIONS = {
    "A": "Cinematic scientific simulation: 2.5D environments, clear scale references, labels, cause-and-effect transitions and restrained data overlays.",
    "B": "Historical map-led mini-documentary: period-appropriate maps, timelines, leadership portraits and high-level strategic context; avoid reconstructing operational attack sequences.",
    "C": "Decision-board animation: chessboard or tactical diagram, branching choices, resource trade-offs, rival decisions and a clear outcome comparison.",
    "D": "Fast evidence-led explainer: current timeline, headline context, source cards, simple motion graphics and a visible fact-versus-claim distinction.",
    "E": "Cinematic historical timeline: animated maps, artifacts, architecture, dynasty transitions and clearly labelled documented facts versus counterfactual speculation.",
    "F": "Natural-history animation: habitat cross-sections, scale comparisons, creature movement, adaptation callouts and environmental transitions.",
    "G": "Sports/game replay language: top-down diagrams, character/world maps, score or race timelines and annotated decision moments.",
    "H": "Engineering explainer: exploded-view diagrams, process animation, failure-chain visualization and prevention/lesson overlays.",
}

HOOK_TEMPLATES = {
    "A": "What if {subject} changed overnight? The consequences would reach much further than you think.",
    "B": "This historical turning point changed the balance of power. The reason is more interesting than the battle itself.",
    "C": "The winning move looked obvious only after someone noticed the hidden trade-off.",
    "D": "This story is spreading right now. Here is what happened, what is verified, and what is still unclear.",
    "E": "An empire, invention or civilization left behind a clue that changes how we understand its story.",
    "F": "This organism survives by using a solution that seems almost impossible.",
    "G": "One decision changed the match, game or rivalry. Here is the strategy behind it.",
    "H": "One engineering decision had consequences far beyond the original design.",
}

GDELT_QUERY_BUNDLES: list[tuple[str, str]] = [
    ("A", '("science discovery" OR "space discovery" OR "physics experiment" OR "future technology")'),
    ("B", '("historical battle" OR "military history" OR "ancient empire" OR "history discovery")'),
    ("C", '("strategy" OR "chess strategy" OR "sports tactics" OR "strategic decision")'),
    ("D", '("viral trend" OR "internet trend" OR "technology trend" OR "science breakthrough")'),
]

# -----------------------------------------------------------------------------
# Data model and small helpers
# -----------------------------------------------------------------------------

@dataclass
class Candidate:
    category_key: str
    category: str
    niche: str
    title: str
    summary: str
    url: str
    published_at: str | None
    publisher: str
    domain: str
    source_type: str
    subreddit: str = ""
    source_trust: float = 0.50
    community_signal: float = 0.0


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def clean_text(value: Any) -> str:
    raw = str(value or "")
    raw = re.sub(r"<[^>]+>", " ", raw)
    raw = html.unescape(raw)
    return re.sub(r"\s+", " ", raw).strip()


def domain_from_url(url: str) -> str:
    try:
        return (urlparse(url).hostname or "").lower().removeprefix("www.")
    except ValueError:
        return ""


def trust_for_domain(domain: str) -> float:
    domain = domain.lower().removeprefix("www.")
    for known, score in DOMAIN_TRUST.items():
        if domain == known or domain.endswith("." + known):
            return score
    return 0.55


def canonical_url(url: str) -> str:
    if not url:
        return ""
    parsed = urlparse(url.strip())
    if not parsed.scheme or not parsed.netloc:
        return url.strip()
    blocked = {"fbclid", "gclid", "mc_cid", "mc_eid", "ref", "ref_src"}
    query = [(k, v) for k, v in parse_qsl(parsed.query, keep_blank_values=True)
             if not k.lower().startswith("utm_") and k.lower() not in blocked]
    path = parsed.path.rstrip("/") or "/"
    return urlunparse((parsed.scheme.lower(), parsed.netloc.lower(), path, "", urlencode(query), ""))


def parse_datetime(value: Any) -> datetime | None:
    if value is None:
        return None
    try:
        parsed = date_parser.parse(str(value))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc)
    except (ValueError, TypeError, OverflowError):
        return None


def feed_entry_datetime(entry: Any) -> datetime | None:
    for key in ("published", "updated", "created"):
        parsed = parse_datetime(entry.get(key))
        if parsed:
            return parsed
    parsed_struct = entry.get("published_parsed") or entry.get("updated_parsed")
    if parsed_struct:
        try:
            return datetime(*parsed_struct[:6], tzinfo=timezone.utc)
        except (TypeError, ValueError):
            return None
    return None


def terms(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z0-9]{3,}", text.lower())
            if w not in {"the", "and", "for", "with", "from", "that", "this", "what", "when", "where", "into", "about", "over", "your", "their", "how"}}


def context_match_score(text: str, config: dict[str, str]) -> float:
    query_terms = terms(config["query"] + " " + config["niche"])
    body_terms = terms(text)
    if not query_terms or not body_terms:
        return 0.0
    return len(query_terms & body_terms) / max(1, min(len(query_terms), 12))


def choose_context(text: str, contexts: list[tuple[str, dict[str, str]]]) -> tuple[str, dict[str, str]]:
    return max(contexts, key=lambda pair: context_match_score(text, pair[1]))


def safe_request(url: str, *, params: dict[str, Any] | None = None) -> requests.Response:
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, application/json, text/html;q=0.8, */*;q=0.5",
    }
    response = requests.get(url, params=params, headers=headers, timeout=REQUEST_TIMEOUT)
    response.raise_for_status()
    return response

# -----------------------------------------------------------------------------
# Source discovery URL builders
# -----------------------------------------------------------------------------

def google_news_rss(query: str, region: str, language: str, lookback_days: int) -> str:
    region = region.upper()
    return "https://news.google.com/rss/search?" + urlencode({
        "q": f"({query}) when:{lookback_days}d",
        "hl": language,
        "gl": region,
        "ceid": f"{region}:{language.split('-')[0]}",
    })


def reddit_top_rss(subreddit: str) -> str:
    clean = subreddit.strip()
    if clean.lower().startswith("r/"):
        clean = clean[2:]
    return f"https://www.reddit.com/r/{clean}/top/.rss?t=week&limit=25"


def get_all_contexts() -> dict[str, list[tuple[str, dict[str, str]]]]:
    by_feed: dict[str, list[tuple[str, dict[str, str]]]] = defaultdict(list)
    for key, entries in CATEGORIES.items():
        for entry in entries:
            by_feed[entry["rss"]].append((key, entry))
    return by_feed


def select_dynamic_contexts(max_items: int) -> list[tuple[str, dict[str, str]]]:
    """Select contexts evenly across all pillars, not just the first category."""
    selected: list[tuple[str, dict[str, str]]] = []
    keys = list(CATEGORIES.keys())
    per_category = max(1, math.ceil(max_items / len(keys)))
    for index in range(per_category):
        for key in keys:
            entries = CATEGORIES[key]
            if index < len(entries) and len(selected) < max_items:
                selected.append((key, entries[index]))
    return selected

# -----------------------------------------------------------------------------
# Fetch and normalize source items
# -----------------------------------------------------------------------------

def candidate_from_feed_entry(
    entry: Any,
    category_key: str,
    config: dict[str, str],
    source_type: str,
    fallback_publisher: str,
) -> Candidate | None:
    title = clean_text(entry.get("title", ""))
    url = clean_text(entry.get("link", ""))
    if not title or not url:
        return None
    summary = clean_text(entry.get("summary", ""))
    if not summary and entry.get("content"):
        contents = entry.get("content") or []
        if contents:
            summary = clean_text(contents[0].get("value", ""))
    published = feed_entry_datetime(entry)
    source_obj = entry.get("source") or {}
    publisher = clean_text(source_obj.get("title", "")) or fallback_publisher
    domain = domain_from_url(url)
    # Google News and Reddit are discovery signals, not fact-checking sources.
    trust = trust_for_domain(domain)
    if source_type == "google_news":
        trust = min(trust, 0.40)
    elif source_type == "reddit":
        trust = min(trust, 0.25)
    return Candidate(
        category_key=category_key,
        category=config["category"],
        niche=config["niche"],
        title=title,
        summary=summary[:1200],
        url=url,
        published_at=published.isoformat() if published else None,
        publisher=publisher,
        domain=domain or "unknown",
        source_type=source_type,
        subreddit=config.get("subreddit", ""),
        source_trust=trust,
    )


def fetch_publisher_feed(
    feed_url: str,
    contexts: list[tuple[str, dict[str, str]]],
) -> tuple[list[Candidate], dict[str, Any]]:
    checked_at = utc_now().isoformat()
    try:
        response = safe_request(feed_url)
        parsed = feedparser.parse(response.content)
        feed_title = clean_text(parsed.feed.get("title", "")) or domain_from_url(feed_url)
        results: list[Candidate] = []
        for entry in parsed.entries[:MAX_ITEMS_PER_FEED]:
            title = clean_text(entry.get("title", ""))
            summary = clean_text(entry.get("summary", ""))
            key, config = choose_context(title + " " + summary, contexts)
            candidate = candidate_from_feed_entry(entry, key, config, "publisher_rss", feed_title)
            if candidate:
                results.append(candidate)
        health = {
            "url": feed_url,
            "status": "ok" if results else "empty_or_unparsed",
            "http_status": response.status_code,
            "feed_title": feed_title,
            "items_found": len(parsed.entries),
            "items_kept": len(results),
            "checked_at": checked_at,
            "error": None,
        }
        return results, health
    except (requests.RequestException, ValueError, TypeError) as exc:
        return [], {
            "url": feed_url,
            "status": "error",
            "http_status": getattr(getattr(exc, "response", None), "status_code", None),
            "feed_title": None,
            "items_found": 0,
            "items_kept": 0,
            "checked_at": checked_at,
            "error": str(exc)[:300],
        }


def fetch_dynamic_feed(
    url: str,
    category_key: str,
    config: dict[str, str],
    source_type: str,
    label: str,
) -> tuple[list[Candidate], dict[str, Any]]:
    checked_at = utc_now().isoformat()
    try:
        response = safe_request(url)
        parsed = feedparser.parse(response.content)
        candidates = []
        for entry in parsed.entries[:MAX_ITEMS_PER_FEED]:
            candidate = candidate_from_feed_entry(entry, category_key, config, source_type, label)
            if candidate:
                candidates.append(candidate)
        return candidates, {
            "url": url,
            "status": "ok" if candidates else "empty_or_unparsed",
            "http_status": response.status_code,
            "feed_title": clean_text(parsed.feed.get("title", "")),
            "items_found": len(parsed.entries),
            "items_kept": len(candidates),
            "checked_at": checked_at,
            "error": None,
        }
    except (requests.RequestException, ValueError, TypeError) as exc:
        return [], {
            "url": url,
            "status": "error",
            "http_status": getattr(getattr(exc, "response", None), "status_code", None),
            "feed_title": None,
            "items_found": 0,
            "items_kept": 0,
            "checked_at": checked_at,
            "error": str(exc)[:300],
        }


def fetch_gdelt_bundle(category_key: str, query: str, lookback_days: int) -> tuple[list[Candidate], dict[str, Any]]:
    checked_at = utc_now().isoformat()
    url = "https://api.gdeltproject.org/api/v2/doc/doc"
    params = {
        "query": query,
        "mode": "ArtList",
        "format": "json",
        "maxrecords": MAX_GDELT_RECORDS,
        "timespan": f"{lookback_days}d",
        "sort": "HybridRel",
    }
    try:
        response = safe_request(url, params=params)
        payload = response.json()
        articles = payload.get("articles", [])
        context = CATEGORIES[category_key]
        candidates: list[Candidate] = []
        for article in articles:
            title = clean_text(article.get("title", ""))
            article_url = clean_text(article.get("url", ""))
            if not title or not article_url:
                continue
            domain = clean_text(article.get("domain", "")) or domain_from_url(article_url)
            key, config = choose_context(title, [(category_key, item) for item in context])
            published = parse_datetime(article.get("seendate"))
            candidates.append(Candidate(
                category_key=key,
                category=config["category"],
                niche=config["niche"],
                title=title,
                summary="Discovered by GDELT. Open the original article and verify its claims before scripting.",
                url=article_url,
                published_at=published.isoformat() if published else None,
                publisher=domain,
                domain=domain.lower(),
                source_type="gdelt",
                subreddit=config.get("subreddit", ""),
                source_trust=trust_for_domain(domain),
            ))
        return candidates, {
            "url": response.url,
            "status": "ok" if candidates else "empty",
            "http_status": response.status_code,
            "feed_title": "GDELT DOC 2.0",
            "items_found": len(articles),
            "items_kept": len(candidates),
            "checked_at": checked_at,
            "error": None,
        }
    except (requests.RequestException, ValueError, TypeError) as exc:
        return [], {
            "url": url,
            "status": "error",
            "http_status": getattr(getattr(exc, "response", None), "status_code", None),
            "feed_title": "GDELT DOC 2.0",
            "items_found": 0,
            "items_kept": 0,
            "checked_at": checked_at,
            "error": str(exc)[:300],
        }

# -----------------------------------------------------------------------------
# Trend and storytelling ranking
# -----------------------------------------------------------------------------

def recency_score(published_at: str | None, lookback_days: int) -> float:
    published = parse_datetime(published_at)
    if not published:
        return 20.0
    age_hours = max(0.0, (utc_now() - published).total_seconds() / 3600)
    max_hours = max(24.0, lookback_days * 24.0)
    return max(0.0, 100.0 * (1.0 - age_hours / max_hours))


def story_fit_score(text: str) -> float:
    lower = text.lower()
    matches = sum(1 for phrase in STORY_HOOK_TERMS if phrase in lower)
    # A baseline keeps strong factual discoveries eligible without clickbait words.
    return min(100.0, 28.0 + matches * 9.0)


def title_similarity(a: str, b: str) -> float:
    ta, tb = terms(a), terms(b)
    jaccard = len(ta & tb) / max(1, len(ta | tb))
    sequence = SequenceMatcher(None, a.lower(), b.lower()).ratio()
    return max(jaccard, sequence)


def merge_candidates(candidates: list[Candidate]) -> list[list[Candidate]]:
    """Deduplicate URLs and cluster near-identical headlines across sources."""
    groups: list[list[Candidate]] = []
    seen_urls: set[str] = set()
    ordered = sorted(candidates, key=lambda c: (c.published_at or "", c.source_trust), reverse=True)
    for item in ordered:
        normalized_url = canonical_url(item.url)
        if normalized_url in seen_urls:
            continue
        seen_urls.add(normalized_url)
        best_group: list[Candidate] | None = None
        best_similarity = 0.0
        for group in groups:
            if item.category_key != group[0].category_key:
                continue
            similarity = max(title_similarity(item.title, existing.title) for existing in group)
            if similarity > best_similarity:
                best_similarity = similarity
                best_group = group
        if best_group is not None and best_similarity >= 0.78:
            best_group.append(item)
        else:
            groups.append([item])
    return groups


def build_story_record(group: list[Candidate], lookback_days: int) -> dict[str, Any]:
    best = max(group, key=lambda c: (c.source_trust, recency_score(c.published_at, lookback_days)))
    # Only direct publisher RSS items count as verified-source candidates.
    # Google News, Reddit and GDELT are discovery channels; they never establish
    # factual corroboration by themselves.
    unique_publishers = {
        item.domain for item in group
        if item.source_type == "publisher_rss" and item.source_trust >= 0.72
    }
    direct_items = [item for item in group if item.source_type == "publisher_rss"]
    best_direct_trust = max((item.source_trust for item in direct_items), default=0.0)
    recency = max(recency_score(item.published_at, lookback_days) for item in group)
    story_fit = max(story_fit_score(item.title + " " + item.summary) for item in group)
    corroboration = min(100.0, len(unique_publishers) * 32.0)
    community = 55.0 if any(item.source_type == "reddit" for item in group) else 0.0
    quality = best_direct_trust * 100.0
    score = (
        0.30 * recency
        + 0.25 * story_fit
        + 0.25 * quality
        + 0.15 * corroboration
        + 0.05 * community
    )
    score = round(min(100.0, max(0.0, score)), 1)

    if len(unique_publishers) >= 2 and best_direct_trust >= 0.75:
        evidence_status = "multiple_independent_publishers_found"
        next_action = "Open the primary articles, verify the same underlying facts, and record citations."
    elif best_direct_trust >= 0.75:
        evidence_status = "credible_publisher_found_single_source"
        next_action = "Find the original research, official record, book, archive or a second independent source."
    else:
        evidence_status = "discovery_signal_only"
        next_action = "Do not script factual claims yet. Find and verify an authoritative primary source first."

    hook = HOOK_TEMPLATES.get(best.category_key, HOOK_TEMPLATES["D"]).format(subject=best.title.rstrip(".?!"))
    source_rows = []
    seen = set()
    for item in sorted(group, key=lambda c: c.source_trust, reverse=True):
        key = canonical_url(item.url)
        if key in seen:
            continue
        seen.add(key)
        source_rows.append({
            "publisher": item.publisher,
            "domain": item.domain,
            "url": item.url,
            "source_type": item.source_type,
            "trust_score": round(item.source_trust, 2),
            "is_discovery_only": item.source_type in DISCOVERY_ONLY_TYPES,
        })

    return {
        "trend_score": score,
        "trend_score_note": "Discovery priority score, not a prediction of viral views.",
        "category_key": best.category_key,
        "category": best.category,
        "niche": best.niche,
        "title": best.title,
        "summary": best.summary,
        "published_at": best.published_at,
        "age_score": round(recency, 1),
        "story_fit_score": round(story_fit, 1),
        "best_direct_source_trust": round(best_direct_trust, 2),
        "independent_publisher_count": len(unique_publishers),
        "source_count": len(source_rows),
        "evidence_status": evidence_status,
        "next_research_action": next_action,
        "story_hook_seed": hook,
        "animation_direction": ANIMATION_DIRECTIONS.get(best.category_key, "Evidence-led animated explainer."),
        "opuscar_style": {
            "A": "flat-space-explainer",
            "B": "map-explainer",
            "C": "telestrator",
            "D": "caption-news",
            "E": "engraving",
            "F": "colored-pencil",
            "G": "pixel-rpg",
            "H": "blueprint",
        }.get(best.category_key, "swiss-motion"),
        "render_mode": "code_2d" if best.category_key in ("C", "H") else ("code_3d" if best.category_key == "G" else ("hyper_render_magi2" if best.category_key in ("D", "F") else "hybrid_2d_3d")),
        "primary_engine": "sand-ai/MAGI-2-preview",
        "code_engine": "shinyobjectz/raea",
        "style_reference": {
            "ref_video": "animref/oversimplified_ref.mp4" if best.category_key in ("A", "E", "H") else ("animref/reanimate_ref_01.mp4" if best.category_key in ("B", "C", "F") else "animref/handdrawn_comedy_ref.mp4"),
            "dimension": "2d_3d_hybrid",
            "camera_motion": "snap_pan_zoom_and_dolly_orbit",
            "generation_mode": "t2v_and_i2v_with_native_audio",
        },
        "story_structure": [
            "Cold open: show the consequence, mystery or decisive moment.",
            "Premise: establish the time, place, rules and stakes.",
            "Escalation: introduce two or three meaningful complications.",
            "Evidence: explain the verified mechanism, historical context or strategic trade-off.",
            "Payoff: reveal the consequence and why it mattered.",
            "Open loop: end with a surprising unanswered question, not an invented fact.",
        ],
        "sources": source_rows,
    }

# -----------------------------------------------------------------------------
# Discover RSS feeds on newly encountered publisher domains
# Discovered feeds are suggestions only. They are not silently trusted/ingested.
# -----------------------------------------------------------------------------

def validate_feed_url(feed_url: str) -> tuple[bool, str, int]:
    try:
        response = safe_request(feed_url)
        parsed = feedparser.parse(response.content)
        if parsed.entries:
            title = clean_text(parsed.feed.get("title", "")) or domain_from_url(feed_url)
            return True, title, len(parsed.entries)
        return False, clean_text(parsed.feed.get("title", "")), 0
    except (requests.RequestException, ValueError, TypeError):
        return False, "", 0


def discover_site_feed(article_url: str) -> dict[str, Any] | None:
    domain = domain_from_url(article_url)
    if not domain or domain in {"news.google.com", "reddit.com"}:
        return None
    try:
        response = safe_request(article_url)
        soup = BeautifulSoup(response.text[:800_000], "html.parser")
        candidates: list[str] = []
        for link in soup.find_all("link", href=True):
            rel = link.get("rel", [])
            rel_text = " ".join(rel).lower() if isinstance(rel, list) else str(rel).lower()
            content_type = str(link.get("type", "")).lower()
            if "alternate" in rel_text and any(kind in content_type for kind in ("rss", "atom", "xml")):
                candidates.append(urljoin(response.url, link["href"]))

        root = f"{urlparse(response.url).scheme or 'https'}://{urlparse(response.url).netloc}"
        common_paths = ["/feed/", "/feed.xml", "/rss.xml", "/rss", "/atom.xml", "/feed/rss/"]
        candidates.extend(urljoin(root, path) for path in common_paths)

        checked: set[str] = set()
        for feed_url in candidates:
            if feed_url in checked:
                continue
            checked.add(feed_url)
            valid, title, count = validate_feed_url(feed_url)
            if valid:
                trust = trust_for_domain(domain)
                return {
                    "domain": domain,
                    "article_url": article_url,
                    "feed_url": feed_url,
                    "feed_title": title,
                    "sample_item_count": count,
                    "domain_trust": trust,
                    "approval_status": "eligible_for_manual_review" if trust >= 0.72 else "review_required_untrusted_domain",
                    "discovered_at": utc_now().isoformat(),
                }
    except (requests.RequestException, ValueError, TypeError) as exc:
        log.debug("Feed autodiscovery failed for %s: %s", article_url, exc)
    return None


def discover_new_sources(gdelt_candidates: list[Candidate]) -> list[dict[str, Any]]:
    by_domain: dict[str, str] = {}
    for item in gdelt_candidates:
        domain = item.domain
        if domain and domain not in by_domain and domain not in {"news.google.com", "reddit.com"}:
            by_domain[domain] = item.url
    urls = list(by_domain.values())[:MAX_NEW_SOURCE_PROBES]
    discoveries: list[dict[str, Any]] = []
    # Keep concurrency low: this only checks public RSS metadata, not article bodies.
    with ThreadPoolExecutor(max_workers=3) as executor:
        futures = [executor.submit(discover_site_feed, url) for url in urls]
        for future in as_completed(futures):
            try:
                result = future.result()
                if result:
                    discoveries.append(result)
            except Exception as exc:  # Defensive boundary around third-party sites.
                log.debug("Source discovery worker failed: %s", exc)
    return sorted(discoveries, key=lambda row: (row["domain_trust"], row["sample_item_count"]), reverse=True)


def load_approved_feeds(path: Path) -> list[tuple[str, str, str]]:
    """Load manually approved feeds.

    Schema:
    [
      {"url":"https://publisher.example/feed/", "name":"Publisher Name",
       "category_key":"B", "niche":"Historical research"}
    ]
    """
    if not path.exists():
        return []
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
        approved: list[tuple[str, str, str]] = []
        for row in payload if isinstance(payload, list) else []:
            url = str(row.get("url", "")).strip()
            key = str(row.get("category_key", "D")).strip().upper()
            name = str(row.get("name", domain_from_url(url))).strip()
            niche = str(row.get("niche", "Approved external source")).strip()
            if url.startswith("https://") and key in CATEGORIES:
                approved.append((url, name, key + "::" + niche))
        return approved
    except (OSError, json.JSONDecodeError, AttributeError, TypeError) as exc:
        log.warning("Could not read approved feeds %s: %s", path, exc)
        return []

# -----------------------------------------------------------------------------
# Output writers
# -----------------------------------------------------------------------------

def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")


def write_csv(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fields = [
        "trend_score", "category_key", "category", "niche", "title", "published_at",
        "evidence_status", "independent_publisher_count", "source_count",
        "opuscar_style", "render_mode", "primary_engine", "code_engine",
        "story_hook_seed", "animation_direction", "source_urls",
    ]
    with path.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        for row in rows:
            copy = {key: row.get(key, "") for key in fields}
            copy["source_urls"] = " | ".join(source["url"] for source in row.get("sources", []))
            writer.writerow(copy)

# -----------------------------------------------------------------------------
# Persistent source health tracking
# -----------------------------------------------------------------------------

def write_source_health(records: list[dict[str, Any]], path: Path) -> None:
    previous_by_url: dict[str, dict[str, Any]] = {}
    if path.exists():
        try:
            previous = json.loads(path.read_text(encoding="utf-8"))
            previous_by_url = {
                row.get("url", ""): row
                for row in previous.get("sources", [])
                if isinstance(row, dict) and row.get("url")
            }
        except (OSError, json.JSONDecodeError, AttributeError, TypeError):
            log.warning("Previous source health file could not be read; starting a new health snapshot")

    enriched: list[dict[str, Any]] = []
    for record in records:
        row = dict(record)
        previous_row = previous_by_url.get(row.get("url", ""), {})
        responded = row.get("http_status") == 200 and row.get("status") != "error"
        row["last_success_at"] = (
            row.get("checked_at") if responded else previous_row.get("last_success_at")
        )
        row["consecutive_failures"] = (
            0 if responded else int(previous_row.get("consecutive_failures", 0)) + 1
        )
        enriched.append(row)

    payload = {
        "checked_at": utc_now().isoformat(),
        "total_sources_checked": len(enriched),
        "successful_sources": sum(1 for row in enriched if row.get("http_status") == 200 and row.get("status") != "error"),
        "failed_sources": sum(1 for row in enriched if row.get("status") == "error"),
        "empty_or_unparsed_sources": sum(1 for row in enriched if row.get("status") == "empty_or_unparsed"),
        "sources": sorted(enriched, key=lambda row: (row.get("status") == "error", row.get("url", ""))),
    }
    write_json(path, payload)


# -----------------------------------------------------------------------------
# Main pipeline
# -----------------------------------------------------------------------------

def run_pipeline(args: argparse.Namespace) -> list[dict[str, Any]]:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    lookback_days = max(1, args.days)
    contexts_by_feed = get_all_contexts()
    all_candidates: list[Candidate] = []
    source_health: list[dict[str, Any]] = []

    # 1. Publisher-maintained RSS feeds: the strongest regular evidence layer.
    log.info("Fetching %d unique publisher feeds", len(contexts_by_feed))
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
        futures = {
            executor.submit(fetch_publisher_feed, url, contexts): url
            for url, contexts in contexts_by_feed.items()
        }
        for future in as_completed(futures):
            try:
                items, health = future.result()
                all_candidates.extend(items)
                source_health.append(health)
            except Exception as exc:
                log.exception("Publisher feed worker failed: %s", exc)

    # 2. Dynamic per-niche discovery from Google News and Reddit.
    dynamic_contexts = select_dynamic_contexts(args.max_dynamic_niches)
    dynamic_jobs: list[tuple[str, str, str, dict[str, str], str]] = []
    for key, config in dynamic_contexts:
        if not args.no_google_news:
            dynamic_jobs.append((google_news_rss(config["query"], args.region, args.language, lookback_days), key, config, "google_news", "Google News discovery"))
        if not args.no_reddit and config.get("subreddit"):
            dynamic_jobs.append((reddit_top_rss(config["subreddit"]), key, config, "reddit", f"Reddit r/{config['subreddit']}"))

    log.info("Running %d dynamic discovery feeds across %d niches", len(dynamic_jobs), len(dynamic_contexts))
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
        futures = [
            executor.submit(fetch_dynamic_feed, url, key, config, source_type, label)
            for url, key, config, source_type, label in dynamic_jobs
        ]
        for future in as_completed(futures):
            try:
                items, health = future.result()
                all_candidates.extend(items)
                source_health.append(health)
            except Exception as exc:
                log.exception("Dynamic discovery worker failed: %s", exc)

    # 3. GDELT current-news discovery. Respect conservative request spacing.
    gdelt_candidates: list[Candidate] = []
    if not args.no_gdelt:
        log.info("Querying GDELT discovery bundles (rate-limited; this step takes longer)")
        for index, (key, query) in enumerate(GDELT_QUERY_BUNDLES):
            if index:
                time.sleep(5.2)
            items, health = fetch_gdelt_bundle(key, query, lookback_days)
            gdelt_candidates.extend(items)
            all_candidates.extend(items)
            source_health.append(health)

    # 4. Discover RSS feeds on new publisher domains for manual review.
    discoveries: list[dict[str, Any]] = []
    if not args.no_source_discovery and gdelt_candidates:
        log.info("Checking up to %d newly encountered publisher sites for RSS autodiscovery", MAX_NEW_SOURCE_PROBES)
        discoveries = discover_new_sources(gdelt_candidates)

    # 5. Load only manually approved external feeds.
    approved_path = OUTPUT_DIR / "approved_feeds.json"
    approved = load_approved_feeds(approved_path)
    if approved:
        log.info("Fetching %d manually approved external feeds", len(approved))
        with ThreadPoolExecutor(max_workers=min(4, MAX_WORKERS)) as executor:
            futures = []
            for url, name, context_string in approved:
                key, niche = context_string.split("::", 1)
                config = {"niche": niche, "category": CATEGORIES[key][0]["category"], "subreddit": "", "rss": url, "query": niche}
                futures.append(executor.submit(fetch_dynamic_feed, url, key, config, "publisher_rss", name))
            for future in as_completed(futures):
                try:
                    items, health = future.result()
                    all_candidates.extend(items)
                    source_health.append(health)
                except Exception as exc:
                    log.exception("Approved feed worker failed: %s", exc)

    # 6. Filter stale/future items, deduplicate and rank.
    earliest = utc_now() - timedelta(days=lookback_days)
    recent_candidates: list[Candidate] = []
    for item in all_candidates:
        published = parse_datetime(item.published_at)
        if published and published > utc_now() + timedelta(hours=12):
            continue
        if published and published < earliest:
            continue
        recent_candidates.append(item)

    groups = merge_candidates(recent_candidates)
    stories = [build_story_record(group, lookback_days) for group in groups]
    stories.sort(key=lambda row: row["trend_score"], reverse=True)
    stories = stories[:max(1, args.limit)]

    report = {
        "generated_at": utc_now().isoformat(),
        "region": args.region,
        "language": args.language,
        "lookback_days": lookback_days,
        "candidate_count_raw": len(all_candidates),
        "candidate_count_recent": len(recent_candidates),
        "unique_story_count": len(groups),
        "returned_story_count": len(stories),
        "scoring_note": "Scores prioritize discovery. They do not predict views, guarantee virality, or verify factual claims.",
        "source_policy": {
            "google_news_reddit_gdelt": "Discovery signals only; never use as the sole factual basis.",
            "publisher_rss": "Publisher source candidate; check the original article and primary evidence.",
            "new_feeds": "Autodiscovered feed URLs are saved for manual approval, not automatically trusted.",
        },
        "stories": stories,
    }

    write_json(OUTPUT_DIR / "topics.json", report)
    write_csv(OUTPUT_DIR / "topics.csv", stories)
    write_source_health(source_health, OUTPUT_DIR / "source_health.json")
    write_json(OUTPUT_DIR / "discovered_sources.json", {
        "generated_at": utc_now().isoformat(),
        "note": "Review these sources manually. Add approved ones to approved_feeds.json before ingestion.",
        "discovered_feeds": discoveries,
    })

    log.info("Done: %d ranked topics saved to %s", len(stories), OUTPUT_DIR.resolve())
    return stories


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Find current animated-story topics from reliable source candidates.")
    parser.add_argument("--days", type=int, default=DEFAULT_LOOKBACK_DAYS, help="Lookback window in days (default: 7).")
    parser.add_argument("--limit", type=int, default=DEFAULT_MAX_RESULTS, help="Maximum ranked topics to write.")
    parser.add_argument("--max-dynamic-niches", type=int, default=DEFAULT_MAX_DYNAMIC_NICHES, help="Niches to query dynamically, spread across all pillars.")
    parser.add_argument("--region", default=DEFAULT_REGION, help="Google News region, e.g. IN, US, GB.")
    parser.add_argument("--language", default=DEFAULT_LANGUAGE, help="Google News language, e.g. en-IN, en-US.")
    parser.add_argument("--no-google-news", action="store_true", help="Disable Google News RSS discovery.")
    parser.add_argument("--no-reddit", action="store_true", help="Disable Reddit RSS trend signals.")
    parser.add_argument("--no-gdelt", action="store_true", help="Disable GDELT current-news discovery and source autodiscovery.")
    parser.add_argument("--no-source-discovery", action="store_true", help="Do not inspect discovered publisher pages for RSS autodiscovery.")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    try:
        stories = run_pipeline(args)
    except KeyboardInterrupt:
        log.warning("Interrupted by user")
        return 130
    except Exception:
        log.exception("Pipeline failed")
        return 1

    print("\nTOP ANIMATED STORY IDEAS\n" + "=" * 80)
    if not stories:
        print("No recent stories found. Check trend_output/source_health.json for feed errors.")
        return 0
    for index, story in enumerate(stories[:min(15, len(stories))], start=1):
        print(f"\n{index:02d}. [{story['trend_score']}/100] {story['title']}")
        print(f"    Pillar: {story['category_key']} | {story['category']} | {story['niche']}")
        print(f"    Evidence: {story['evidence_status']} | sources: {story['source_count']}")
        print(f"    Hook: {story['story_hook_seed']}")
        print(f"    Research next: {story['next_research_action']}")
        if story["sources"]:
            print(f"    Best source: {story['sources'][0]['url']}")
    print(f"\nFull JSON: {(OUTPUT_DIR / 'topics.json').resolve()}")
    print(f"CSV:       {(OUTPUT_DIR / 'topics.csv').resolve()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
