"""
15-Candidate Autonomous Niche & Topic Discovery Engine across Batches A, B, and C.
"""

from __future__ import annotations

import json
import hashlib
import re
import uuid
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html import unescape
from typing import Any, Dict, List

from src.autopilot.research_connectors import (
    fetch_google_news_and_trends,
    fetch_google_trends_optional,
    fetch_reddit_search,
    fetch_reddit_topics,
    fetch_rss_feed,
    fetch_wikipedia_topics,
    fetch_youtube_research,
)
from src.autopilot.store import AutopilotStore, utc_now_iso
from src.autopilot.trend_finder_bridge import (
    CATEGORY_OPUSCAR_DEFAULTS,
    TREND_CATEGORIES,
    evaluate_evidence_corroboration,
    fetch_gdelt_topics,
    load_approved_feeds,
    trust_for_url,
)

RESEARCH_SEEDS: Dict[str, List[Dict[str, str]]] = {
    "A": TREND_CATEGORIES["A"][:2] + TREND_CATEGORIES["H"][:2] + TREND_CATEGORIES["D"][2:3],
    "B": TREND_CATEGORIES["B"][:2] + TREND_CATEGORIES["E"][:2] + TREND_CATEGORIES["D"][3:4],
    "C": TREND_CATEGORIES["C"][:2] + TREND_CATEGORIES["F"][:1] + TREND_CATEGORIES["G"][:2],
}


ANIMREF_STYLE_PROFILES: Dict[str, Dict[str, Any]] = {
    "A": {
        "ref_video": "animref/oversimplified_ref.mp4",
        "style_id": "oversimplified_2d_3d_hybrid",
        "dimension": "2d_3d_hybrid",
        "camera_motion": "snap_pan_zoom_with_3d_map_tilt",
        "subject_motion": "expressive_2d_character_cutouts_with_pop_in",
        "cut_sync": "beat_synced_hard_cuts_every_2.2s",
        "rea_video_layers": ["2d_character_rig", "3d_map_camera", "kinetic_captions", "sfx_whoosh_pop"],
        "primary_engine": "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
        "generation_mode": "internal_diffusers_text_to_video",
    },
    "B": {
        "ref_video": "animref/reanimate_ref_01.mp4",
        "style_id": "reanimate_cinematic_3d_2d",
        "dimension": "3d_stylized_with_2d_overlays",
        "camera_motion": "smooth_dolly_orbit_and_whip_pan",
        "subject_motion": "fluid_pose_to_pose_keyframe_arc",
        "cut_sync": "narrative_beat_match_cut",
        "rea_video_layers": ["3d_env_camera", "subject_occlusion_text", "ambient_bgm_ducking"],
        "primary_engine": "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
        "generation_mode": "internal_diffusers_text_to_video",
    },
    "C": {
        "ref_video": "animref/handdrawn_comedy_ref.mp4",
        "style_id": "handdrawn_comedy_2d_kinetic",
        "dimension": "2d_handdrawn_boil",
        "camera_motion": "punch_in_zoom_and_micro_shake",
        "subject_motion": "snappy_2d_line_boil_and_squash_stretch",
        "cut_sync": "punchline_timing_cut",
        "rea_video_layers": ["handdrawn_2d_lines", "bold_outline_captions", "comic_sfx_stings"],
        "primary_engine": "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
        "generation_mode": "internal_diffusers_text_to_video",
    },
}


def _is_relevant_to_category(title: str, category: str) -> bool:
    """Rejects unrelated trend/news titles (e.g. random celeb gossip) when user focuses on a specific category."""
    if not category.strip():
        return True
    low = (title or "").lower()
    compact_title = re.sub(r"[^a-z0-9]+", "", low)
    raw_tokens = re.findall(r"[a-z0-9]+", category.lower())
    stop = {"the", "and", "for", "with", "cartoon", "movie", "anime", "story", "video", "series", "show"}
    meaningful = [t for t in raw_tokens if t not in stop] or raw_tokens
    compact_phrase = "".join(meaningful)
    if len(compact_phrase) >= 4 and compact_phrase in compact_title:
        return True
    for tok in meaningful:
        if len(tok) < 3:
            continue
        if re.search(rf"\b{re.escape(tok)}\b", low):
            return True
        if len(tok) >= 4 and tok in compact_title:
            return True
    return False


def _build_category_seeds(category: str, story_mode: str = "auto") -> Dict[str, List[Dict[str, str]]]:
    """Build 15 focused prompts spanning people, history, lore, mysteries, and speculative stories."""
    cat = category.strip() or "interesting stories"
    cat_label = f"Category: {cat}"
    mode = (story_mode or "auto").strip().lower()
    if mode == "real_story":
        angles = {
            "A": ["real people extraordinary true stories", "survival story firsthand account", "overlooked biography turning point", "human ingenuity against the odds", "strange documented event investigation"],
            "B": ["historical people untold true story", "real rivalry and decisive choice", "community rescue or recovery story", "personal account hidden history", "real invention and its human cost"],
            "C": ["verified mystery with documented evidence", "ordinary person changed by unusual event", "true story ethical dilemma", "historical eyewitness account consequences", "real discovery that changed a life"],
        }
    elif mode == "original_fiction":
        angles = {
            "A": ["fiction story premise surprising discovery", "fiction character secret and consequence", "science fiction what if premise", "mystery fiction clues and reveal", "original adventure story unusual setting"],
            "B": ["fictional worlds lore hidden rules", "anime character backstory canon lore", "myth folklore creature origin", "fantasy fiction worldbuilding conflict", "fictional rivalry meaningful turning point"],
            "C": ["alternate history fictional scenario consequences", "original character impossible choice", "speculative future people and society", "fantasy quest unusual price", "fiction mystery with fair reveal"],
        }
    elif mode == "fantasy":
        angles = {
            "A": ["fantasy folklore unusual creatures and origins", "mythology forgotten legend human stakes", "fantasy world hidden rule consequence", "magical bargain surprising cost story", "original fantasy setting wonder and danger"],
            "B": ["fantasy character secret identity lore", "mythological rivalry decisive choice", "enchanted place origin legend", "fantasy survival impossible environment", "folklore mystery contradictory clues"],
            "C": ["original fantasy what if magical rule failed", "alternate mythology worldbuilding idea", "fantasy moral dilemma human choice", "legend hidden detail unexpected meaning", "speculative fantasy transformation story"],
        }
    else:
        angles = {
            "A": ["real person extraordinary true story", "survival or rescue story human choices", "forgotten biography unusual turning point", "strange historical event evidence", "human invention against the odds"],
            "B": ["fictional worlds lore and hidden rules", "myth folklore fantasy legend human stakes", "anime story character backstory lore", "historical rivalry untold turning point", "real community story resilience"],
            "C": ["what if speculative story consequences", "mystery with documented evidence or fair reveal", "alternate history and plausible consequences", "original fantasy worldbuilding premise", "human dilemma surprising decision"],
        }

    batches: Dict[str, List[Dict[str, str]]] = {"A": [], "B": [], "C": []}
    for batch_key, queries in angles.items():
        for idx, angle in enumerate(queries, start=1):
            batches[batch_key].append({
                "creative_seed_id": f"{batch_key}-{idx}",
                "niche": f"{cat}: {angle.replace(cat, '').strip().title()}",
                "category": cat_label,
                "subreddit": "",
                "rss": "",
                "query": angle if cat.lower() in {"interesting stories", "stories", "any topic", "general"} else f"{cat} {angle}",
                "fallback_topic": f"{angle.title()} connected to {cat}",
                "story_angle": angle,
                "category_key": batch_key,
            })
    return batches

def _evidence_topic(item: Dict[str, Any]) -> str:
    """Prefer a clean entity/topic title; keep source snippets in evidence only."""
    title = str(item.get("topic_title") or item.get("title") or "")
    title = unescape(re.sub(r"<[^>]+>", " ", title))
    title = re.sub(r"\s+", " ", title).strip(" \t\r\n:—-|")
    # Search and feed APIs sometimes return fragments such as "and" or "the".
    # Those fragments were being ranked as full stories and reached GENERATE.
    # Reject them here so discovery tries another evidence item or creates a
    # clearly labeled creative seed (real_story mode simply skips the seed).
    words = re.findall(r"[\w’'-]+", title, flags=re.UNICODE)
    stop_only = {"a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from", "in", "is", "it", "of", "on", "or", "the", "to", "was", "were", "with"}
    if not title or (len(words) < 2 and (not words or words[0].lower() in stop_only or len(words[0]) < 4)):
        return ""
    return title[:180]


_RESEARCH_STOPWORDS = {
    "a", "about", "across", "against", "all", "an", "and", "are", "as", "at", "be", "before", "behind",
    "but", "by", "can", "change", "changed", "consequence", "consequences", "documented", "extraordinary",
    "for", "from", "hidden", "how", "in", "into", "is", "it", "its", "life", "mystery", "of", "on",
    "or", "original", "people", "real", "story", "stories", "surprising", "the", "their", "this", "through",
    "to", "true", "turning", "unusual", "verified", "was", "what", "when", "where", "which", "with", "world",
}


def _research_terms(text: str) -> set[str]:
    return {
        word.lower()
        for word in re.findall(r"[\w’'-]+", str(text or ""), flags=re.UNICODE)
        if len(word) >= 4 and word.lower() not in _RESEARCH_STOPWORDS
    }


def _matches_research_seed(item: Dict[str, Any], seed: Dict[str, Any]) -> bool:
    """Reject feed results that only match generic words in broad creative queries."""
    title = str(item.get("topic_title") or item.get("title") or "")
    if "interesting stories" in title.lower():
        return False
    seed_terms = _research_terms(seed.get("query") or seed.get("story_angle") or "")
    if not seed_terms:
        return True
    return bool(seed_terms & _research_terms(title))


def _creative_seed_topic(seed: Dict[str, Any], cycle_id: str) -> str:
    """Turn a creative seed into an original-fiction premise, never a fake sourced event."""
    category = str(seed.get("category") or "").removeprefix("Category:").strip()
    if category.lower() in {"interesting stories", "stories", "any topic", "general"}:
        category = "a new world"
    angle = str(seed.get("story_angle") or "").lower()
    if "surprising discovery" in angle:
        premise = "A night-shift archivist finds the same handwritten warning sealed inside two books donated a century apart"
    elif "character secret" in angle or "secret identity" in angle:
        premise = f"The secret keeping {category} safe was also slowly destroying it"
    elif "what if" in angle or "alternate history" in angle or "alternate mythology" in angle:
        premise = "At midnight, every shadow in the city begins moving one minute ahead of its owner"
    elif "mystery" in angle or "contradictory clues" in angle:
        premise = "A train arrives at an abandoned platform with every passenger's name written on its windows"
    elif "adventure" in angle or "survival" in angle or "impossible environment" in angle or "rescue" in angle:
        premise = "A flood traps a village on the wrong side of its only bridge, and the rescue rope is holding the bridge together"
    elif "hidden rules" in angle or "worldbuilding" in angle or "hidden rule" in angle:
        premise = "In a city where every door opens only once, a courier hears a child knocking from inside a sealed wall"
    elif "myth" in angle or "folklore" in angle or "legend" in angle:
        premise = "A mountain village leaves one lantern burning for a guardian spirit, until the lantern answers with a second flame"
    elif "rival" in angle or "rivalry" in angle:
        premise = "Two rival lighthouse keepers guide the same ship toward safety from opposite sides of a storm"
    elif "invention" in angle or "future" in angle or "speculative" in angle:
        premise = "A village well runs dry before a wildfire cuts the road, so a young mechanic builds a pump from a broken bicycle"
    elif "choice" in angle or "dilemma" in angle or "price" in angle:
        premise = "A mapmaker can save one of two islands from a rising sea, but the map is changing while she draws"
    else:
        premise = "In a city where doors open once, a courier hears a child knocking from inside a sealed wall"

    # Vary the story's central complication across cycles to avoid replaying a
    # fixed catalogue of premises when the user deliberately selects fiction.
    complications = (
        "until their closest ally remembers it differently",
        "but the key belongs to their oldest rival",
        "before the last witness disappears",
        "while its price keeps changing",
        "and the only proof is about to vanish",
        "but every retelling changes one crucial detail",
        "until someone discovers the cost was paid already",
        "while the person blamed for it is trying to stop it",
        "before the map rewrites itself",
        "but the warning arrives from tomorrow",
        "while every promise costs a memory",
        "until the missing character returns unchanged",
        "but the supposed villain is protecting the clue",
        "before the place disappears from everyone's memory",
        "while the final choice belongs to a stranger",
    )
    digest = hashlib.sha256(str(cycle_id).encode("utf-8")).digest()
    seed_id = str(seed.get("creative_seed_id") or "A-1")
    try:
        batch_index = max(0, min(2, ord(seed_id[0].upper()) - ord("A")))
        item_index = max(0, int(seed_id.split("-", 1)[1]) - 1)
    except (ValueError, IndexError):
        batch_index, item_index = 0, digest[1] % 5
    seed_index = (batch_index * 5 + item_index) % len(complications)
    complication = complications[(seed_index + digest[0] % len(complications)) % len(complications)]
    return f"{premise} — {complication}"


def _evidence_order(item: Dict[str, Any]) -> tuple[int, float, int]:
    """Prefer recent first-hand and editorial web signals over encyclopedia snippets."""
    source = str(item.get("source_platform") or "").lower()
    priority = {
        "google_news": 0,
        "reddit": 1,
        "reddit_rss": 1,
        "youtube": 2,
        "youtube_live": 2,
        "gdelt": 3,
        "rss": 4,
        "google_trends": 4,
        "wikipedia": 8,
    }.get(source, 5)
    published = str(item.get("published_at") or "").strip()
    stamp = 0.0
    if published:
        try:
            parsed = datetime.fromisoformat(published.replace("Z", "+00:00"))
        except ValueError:
            try:
                parsed = parsedate_to_datetime(published)
            except (TypeError, ValueError, OverflowError):
                parsed = None
        if parsed is not None:
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            stamp = parsed.timestamp()
    age_days = max(0.0, (datetime.now(timezone.utc).timestamp() - stamp) / 86400.0) if stamp else 3.0
    return (1 if source == "wikipedia" else 0), age_days, priority


def discover_15_candidates(store: AutopilotStore, cycle_id: str, offline_mode: bool = False) -> List[Dict[str, Any]]:
    """Runs discovery across Batches A, B, and C (15 candidates total) and persists evidence."""
    discovered: List[Dict[str, Any]] = []
    now = utc_now_iso()
    cfg = store.get_config()
    research_category = str(cfg.get("research_category") or "").strip()
    story_mode = str(cfg.get("story_mode") or "auto")
    seed_batches = _build_category_seeds(research_category, story_mode)
    if not research_category and story_mode == "auto":
        approved = load_approved_feeds()
        if approved:
            seed_batches["A"] = approved[:2] + seed_batches["A"][len(approved[:2]):]

    direct_wiki_pool: List[Dict[str, Any]] = []
    if research_category and not offline_mode:
        direct_wiki_pool = fetch_wikipedia_topics(research_category, limit=12)

    with store._conn() as conn:
        past_topics = {
            str(r["topic"]).strip().lower()
            for r in conn.execute("SELECT topic FROM content_opportunities ORDER BY created_at DESC LIMIT 60").fetchall()
        }
    seen_topics_this_cycle = set(past_topics)
    if not offline_mode:
        from src.animation_studio.script_tracker import seed_from_published_records
        seed_from_published_records()
        from src.animation_studio.script_tracker import is_repetitive
    else:
        is_repetitive = lambda topic, lines: (False, "Offline fallback")

    wiki_cursor = 0
    for batch_key, seeds in seed_batches.items():
        for seed in seeds:
            evidence: List[Dict[str, Any]] = []
            if not offline_mode:
                if research_category:
                    wiki_hits = fetch_wikipedia_topics(seed["query"], limit=3)
                    evidence.extend(wiki_hits)
                    if not wiki_hits and wiki_cursor < len(direct_wiki_pool):
                        evidence.append(direct_wiki_pool[wiki_cursor])
                        wiki_cursor += 1
                evidence.extend(fetch_google_news_and_trends(seed["query"], limit=3))
                if seed.get("subreddit"):
                    evidence.extend(fetch_reddit_topics(seed["subreddit"], limit=3))
                elif research_category:
                    evidence.extend(fetch_reddit_search(seed["query"], limit=3))
                if seed.get("rss"):
                    evidence.extend(fetch_rss_feed(seed["rss"], platform_label="rss", limit=2))
                evidence.extend(fetch_gdelt_topics(seed["query"], limit=2))
                evidence.extend(fetch_youtube_research(seed["query"], include_live=False, max_results=2))
                trend_opt = fetch_google_trends_optional(research_category) if research_category else None
                if trend_opt and trend_opt not in evidence:
                    evidence.append(trend_opt)

            if research_category:
                evidence = [e for e in evidence if _is_relevant_to_category(str(e.get("title") or ""), research_category)]

            # Search/RSS results can be weakly related or entirely unrelated to
            # a broad prompt. Keep trends as discovery signals, never as a story
            # subject, and remove results that share only generic "story" terms.
            evidence = [
                item for item in evidence
                if _matches_research_seed(item, seed)
                and str(item.get("source_platform") or "").lower() != "google_trends"
            ]

            # Prefer recently surfaced web topics; Wikipedia remains factual context and supplies a clean
            # entity title only when no timely news/community/video result is available.
            evidence.sort(key=_evidence_order)
            picked = None
            picked_topic = ""
            for item in evidence:
                if str(item.get("source_platform") or "").lower() != "wikipedia" and _evidence_order(item)[1] > 90:
                    continue
                topic_title = _evidence_topic(item)
                raw_title = str(item.get("title") or "").strip()
                if not topic_title:
                    continue
                aliases = {topic_title.lower(), raw_title.lower()}
                if aliases & seen_topics_this_cycle:
                    continue
                topic_repeated, _ = is_repetitive(topic_title, [])
                raw_repeated, _ = is_repetitive(raw_title, []) if raw_title and raw_title != topic_title else (False, "Unique")
                if topic_repeated or raw_repeated:
                    continue
                picked = item
                picked_topic = topic_title
                seen_topics_this_cycle.update(aliases)
                break
            creative_seed = picked is None and story_mode != "real_story"
            if creative_seed:
                picked_topic = _creative_seed_topic(seed, cycle_id)
                alias = picked_topic.lower()
                # Exact repeat protection still applies to locally authored ideas.
                if alias in seen_topics_this_cycle:
                    continue
                repeated, _ = is_repetitive(picked_topic, [])
                if repeated:
                    continue
                seen_topics_this_cycle.add(alias)
            if not picked_topic:
                continue
            primary_url = picked["url"] if picked else ""
            source_platform = picked["source_platform"] if picked else "creative_seed"
            if picked:
                subject_terms = _research_terms(picked_topic)
                candidate_evidence = [
                    item for item in evidence
                    if item is picked
                    or bool(subject_terms & _research_terms(item.get("topic_title") or item.get("title") or ""))
                ]
            else:
                candidate_evidence = []
            top_title = picked_topic
            pub_ts = picked.get("published_at") if picked else None

            measured_views = [e["views"] for e in candidate_evidence if isinstance(e.get("views"), int)]
            total_views = sum(measured_views) if measured_views else 0
            coverage = round(min(1.0, len(candidate_evidence) / 4.0), 2) if candidate_evidence else 0.0

            style_profile = ANIMREF_STYLE_PROFILES.get(batch_key, ANIMREF_STYLE_PROFILES["A"])
            corrob = evaluate_evidence_corroboration(candidate_evidence)
            cat_defaults = CATEGORY_OPUSCAR_DEFAULTS.get(seed.get("category_key", batch_key), CATEGORY_OPUSCAR_DEFAULTS["A"])
            cand_id = f"cand-{uuid.uuid4().hex[:8]}"
            payload = {
                "id": cand_id,
                "cycle_id": cycle_id,
                "batch": batch_key,
                "niche_name": seed["niche"],
                "category": seed["category"],
                "primary_url": primary_url,
                "secondary_urls": [e.get("url") for e in candidate_evidence[1:4] if e.get("url")],
                "source_platform": source_platform,
                "publication_timestamp": pub_ts,
                "event_date": pub_ts,
                "measured_views": total_views if measured_views else None,
                "evidence_count": len(candidate_evidence),
                "evidence_coverage": coverage,
                "evidence_status": "creative_no_factual_claims" if creative_seed else corrob["evidence_status"],
                "independent_publisher_count": corrob["independent_publisher_count"],
                "best_direct_source_trust": corrob["best_direct_source_trust"],
                "top_topic": top_title,
                "story_mode": "original_fiction" if creative_seed and story_mode == "auto" else story_mode,
                "story_angle": seed.get("story_angle") or "research-led story with a clear human hook",
                "storytelling_potential": 0.85 if batch_key in ("A", "C") else 0.8,
                "rights_cleared": True,
                "production_complexity": "medium" if batch_key == "C" else "low",
                "style_reference": style_profile,
                "opuscar_style": seed.get("opuscar_style") or cat_defaults["opuscar_style"],
                "render_mode": seed.get("render_mode") or cat_defaults["render_mode"],
                "primary_engine": "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
                "code_engine": "shinyobjectz/raea",
                "evidence": candidate_evidence,
            }

            with store._conn() as conn:
                conn.execute(
                    """INSERT INTO research_candidates
                    (id, cycle_id, batch, niche_name, category, source_platform, primary_url, score, confidence, stage_reached, rights_cleared, payload_json, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        cand_id,
                        cycle_id,
                        batch_key,
                        seed["niche"],
                        seed["category"],
                        source_platform,
                        primary_url,
                        0.0,
                        coverage,
                        1,
                        1,
                        json.dumps(payload),
                        now,
                    ),
                )
                for ev in candidate_evidence[:5]:
                    conn.execute(
                        """INSERT INTO trend_evidence
                        (id, candidate_id, source_url, platform, published_at, views, engagement, evidence_json, captured_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (
                            f"ev-{uuid.uuid4().hex[:8]}",
                            cand_id,
                            ev.get("url", primary_url),
                            ev.get("source_platform", source_platform),
                            ev.get("published_at"),
                            int(ev["views"]) if isinstance(ev.get("views"), int) else 0,
                            float(ev["engagement"]) if isinstance(ev.get("engagement"), (int, float)) else 0.0,
                            json.dumps(ev),
                            now,
                        ),
                    )
            discovered.append(payload)

    return discovered
