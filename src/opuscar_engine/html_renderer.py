"""Self-contained Lemo-Opuscar HTML5 Canvas Renderer (window.READY / window.render(t) / window.TEXTS(t) / window.EV)."""

from __future__ import annotations

import json
from typing import Any, Dict


def _luma(hex_color: str) -> float:
    h = (hex_color or "#0F172A").strip().lstrip("#")
    if len(h) != 6:
        return 0.0
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def render_opuscar_html_page(treatment: Dict[str, Any], width: int = 1080, height: int = 1920) -> str:
    """Produces a deterministic HTML5 Canvas composition compatible with Playwright & Lemo-Opuscar core/render."""
    style = treatment["style"]
    palette = style.get("palette") or ["#0F172A", "#F8FAFC", "#38BDF8"]
    bg_color = palette[0]
    bg_luma = _luma(bg_color)
    # Pick highest-contrast foreground from palette, or crisp white/ink fallback
    candidates = [c for c in palette[1:] if abs(_luma(c) - bg_luma) >= 0.35]
    fg_color = max(candidates, key=lambda c: abs(_luma(c) - bg_luma)) if candidates else ("#F8FAFC" if bg_luma < 0.5 else "#0F172A")
    accent_color = next((c for c in palette[1:] if c != fg_color), "#38BDF8" if bg_luma < 0.5 else "#2563EB")
    dur = float(treatment["specs"]["duration_sec"])
    shots_json = json.dumps(treatment["shot_list"], ensure_ascii=False)
    ev_json = json.dumps(
        [{"t": s["start_sec"], "type": "shot", "label": s["purpose"], "camera": s["camera_move"]} for s in treatment["shot_list"]],
        ensure_ascii=False,
    )
    title = json.dumps(treatment["topic"], ensure_ascii=False)
    style_label = json.dumps(f"{style.get('en', '')} · {treatment['mode']['id']}", ensure_ascii=False)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>{treatment['topic']} — Lemo-Opuscar</title>
<style>
  html, body {{ margin: 0; padding: 0; background: {bg_color}; overflow: hidden; }}
  canvas {{ display: block; width: {width}px; height: {height}px; }}
</style>
</head>
<body>
<canvas id="stage" width="{width}" height="{height}"></canvas>
<script>
const W = {width}, H = {height};
const SHOTS = {shots_json};
const TITLE = {title};
const STYLE_LABEL = {style_label};
const BG = {json.dumps(bg_color)}, FG = {json.dumps(fg_color)}, ACCENT = {json.dumps(accent_color)};
const ctx = document.getElementById('stage').getContext('2d');

function clamp(x, a, b) {{ return Math.max(a, Math.min(b, x)); }}
function eio(t) {{ t = clamp(t, 0, 1); return t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2; }}

window.DUR = {dur:.2f};
window.EV = {ev_json};
window.TEXTS = function(t) {{
  const s = SHOTS.find(x => t >= x.start_sec && t < x.start_sec + x.duration_sec) || SHOTS[SHOTS.length - 1];
  return [{{ id: 'sub_' + s.shot_index, text: s.subtitle, x0: 80, y0: H - 280, x1: W - 80, y1: H - 120 }}];
}};

window.render = function(t) {{
  const s = SHOTS.find(x => t >= x.start_sec && t < x.start_sec + x.duration_sec) || SHOTS[SHOTS.length - 1];
  const localT = clamp((t - s.start_sec) / Math.max(0.1, s.duration_sec), 0, 1);
  const ease = eio(localT);
  const cm = String(s.camera_move || 'zoom_in');
  const zoom = (cm.includes('out') || cm.includes('pull')) ? (1.16 - 0.16 * ease) : (cm.includes('orbit') ? (1.02 + 0.06 * Math.sin(ease * Math.PI)) : (1.0 + 0.14 * ease));
  const panX = cm.includes('pan_left') ? (0.5 - ease) * 110 : (cm.includes('pan') ? (ease - 0.5) * 110 : 0);
  const panY = cm.includes('orbit') ? Math.sin(ease * Math.PI * 2) * 28 : 0;
  const tiltRad = cm.includes('orbit') ? Math.sin(ease * Math.PI) * 0.035 : 0;

  ctx.save();
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  ctx.translate(W / 2 + panX, H / 2 + panY);
  ctx.rotate(tiltRad);
  ctx.scale(zoom, zoom);
  ctx.translate(-W / 2, -H / 2);

  // Technical / blueprint background grid
  ctx.strokeStyle = FG;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.09;
  for (let gx = 60; gx < W; gx += 60) {{ ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }}
  for (let gy = 60; gy < H; gy += 60) {{ ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }}

  // Architectural / geometric kinetic frame
  ctx.strokeStyle = FG;
  ctx.lineWidth = 3.5;
  ctx.globalAlpha = 0.45 + 0.45 * ease;
  ctx.strokeRect(72, 140, W - 144, H - 280);

  // Orbiting 2D/3D accent rings & vector axis crosshairs
  const cx = W / 2, cy = H * 0.43;
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, 200 + 36 * Math.sin(t * 1.4), 0, Math.PI * 2 * clamp(ease * 1.25, 0.12, 1));
  ctx.stroke();

  ctx.strokeStyle = FG;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 130, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ease);
  ctx.stroke();

  // Animated 3D-style orbital ellipse + vector satellites + inline callout nodes
  const ang = t * 1.6 + s.shot_index * 0.7;
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 240, 88 + 24 * Math.sin(t * 2.0), tiltRad * 2.5, 0, Math.PI * 2 * clamp(ease * 1.4, 0.2, 1));
  ctx.stroke();

  const sx = cx + Math.cos(ang) * 240;
  const sy = cy + Math.sin(ang) * (88 + 24 * Math.sin(t * 2.0));
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(sx, sy, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = FG;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * 165, cy + Math.sin(ang) * 165);
  ctx.stroke();

  // Animated per-beat progress timeline bar
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(110, H * 0.73, W - 220, 8);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(110, H * 0.73, (W - 220) * ease, 8);

  ctx.globalAlpha = 1;
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(STYLE_LABEL.toUpperCase() + '  |  BEAT ' + s.shot_index + '/' + SHOTS.length, 110, 210);

  ctx.fillStyle = FG;
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(TITLE.slice(0, 34), 110, H * 0.64);

  ctx.font = '32px sans-serif';
  ctx.globalAlpha = 0.88;
  ctx.fillText(cm + ' · ' + (s.inline_animation || s.framing) + ' · ' + s.angle, 110, H * 0.69);
  ctx.restore();

  // Subtitle safe overlay box
  ctx.fillStyle = 'rgba(6, 12, 28, 0.78)';
  ctx.fillRect(72, H - 270, W - 144, 140);
  ctx.strokeStyle = FG;
  ctx.lineWidth = 2;
  ctx.strokeRect(72, H - 270, W - 144, 140);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(s.subtitle.slice(0, 48), 104, H - 190);
}};

window.READY = true;
window.render(0);
</script>
</body>
</html>
"""
