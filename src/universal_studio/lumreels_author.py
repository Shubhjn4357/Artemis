"""
LumReels AI Scene Authoring & Deterministic VideoScene Builder.
Generates self-contained HTML5 Canvas/Isometric-3D scenes implementing VideoScene.define({ duration, render(t) })
with animated characters, moving town objects, and cinematic multi-shot moving camera choreography.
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
    """Build a deterministic VideoScene.define({ duration, render(t) }) HTML scene with animated cast & cinematic camera."""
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
            "purpose": str(sc.get("purpose") or "beat").upper(),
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
    html, body {{ width: 100%; height: 100%; overflow: hidden; background: #2563eb; font-family: system-ui, -apple-system, sans-serif; }}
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
  {{ gx: -2, gy: -2, h: 1.35, top: "#fbbf24", left: "#d97706", right: "#b45309", label: "Old Bakery" }},
  {{ gx:  0, gy: -2, h: 1.95, top: "#38bdf8", left: "#0284c7", right: "#0369a1", label: "Clockhouse" }},
  {{ gx:  2, gy: -2, h: 1.15, top: "#4ade80", left: "#16a34a", right: "#15803d", label: "Oak Tree" }},
  {{ gx: -2, gy:  0, h: 2.15, top: "#fb7185", left: "#e11d48", right: "#be123c", label: "Swapped Home" }},
  {{ gx:  0, gy:  0, h: 1.65, top: "#a78bfa", left: "#7c3aed", right: "#5b21b6", label: "Town Hall" }},
  {{ gx:  2, gy:  0, h: 1.35, top: "#facc15", left: "#ca8a04", right: "#a16207", label: "Market" }},
  {{ gx: -2, gy:  2, h: 1.10, top: "#34d399", left: "#059669", right: "#047857", label: "Park" }},
  {{ gx:  0, gy:  2, h: 1.75, top: "#fb923c", left: "#ea580c", right: "#c2410c", label: "Corner Shop" }},
  {{ gx:  2, gy:  2, h: 1.45, top: "#60a5fa", left: "#2563eb", right: "#1d4ed8", label: "Station" }}
];

function drawCloud(x, y, scale) {{
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.arc(46, -12, 54, 0, Math.PI * 2);
  ctx.arc(98, 2, 40, 0, Math.PI * 2);
  ctx.arc(48, 16, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}}

function drawIsoBox(cx, cy, size, heightPx, topC, leftC, rightC, drawWindows) {{
  const dx = size * 0.866;
  const dy = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - heightPx - dy);
  ctx.lineTo(cx + dx, cy - heightPx);
  ctx.lineTo(cx, cy - heightPx + dy);
  ctx.lineTo(cx - dx, cy - heightPx);
  ctx.closePath();
  ctx.fillStyle = topC;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - dx, cy - heightPx);
  ctx.lineTo(cx, cy - heightPx + dy);
  ctx.lineTo(cx, cy + dy);
  ctx.lineTo(cx - dx, cy);
  ctx.closePath();
  ctx.fillStyle = leftC;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + dx, cy - heightPx);
  ctx.lineTo(cx, cy - heightPx + dy);
  ctx.lineTo(cx, cy + dy);
  ctx.lineTo(cx + dx, cy);
  ctx.closePath();
  ctx.fillStyle = rightC;
  ctx.fill();

  if (drawWindows) {{
    ctx.fillStyle = "rgba(254, 249, 195, 0.92)";
    const wy = cy - heightPx * 0.62;
    ctx.beginPath();
    ctx.moveTo(cx - dx * 0.62, wy);
    ctx.lineTo(cx - dx * 0.34, wy + dy * 0.28);
    ctx.lineTo(cx - dx * 0.34, wy + dy * 0.28 + 20);
    ctx.lineTo(cx - dx * 0.62, wy + 20);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + dx * 0.34, wy + dy * 0.28);
    ctx.lineTo(cx + dx * 0.62, wy);
    ctx.lineTo(cx + dx * 0.62, wy + 20);
    ctx.lineTo(cx + dx * 0.34, wy + dy * 0.28 + 20);
    ctx.closePath();
    ctx.fill();
  }}
}}

function drawCharacter(x, y, t, scale, coatColor, facing) {{
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);
  const stride = Math.sin(t * 7.5);
  const bounce = Math.abs(Math.cos(t * 7.5)) * 4;

  // Ground shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Articulated legs
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, -18 - bounce);
  ctx.lineTo(-4 + stride * 12, 2);
  ctx.moveTo(4, -18 - bounce);
  ctx.lineTo(4 - stride * 12, 2);
  ctx.stroke();

  // Coat / torso
  ctx.fillStyle = coatColor;
  ctx.beginPath();
  ctx.roundRect(-13, -48 - bounce, 26, 32, 9);
  ctx.fill();

  // Swinging arm + flashlight/lantern
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(6, -42 - bounce);
  ctx.lineTo(18 + stride * 6, -24 - bounce);
  ctx.stroke();
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.arc(20 + stride * 6, -22 - bounce, 5, 0, Math.PI * 2);
  ctx.fill();

  // Head + eyes
  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.arc(0, -60 - bounce, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(5, -62 - bounce, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Beanie / cap
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(0, -65 - bounce, 12, Math.PI, 0);
  ctx.fill();
  ctx.restore();
}}

function drawTownCar(x, y, color) {{
  ctx.save();
  ctx.translate(x, y);
  drawIsoBox(0, 0, 18, 12, color, "#1e293b", "#0f172a", false);
  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.arc(14, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}}

function drawPill(x, y, text, dotColor) {{
  ctx.save();
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  const w = ctx.measureText(text).width + 52;
  const h = 44;
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 22);
  ctx.fill();
  ctx.fillStyle = dotColor;
  ctx.beginPath();
  ctx.arc(x - w / 2 + 20, y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "left";
  ctx.fillText(text, x - w / 2 + 34, y + 7);
  ctx.restore();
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
    const active = BEATS.find(b => t >= b.start && t < b.end) || BEATS[BEATS.length - 1] || {{ text: TITLE, index: 1, purpose: "HOOK", start: 0, end: DURATION }};
    const localT = Math.max(0, Math.min(1, (t - active.start) / Math.max(0.2, active.end - active.start)));
    const beatIdx = (active.index || 1) - 1;

    // Sky transitions subtly from dawn blue -> golden midday -> twilight mystery
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `hsl(${{218 + progress * 22}}, 72%, ${{46 - progress * 14}}%)`);
    sky.addColorStop(0.55, `hsl(${{212 + progress * 18}}, 80%, ${{62 - progress * 12}}%)`);
    sky.addColorStop(1, "#bae6fd");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sun glow
    const sunX = W * (0.78 - progress * 0.25);
    const sunY = H * (0.24 + Math.sin(progress * Math.PI) * 0.04);
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
    sunGrad.addColorStop(0, "rgba(255,255,255,0.95)");
    sunGrad.addColorStop(0.35, "rgba(254,249,195,0.45)");
    sunGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, W, H);

    // Drifting clouds
    drawCloud(((t * 28) % 1300) - 150, 385, 1.15);
    drawCloud(1020 - ((t * 18) % 1200), 305, 1.35);

    // Cinematic multi-shot camera choreography per beat (wide -> tracking -> close-up push-in -> reveal)
    const camAngle = t * 0.32;
    const shotZooms = [0.95, 1.18, 1.32, 1.42, 1.12];
    const baseZoom = shotZooms[beatIdx % shotZooms.length];
    const camZoom = baseZoom + localT * 0.14;
    const camPanX = Math.cos(t * 0.52) * 58 - (beatIdx === 2 ? 40 : 0);
    const camPanY = Math.sin(t * 0.65) * 28 + (beatIdx >= 2 ? 32 : 0);

    ctx.save();
    ctx.translate(W / 2 + camPanX, H * 0.47 + camPanY);
    ctx.scale(camZoom, camZoom);

    const bob = Math.sin(t * 1.5) * 10;
    drawIsoBox(0, 145 + bob, 320, 70, "#4d7c0f", "#78350f", "#451a03", false);
    for (let gx = -3; gx <= 3; gx++) {{
      for (let gy = -3; gy <= 3; gy++) {{
        const px = (gx - gy) * 44;
        const py = (gx + gy) * 25 + 62 + bob;
        const even = (gx + gy) % 2 === 0;
        drawIsoBox(px, py, 44, 16, even ? "#4ade80" : "#22c55e", "#65a30d", "#4d7c0f", false);
      }}
    }}

    // Houses physically lift, swap places in 3D, and settle with shadows
    const swapCycle = t % 4.5;
    const swapLerp = 0.5 - 0.5 * Math.cos(Math.min(1, swapCycle / 1.6) * Math.PI);
    const swapLift = Math.sin(Math.min(1, swapCycle / 1.6) * Math.PI) * 52;
    const swapDir = Math.floor(t / 4.5) % 2;
    const f = swapDir === 0 ? swapLerp : 1 - swapLerp;

    const sorted = BLOCKS.map((b, i) => {{
      let gx = b.gx, gy = b.gy, lift = 0;
      if (i === 1) {{ gx = 0 + (-2 - 0) * f; gy = -2 + (0 - (-2)) * f; lift = swapLift; }}
      if (i === 3) {{ gx = -2 + (0 - (-2)) * f; gy = 0 + (-2 - 0) * f; lift = swapLift; }}
      const rx = gx * Math.cos(camAngle * 0.22) - gy * Math.sin(camAngle * 0.22);
      const ry = gx * Math.sin(camAngle * 0.22) + gy * Math.cos(camAngle * 0.22);
      return {{ ...b, rx, ry, lift, depth: rx + ry }};
    }}).sort((a, b) => a.depth - b.depth);

    let focusPoint = null;
    for (const b of sorted) {{
      const px = (b.rx - b.ry) * 68;
      const py = (b.rx + b.ry) * 38 + 44 + bob - b.lift;
      const hPx = b.h * 58;
      drawIsoBox(px, py, 48, hPx, b.top, b.left, b.right, true);
      if (b.label === "Swapped Home") focusPoint = {{ x: px, y: py - hPx }};
    }}

    // Moving town vehicles along the isometric street
    const carPhase = (t * 0.45) % 1;
    const carGx = -2.4 + carPhase * 4.8;
    const carPx = (carGx - 1.0) * 68;
    const carPy = (carGx + 1.0) * 38 + 46 + bob;
    drawTownCar(carPx, carPy, "#f97316");

    // Moving protagonist & neighbor walking through the block town
    const heroGx = -1.6 + Math.sin(t * 0.7) * 1.4;
    const heroGy = 1.1 + Math.cos(t * 0.5) * 0.8;
    const heroPx = (heroGx - heroGy) * 68;
    const heroPy = (heroGx + heroGy) * 38 + 48 + bob;
    drawCharacter(heroPx, heroPy, t, 1.05, "#2563eb", Math.cos(t * 0.7) >= 0 ? 1 : -1);

    const neighborGx = 1.4 - Math.sin(t * 0.55) * 1.1;
    const neighborGy = -0.8 + Math.cos(t * 0.6) * 0.7;
    const neighborPx = (neighborGx - neighborGy) * 68;
    const neighborPy = (neighborGx + neighborGy) * 38 + 48 + bob;
    drawCharacter(neighborPx, neighborPy, t + 1.4, 0.95, "#16a34a", Math.sin(t * 0.55) >= 0 ? -1 : 1);

    if (focusPoint) {{
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(focusPoint.x, focusPoint.y - 12);
      ctx.lineTo(focusPoint.x - 140, focusPoint.y - 110);
      ctx.stroke();
      drawPill(focusPoint.x - 140, focusPoint.y - 115, "Swapped overnight", "#e11d48");
    }}
    ctx.restore();

    // Top status pill & style headline
    drawPill(210, 108, `${{active.purpose || "STORY"}} · #${{STYLE_ID}}`, "#16a34a");
    ctx.save();
    ctx.fillStyle = "#15803d";
    ctx.beginPath();
    ctx.roundRect(W / 2 - 280, 168, 560, 74, 37);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 32px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(STYLE_NAME.slice(0, 32), W / 2, 216);
    ctx.restore();

    // Lower-third caption card
    const lines = wrapText(active.text, W - 180, 48);
    const boxH = Math.max(120, lines.length * 64 + 54);
    const boxY = H * 0.74;
    ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
    ctx.beginPath();
    ctx.roundRect(64, boxY - 38, W - 128, boxH, 28);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    lines.forEach((line, idx) => {{
      const y = boxY + 24 + idx * 62 + (1 - Math.min(1, localT * 5)) * 12;
      ctx.fillText(line, W / 2, y);
    }});
    ctx.textAlign = "left";

    // Progress bar
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(64, H - 76, W - 128, 8);
    ctx.fillStyle = "#15803d";
    ctx.fillRect(64, H - 76, (W - 128) * progress, 8);
  }}
}});
</script>
<!-- Style hint: {style_hint} -->
</body>
</html>"""
