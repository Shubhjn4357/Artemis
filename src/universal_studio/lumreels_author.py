"""
LumReels AI Scene Authoring & Deterministic VideoScene Builder.
Generates self-contained HTML5 Canvas/Isometric-3D scenes implementing VideoScene.define({ duration, render(t) })
with inline moving camera choreography and beat-synced kinetic typography.
"""

from __future__ import annotations

import html
import json
from typing import Any, Dict, List

from src.video_studio.lumreels_catalog import get_lumreels_guidance, list_lumreels_templates


def rewrite_script_for_template(script_text: str, template_id: str) -> Dict[str, Any]:
    """Structures raw script text into beat-timed scenes aligned with a LumReels template."""
    tid = str(template_id or "049").replace("lumreels_", "").strip() or "049"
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


def build_lumreels_scene_html(story_plan: Dict[str, Any], template_id: str = "049") -> str:
    """Build a deterministic VideoScene.define({ duration, render(t) }) HTML scene with moving camera."""
    tid = str(template_id or "049").replace("lumreels_", "").strip() or "049"
    matches = [t for t in list_lumreels_templates() if t.get("id") == tid]
    tpl_name = str((matches[0].get("name_en") if matches else None) or f"Style #{tid}")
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
    title = html.escape(str(story_plan.get("topic") or tpl_name))
    beats_json = json.dumps(beats, ensure_ascii=False)
    style_hint = html.escape(guidance[:140].replace("\n", " "))

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>{title}</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{ width: 100%; height: 100%; overflow: hidden; background: #0b1020; font-family: system-ui, -apple-system, sans-serif; }}
    canvas {{ display: block; width: 100%; height: 100%; }}
  </style>
</head>
<body>
<canvas id="stage" width="1080" height="1920"></canvas>
<script>
const BEATS = {beats_json};
const DURATION = {total_duration};
const STYLE_ID = {json.dumps(tid)};
const STYLE_NAME = {json.dumps(tpl_name)};
const TITLE = {json.dumps(str(story_plan.get("topic") or ""))};
const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

const BLOCKS = [
  {{ gx: -2, gy: -2, h: 1.4, top: "#f59e0b", left: "#d97706", right: "#b45309", roof: true }},
  {{ gx:  0, gy: -2, h: 2.1, top: "#38bdf8", left: "#0284c7", right: "#0369a1", roof: true }},
  {{ gx:  2, gy: -2, h: 1.2, top: "#34d399", left: "#059669", right: "#047857", roof: false }},
  {{ gx: -2, gy:  0, h: 2.4, top: "#fb7185", left: "#e11d48", right: "#be123c", roof: true }},
  {{ gx:  0, gy:  0, h: 1.8, top: "#a78bfa", left: "#7c3aed", right: "#5b21b6", roof: true }},
  {{ gx:  2, gy:  0, h: 1.5, top: "#facc15", left: "#ca8a04", right: "#a16207", roof: false }},
  {{ gx: -2, gy:  2, h: 1.3, top: "#4ade80", left: "#16a34a", right: "#15803d", roof: false }},
  {{ gx:  0, gy:  2, h: 2.0, top: "#f97316", left: "#ea580c", right: "#c2410c", roof: true }},
  {{ gx:  2, gy:  2, h: 1.7, top: "#60a5fa", left: "#2563eb", right: "#1d4ed8", roof: true }}
];

function drawIsoBox(cx, cy, size, heightPx, topC, leftC, rightC, hasRoof) {{
  const dx = size * 0.866;
  const dy = size * 0.5;
  // Top face
  ctx.beginPath();
  ctx.moveTo(cx, cy - heightPx - dy);
  ctx.lineTo(cx + dx, cy - heightPx);
  ctx.lineTo(cx, cy - heightPx + dy);
  ctx.lineTo(cx - dx, cy - heightPx);
  ctx.closePath();
  ctx.fillStyle = topC;
  ctx.fill();

  // Left face
  ctx.beginPath();
  ctx.moveTo(cx - dx, cy - heightPx);
  ctx.lineTo(cx, cy - heightPx + dy);
  ctx.lineTo(cx, cy + dy);
  ctx.lineTo(cx - dx, cy);
  ctx.closePath();
  ctx.fillStyle = leftC;
  ctx.fill();

  // Right face
  ctx.beginPath();
  ctx.moveTo(cx + dx, cy - heightPx);
  ctx.lineTo(cx, cy - heightPx + dy);
  ctx.lineTo(cx, cy + dy);
  ctx.lineTo(cx + dx, cy);
  ctx.closePath();
  ctx.fillStyle = rightC;
  ctx.fill();

  // Warm glowing window squares on front faces
  ctx.fillStyle = "rgba(254, 240, 138, 0.85)";
  const winW = size * 0.16;
  ctx.fillRect(cx - dx * 0.58, cy - heightPx * 0.65, winW, winW * 1.2);
  ctx.fillRect(cx + dx * 0.34, cy - heightPx * 0.58, winW, winW * 1.2);

  if (hasRoof) {{
    ctx.beginPath();
    ctx.moveTo(cx, cy - heightPx - dy * 1.85);
    ctx.lineTo(cx + dx, cy - heightPx);
    ctx.lineTo(cx, cy - heightPx + dy);
    ctx.lineTo(cx - dx, cy - heightPx);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fill();
  }}
}}

function wrapText(text, maxWidth, fontSize) {{
  ctx.font = `800 ${{fontSize}}px system-ui, -apple-system, sans-serif`;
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
    const active = BEATS.find(b => t >= b.start && t < b.end) || BEATS[BEATS.length - 1] || {{ text: TITLE, index: 1, start: 0, end: DURATION }};
    const localT = Math.max(0, Math.min(1, (t - active.start) / Math.max(0.2, active.end - active.start)));

    // Sky gradient shifting smoothly over the story
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `hsl(${{215 + progress * 25}}, 55%, 16%)`);
    sky.addColorStop(0.55, `hsl(${{225 + progress * 20}}, 48%, 24%)`);
    sky.addColorStop(1, "#070b14");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Inline moving camera: continuous orbit + beat zoom push-in + vertical parallax
    const camAngle = t * 0.35;
    const camZoom = 1.0 + Math.sin(t * 0.55) * 0.08 + localT * 0.06;
    const camPanX = Math.cos(t * 0.45) * 48;
    const camPanY = Math.sin(t * 0.6) * 26;

    ctx.save();
    ctx.translate(W / 2 + camPanX, H * 0.44 + camPanY);
    ctx.scale(camZoom, camZoom);

    // Floating isometric island base slab
    const bob = Math.sin(t * 1.6) * 14;
    drawIsoBox(0, 120 + bob, 320, 75, "#4ade80", "#78350f", "#451a03", false);

    // Rotating & swapping block town houses
    const swapPhase = Math.floor(t / 4.0) % 2;
    const sorted = BLOCKS.map((b, i) => {{
      let gx = b.gx, gy = b.gy;
      if (i === 1 && swapPhase === 1) {{ gx = -2; gy = 0; }}
      if (i === 3 && swapPhase === 1) {{ gx = 0; gy = -2; }}
      const rx = gx * Math.cos(camAngle * 0.25) - gy * Math.sin(camAngle * 0.25);
      const ry = gx * Math.sin(camAngle * 0.25) + gy * Math.cos(camAngle * 0.25);
      return {{ ...b, rx, ry, depth: rx + ry }};
    }}).sort((a, b) => a.depth - b.depth);

    for (const b of sorted) {{
      const px = (b.rx - b.ry) * 68;
      const py = (b.rx + b.ry) * 38 + 45 + bob;
      const pulse = 1 + Math.sin(t * 2.2 + b.gx) * 0.04;
      drawIsoBox(px, py, 54, b.h * 62 * pulse, b.top, b.left, b.right, b.roof);
    }}
    ctx.restore();

    // Top style badge
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.fillRect(64, 82, 460, 54);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "700 22px monospace";
    ctx.fillText(`#${{STYLE_ID}} · ${{STYLE_NAME.slice(0, 26)}}`, 84, 117);

    // Kinetic caption box at lower third
    const lines = wrapText(active.text, W - 160, 52);
    const boxH = Math.max(120, lines.length * 68 + 56);
    const boxY = H * 0.73;
    ctx.fillStyle = "rgba(7, 11, 20, 0.78)";
    ctx.fillRect(56, boxY - 40, W - 112, boxH);
    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    lines.forEach((line, idx) => {{
      const y = boxY + 26 + idx * 66 + (1 - Math.min(1, localT * 5)) * 14;
      ctx.fillText(line, W / 2, y);
    }});
    ctx.textAlign = "left";

    // Progress bar
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fillRect(64, H - 82, W - 128, 8);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(64, H - 82, (W - 128) * progress, 8);
  }}
}});
</script>
<!-- Style hint: {style_hint} -->
</body>
</html>"""
