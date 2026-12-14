"""
LumReels AI Scene Authoring & Deterministic VideoScene Builder.
Assembles 3D WebGL Block Town scenes implementing VideoScene.define({ duration, render(t) })
with synced beat pacing, bold outlined word captions, and seamless t=0 loop return.
"""

from __future__ import annotations

import html
import json
from typing import Any, Dict, List

from src.universal_studio.blocktown_render_js import generate_render_loop_js
from src.universal_studio.blocktown_world_js import generate_world_builders_js
from src.video_studio.lumreels_catalog import list_lumreels_templates


def rewrite_script_for_template(script_text: str, template_id: str) -> Dict[str, Any]:
    """Structures raw script text into tight ~20s Short beats aligned with a LumReels template."""
    tid = str(template_id or "049").replace("lumreels_", "").strip() or "049"
    matches = [t for t in list_lumreels_templates() if t.get("id") == tid]
    tpl = matches[0] if matches else {"id": tid, "name_en": f"Style #{tid}", "genre": "explainer"}
    sentences = [s.strip() for s in script_text.replace("\n", ". ").split(".") if s.strip()]
    if not sentences:
        sentences = [script_text.strip() or "In Block Town, one house swaps places every midnight."]
    scenes: List[Dict[str, Any]] = []
    for idx, line in enumerate(sentences[:5], start=1):
        purpose = "hook" if idx == 1 else ("twist" if idx == 3 else ("payoff" if idx == len(sentences[:5]) else "setup"))
        scenes.append({
            "scene_index": idx,
            "purpose": purpose,
            "narration": line,
            "duration_sec": max(2.8, min(6.0, len(line.split()) / 2.6)),
        })
    return {
        "template_id": tid,
        "template_name": tpl.get("name_en") or tpl.get("name"),
        "scenes": scenes,
    }


def extract_lumreels_timing(story_plan: Dict[str, Any]) -> Dict[str, Any]:
    """Extract normalized beat list plus hook_sec, twist_sec, and total duration."""
    scenes_in = story_plan.get("scenes") if isinstance(story_plan.get("scenes"), list) else []
    beats: List[Dict[str, Any]] = []
    cursor = 0.0
    hook_end = 3.0
    twist_sec = None
    for idx, sc in enumerate(scenes_in):
        if not isinstance(sc, dict):
            continue
        dur = max(2.4, float(sc.get("duration_sec") or 4.0))
        purpose = str(sc.get("purpose") or "beat").strip().lower()
        narration = str(sc.get("caption_text") or sc.get("narration") or "").strip()
        start = round(cursor, 3)
        end = round(cursor + dur, 3)
        beats.append({"index": idx + 1, "start": start, "end": end, "purpose": purpose.upper(), "text": narration})
        if idx == 0:
            hook_end = min(3.8, max(2.6, end))
        if twist_sec is None and any(k in purpose for k in ("twist", "climax", "reveal", "escalat")):
            twist_sec = start + min(1.2, dur * 0.25)
        cursor += dur

    total_duration = max(12.0, round(cursor, 3))
    if twist_sec is None:
        twist_sec = round(beats[2]["start"] + 0.8, 3) if len(beats) >= 3 else round(total_duration * 0.54, 3)
    twist_sec = min(total_duration - 4.2, max(hook_end + 4.0, twist_sec))
    return {"beats": beats, "total_duration": total_duration, "hook_sec": round(hook_end, 3), "twist_sec": round(twist_sec, 3)}


def build_lumreels_scene_html(story_plan: Dict[str, Any], template_id: str = "049") -> str:
    """Build deterministic Three.js Block Town VideoScene.define HTML with synced captions & seamless loop."""
    tid = str(template_id or "049").replace("lumreels_", "").strip() or "049"
    timing = extract_lumreels_timing(story_plan)
    beats = timing["beats"]
    hook_rule = str(story_plan.get("winning_hook") or (beats[0]["text"] if beats else "") or "IN BLOCK TOWN, NOTHING STAYS STILL AFTER MIDNIGHT.").strip()
    if len(hook_rule) > 68:
        hook_rule = hook_rule[:65].rsplit(" ", 1)[0] + "..."
    short_banner = "ONE HOUSE SWAPS PLACES" if ("swap" in hook_rule.lower() or "block" in hook_rule.lower()) else (hook_rule.upper()[:22].rsplit(" ", 1)[0] if len(hook_rule) > 22 else hook_rule.upper())
    title = html.escape(str(story_plan.get("topic") or f"Block Town #{tid}"))

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>{title}</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{ width: 100%; height: 100%; overflow: hidden; background: #0b1938; font-family: system-ui, -apple-system, sans-serif; }}
    #gl {{ position: fixed; inset: 0; width: 100%; height: 100%; display: block; }}
    #vignette {{ position: fixed; inset: 0; pointer-events: none; background: radial-gradient(circle at 50% 45%, rgba(0,0,0,0) 54%, rgba(4,9,22,0.42) 100%); }}
    #rule-card {{ position: fixed; left: 7%; right: 7%; top: 15%; text-align: center; pointer-events: none; transition: none; }}
    #rule-card span {{ display: inline-block; padding: 1vw 2vw; color: #fef3c7; font: 900 4.2vw/1.14 Impact, 'Arial Black', system-ui, sans-serif; letter-spacing: 0.03em; text-transform: uppercase; -webkit-text-stroke: 0.95vw #000000; paint-order: stroke fill; filter: drop-shadow(0 0.8vw 1.6vw rgba(0,0,0,0.75)); }}
    #caption {{ position: fixed; left: 6%; right: 6%; top: 70%; text-align: center; pointer-events: none; color: #ffffff; font: 900 6.8vw/1.06 Impact, 'Arial Black', system-ui, sans-serif; letter-spacing: 0.02em; text-transform: uppercase; -webkit-text-stroke: 1.3vw #000000; paint-order: stroke fill; filter: drop-shadow(0 0.7vw 1.3vw rgba(0,0,0,0.7)); opacity: 0; }}
  </style>
</head>
<body>
<canvas id="gl" width="1080" height="1920"></canvas>
<div id="vignette"></div>
<div id="rule-card"><span>{html.escape(hook_rule)}</span></div>
<div id="caption"></div>
<script src="three.min.js"></script>
<script>
const BEATS = {json.dumps(beats, ensure_ascii=False)};
const DURATION = {timing["total_duration"]};
const HOOK_SEC = {timing["hook_sec"]};
const TWIST_SEC = {timing["twist_sec"]};
const RULE_SHORT = {json.dumps(short_banner, ensure_ascii=False)};
{generate_world_builders_js()}
{generate_render_loop_js()}
window.__LUMREELS_SCENE__.render(0.0);
</script>
</body>
</html>"""
