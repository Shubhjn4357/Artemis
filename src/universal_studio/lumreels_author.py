"""
LumReels AI Scene Authoring & Deterministic VideoScene Builder.
Generates self-contained HTML5 Canvas/SVG scenes implementing VideoScene.define({ duration, render(t) }).
"""

from __future__ import annotations

import html
import json
from typing import Any, Dict, List

from src.video_studio.lumreels_catalog import get_lumreels_guidance, list_lumreels_templates


def rewrite_script_for_template(script_text: str, template_id: str) -> Dict[str, Any]:
    """Structures raw script text into beat-timed scenes aligned with a LumReels template."""
    tid = str(template_id or "009").replace("lumreels_", "").strip() or "009"
    matches = [t for t in list_lumreels_templates() if t.get("id") == tid]
    tpl = matches[0] if matches else {"id": tid, "name_en": f"Style #{tid}", "genre": "explainer"}
    sentences = [s.strip() for s in script_text.replace("\n", ". ").split(".") if s.strip()]
    if not sentences:
        sentences = [script_text.strip() or "Every detail reveals the hidden mechanism."]
    scenes: List[Dict[str, Any]] = []
    for idx, line in enumerate(sentences[:6], start=1):
        scenes.append({
            "scene_index": idx,
            "purpose": "hook" if idx == 1 else ("payoff" if idx == len(sentences[:6]) else "beat"),
            "narration": line,
            "duration_sec": max(3.5, min(9.0, len(line.split()) / 2.2)),
        })
    return {
        "template_id": tid,
        "template_name": tpl.get("name_en") or tpl.get("name"),
        "scenes": scenes,
    }


def build_lumreels_scene_html(story_plan: Dict[str, Any], template_id: str = "009") -> str:
    """Build a deterministic VideoScene.define({ duration, render(t) }) HTML scene."""
    tid = str(template_id or "009").replace("lumreels_", "").strip() or "009"
    guidance = get_lumreels_guidance(tid) or ""
    scenes_in = story_plan.get("scenes") if isinstance(story_plan.get("scenes"), list) else []
    beats: List[Dict[str, Any]] = []
    cursor = 0.0
    for idx, sc in enumerate(scenes_in):
        if not isinstance(sc, dict):
            continue
        dur = float(sc.get("duration_sec") or 6.0)
        narration = str(sc.get("caption_text") or sc.get("narration") or "").strip()
        beats.append({
            "index": idx + 1,
            "start": round(cursor, 3),
            "end": round(cursor + dur, 3),
            "purpose": str(sc.get("purpose") or "beat"),
            "text": narration,
        })
        cursor += dur
    total_duration = max(6.0, round(cursor, 3))
    title = html.escape(str(story_plan.get("topic") or f"LumReels #{tid}"))
    beats_json = json.dumps(beats, ensure_ascii=False)
    style_hint = html.escape(guidance[:140].replace("\n", " "))

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>{title}</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{ width: 100%; height: 100%; overflow: hidden; background: #09090b; font-family: system-ui, -apple-system, sans-serif; }}
    canvas {{ display: block; width: 100%; height: 100%; }}
  </style>
</head>
<body>
<canvas id="stage" width="1080" height="1920"></canvas>
<script>
const BEATS = {beats_json};
const DURATION = {total_duration};
const STYLE_ID = {json.dumps(tid)};
const TITLE = {json.dumps(str(story_plan.get("topic") or ""))};
const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

function wrapText(text, maxWidth, fontSize) {{
  ctx.font = `700 ${{fontSize}}px system-ui, -apple-system, sans-serif`;
  const words = String(text || "").split(/\\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const w of words) {{
    const test = current ? current + " " + w : w;
    if (ctx.measureText(test).width > maxWidth && current) {{
      lines.push(current);
      current = w;
    }} else {{
      current = test;
    }}
  }}
  if (current) lines.push(current);
  return lines;
}}

window.VideoScene = {{
  define(spec) {{ window.__LUMREELS_SCENE__ = spec; }}
}};

window.VideoScene.define({{
  duration: DURATION,
  render(t) {{
    const W = 1080, H = 1920;
    const progress = Math.max(0, Math.min(1, t / Math.max(0.1, DURATION)));
    const hue = (parseInt(STYLE_ID, 10) * 37 + progress * 45) % 360;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, `hsl(${{hue}}, 38%, 10%)`);
    grad.addColorStop(1, `hsl(${{(hue + 40) % 360}}, 42%, 6%)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Kinetic geometric backdrop
    ctx.save();
    ctx.strokeStyle = `hsla(${{(hue + 180) % 360}}, 80%, 65%, 0.16)`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {{
      const r = 180 + i * 95 + Math.sin(t * 1.4 + i) * 18;
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.42, r, 0, Math.PI * 2);
      ctx.stroke();
    }}
    ctx.restore();

    const active = BEATS.find(b => t >= b.start && t < b.end) || BEATS[BEATS.length - 1] || {{ text: TITLE, index: 1, start: 0, end: DURATION }};
    const localT = Math.max(0, Math.min(1, (t - active.start) / Math.max(0.2, active.end - active.start)));

    // Top badge
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(72, 96, 220, 48);
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 24px monospace";
    ctx.fillText(`STYLE #${{STYLE_ID}}`, 96, 128);

    // Progress bar
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(72, H - 96, W - 144, 8);
    ctx.fillStyle = `hsl(${{(hue + 160) % 360}}, 85%, 65%)`;
    ctx.fillRect(72, H - 96, (W - 144) * progress, 8);

    // Main caption card
    const lines = wrapText(active.text, W - 180, 58);
    const startY = H * 0.48 - (lines.length * 76) / 2;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    lines.forEach((line, idx) => {{
      const y = startY + idx * 78 + (1 - Math.min(1, localT * 4)) * 18;
      ctx.fillText(line, W / 2, y);
    }});
    ctx.textAlign = "left";
  }}
}});
</script>
<!-- Style hint: {style_hint} -->
</body>
</html>"""
