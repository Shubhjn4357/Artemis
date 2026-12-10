# Animated Story Trend Finder

A single-file Python source discovery pipeline for animated short-form storytelling. It focuses on:

- What-if science and future scenarios
- Historical battles, conflicts, rivalries and turning points
- Strategy, tactics, chess, leadership and decision-making
- Current viral stories and internet trends
- Empires, mythology, archaeology and alternate history
- Nature, survival and evolution
- Gaming, cricket, football and Formula 1
- Engineering, inventions and historical disaster lessons

## 1. Install

Python 3.10+ is recommended.

```bash
python -m venv .venv
```

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements_trend_finder.txt
```

macOS/Linux:

```bash
source .venv/bin/activate
python -m pip install -r requirements_trend_finder.txt
```

## 2. Run

```bash
python animated_story_trend_finder.py
```

Examples:

```bash
# Topics published in the last 3 days, return up to 40
python animated_story_trend_finder.py --days 3 --limit 40

# Avoid Reddit and GDELT if they rate-limit or are unavailable
python animated_story_trend_finder.py --no-reddit --no-gdelt

# Query more niches dynamically
python animated_story_trend_finder.py --max-dynamic-niches 40

# Use US edition of Google News
python animated_story_trend_finder.py --region US --language en-US
```

## 3. Output files

The script creates `trend_output/`:

- `topics.json`: ranked topics, story hook seeds, animation direction, source links and research status.
- `topics.csv`: spreadsheet-friendly shortlist.
- `source_health.json`: HTTP/feed health snapshot.
- `discovered_sources.json`: possible RSS feeds found by inspecting publisher article pages.
- `approved_feeds.json`: optional list of manually approved feeds.

## 4. Approve a newly discovered RSS feed

The script never trusts or ingests a newly discovered feed automatically. Review `discovered_sources.json`, open the publisher, check editorial standards and source quality, then add an approved feed to `trend_output/approved_feeds.json`:

```json
[
  {
    "url": "https://publisher.example/feed/",
    "name": "Publisher Name",
    "category_key": "B",
    "niche": "Historical research",
    "opuscar_style": "map-explainer",
    "render_mode": "hybrid_2d_3d",
    "style_reference": "animref/reanimate_ref_01.mp4",
    "primary_engine": "sand-ai/MAGI-2-preview",
    "code_engine": "shinyobjectz/raea"
  }
]
```

Valid category keys are `A` through `H`. Use HTTPS feeds only. Remove a feed from this file to stop ingesting it.

## 5. Important scoring rules

The `trend_score` is a **discovery priority score**, not a prediction of Instagram, YouTube or TikTok views. It combines:

- Recency within the requested lookback window
- Storytelling potential in the title and summary
- Quality of direct publisher RSS sources
- Independent publisher corroboration
- Presence in a Reddit top-week discovery feed

Google News, Reddit and GDELT are treated as discovery signals. Only direct publisher RSS items count toward the source corroboration status. A topic marked `discovery_signal_only` is not ready for a fact-based script.

## 6. Suggested agent workflow

1. **Trend Finder:** run this script and select high-score stories.
2. **Research Agent:** open each original article; locate primary papers, official archives, original documents or first-party records.
3. **Fact Checker:** store each claim with a source URL, publication date, evidence excerpt and confidence label.
4. **Story Director:** choose a format: what-if simulation, historical turning point, strategy breakdown, mystery investigation or current explainer.
5. **Script Agent:** write a hook, premise, escalation, evidence-backed reveal and open loop.
6. **Visual Director:** produce a visual plan with character continuity, `animref/` + `/rea-video` 2D/3D camera/motion specs, and `sand-ai/MAGI-2-preview` T2V/I2V + native audio generation.
7. **Quality Gate:** reject unsupported claims, misleading dates, unverified numbers and duplicate topics before generation.

For historical conflicts, keep animated reconstructions at a high-level historical/contextual level. Do not turn the source material into instructions for carrying out real-world violence.

## 7. Limitations

- Google News RSS is a useful search feed, not a guaranteed stable public API.
- Reddit RSS can be rate-limited or blocked. The script records failures and continues.
- GDELT is rate-limited; the script spaces requests to avoid hammering it.
- RSS availability and publisher access can change. Check `source_health.json` after each run.
- The script discovers story candidates. It does not read every full article, independently verify claims, predict virality, or generate the final video.
- Platform-level engagement data requires authorized platform APIs or analytics access. RSS presence alone is not a view-count signal.
