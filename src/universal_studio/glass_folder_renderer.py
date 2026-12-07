"""Ref-Matched 3D Translucent Glass Folder, Frosted Orb Card, 3D Ring & Player Renderer."""

import math
import os
from pathlib import Path
from typing import List

from playwright.sync_api import sync_playwright

ICONS_DIR = Path(r"d:\Video-genartor\workspace\raw\curated_assets\icons")


def _load_svg(name: str, color: str = "#ffffff", size: int = 18) -> str:
    path = ICONS_DIR / f"{name}.svg"
    if not path.exists():
        return ""
    svg = path.read_text(encoding="utf-8")
    svg = svg.replace('width="24"', f'width="{size}"').replace('height="24"', f'height="{size}"')
    return svg.replace('stroke="currentColor"', f'stroke="{color}"')


def _spring(t: float, delay: float = 0.0, stiffness: float = 14.0, damping: float = 7.5) -> float:
    u = max(0.0, min(1.0, (t - delay) / max(1e-4, 1.0 - delay)))
    if u <= 0.0:
        return 0.0
    if u >= 1.0:
        return 1.0
    return 1.0 - math.exp(-damping * u) * math.cos(stiffness * u)


def _fanout_html(t: float) -> str:
    """Ref 1 + Ref 3 + Ref 5: Translucent glass folder pocket in front, glowing orbs behind, 4 fanned glass cards + cursor."""
    open_p = _spring(t, delay=0.04)
    cur_p = _spring(t, delay=0.20)
    cards = [
        {"id": "01", "title": "Super_Tool.ai", "sub": "Local AI Engine", "icon": "sparkles", "glow": "#ec4899"},
        {"id": "02", "title": "Free_Access.web", "sub": "Zero Cost Tier", "icon": "globe", "glow": "#3b82f6"},
        {"id": "03", "title": "Direct_Link.url", "sub": "1-Click Copy", "icon": "link", "glow": "#10b981"},
        {"id": "04", "title": "Auto_DM.flow", "sub": "Instant Reply", "icon": "send", "glow": "#f59e0b"},
    ]
    cards_html = ""
    for i, c in enumerate(cards):
        cp = _spring(t, delay=0.06 + i * 0.06)
        fx = cp * (i - 1.5) * 126
        fy = -40 + cp * (-145 - abs(i - 1.5) * 14)
        rz = cp * (i - 1.5) * 11
        ry = cp * (1.5 - i) * 6
        sc = 0.84 + 0.16 * cp
        svg = _load_svg(c["icon"], "#ffffff", 20)
        cards_html += f"""
        <div class="g-card" style="
            z-index:{10 + i}; opacity:{0.35 + 0.65*cp:.3f};
            transform: translate(-50%, 0) translate3d({fx:.1f}px, {fy:.1f}px, {i*10}px) rotateZ({rz:.1f}deg) rotateY({ry:.1f}deg) scale({sc:.3f});
        ">
          <div class="orb-mini" style="background:{c['glow']};"></div>
          <div class="gc-top">
            <div class="gc-ico">{svg}</div>
            <span class="gc-id">{c['id']}</span>
          </div>
          <div class="gc-bot">
            <div class="gc-title">{c['title']}</div>
            <div class="gc-sub">{c['sub']}</div>
          </div>
        </div>"""

    folder_svg = _load_svg("folder-open" if open_p > 0.35 else "folder", "#ffffff", 22)
    cx = 120 - cur_p * 55
    cy = 185 - cur_p * 58
    return f"""
    <div class="stage" style="margin-top:125px;">
      <div class="ambient-orb orb-a"></div>
      <div class="ambient-orb orb-b"></div>
      <div class="folder-back">
        <div class="folder-tab"></div>
      </div>
      <div class="cards-anchor">{cards_html}</div>
      <div class="folder-front" style="transform: rotateX({open_p*-14:.1f}deg);">
        <div class="ff-brand">{folder_svg}<span>Super Tool Stack</span></div>
        <div class="ff-meta">4 modules • {int(open_p*100)}%</div>
      </div>
      <svg class="cursor" style="transform: translate({cx:.1f}px, {cy:.1f}px) scale({0.85+0.15*cur_p:.2f}); opacity:{cur_p:.2f};"
           width="44" height="44" viewBox="0 0 24 24" fill="#34d399" stroke="#ecfdf5" stroke-width="1.5">
        <polygon points="3 3 10 21 13 13 21 10 3 3"/>
      </svg>
    </div>"""


def _player_html(t: float) -> str:
    """Ref 3 + Ref 4: Translucent frosted player card over glowing orbs + non-gradient ring + 3D card ring strip."""
    sp = _spring(t, delay=0.02)
    dp = _spring(t, delay=0.20)
    pct = int(20 + 76 * max(0.0, min(1.0, t)))
    dash_off = 150.8 * (1.0 - pct / 100.0)
    play_svg = _load_svg("play", "#ffffff", 20)
    chk_svg = _load_svg("circle-check", "#34d399", 16)
    snd_svg = _load_svg("send", "#60a5fa", 16)
    zap_svg = _load_svg("zap", "#fbbf24", 16)
    bars = "".join(
        f'<i style="height:{9 + int(17 * abs(math.sin(i * 0.7 + t * 5)))}px"></i>'
        for i in range(16)
    )
    # Ref 4 miniature 3D curved ring strip above player
    ring_items = ["sparkles", "globe", "link", "send", "zap"]
    ring_html = ""
    for idx, ic in enumerate(ring_items):
        ang = (idx - 2) * 26 + (t - 0.5) * 28
        rad = math.radians(ang)
        rx = math.sin(rad) * 195
        rz = math.cos(rad) * 65 - 65
        ring_html += f'<div class="ring-tile" style="transform: translate(-50%,-50%) translate3d({rx:.1f}px, 0, {rz:.1f}px) rotateY({-ang:.1f}deg);">{_load_svg(ic, "#ffffff", 18)}</div>'

    return f"""
    <div class="player-stage">
      <div class="ambient-orb orb-c"></div>
      <div class="ambient-orb orb-d"></div>
      <div class="ring-strip">{ring_html}</div>
      <div class="player-wrap">
        <div class="p-glass" style="opacity:{min(1.0, sp*1.4):.3f}; transform: rotateY(-6deg) rotateX(4deg) scale({0.92 + 0.08*sp:.3f});">
          <div class="p-top-row">
            <span class="p-tag">ACTIVE TOOL</span>
            <div class="ring-box">
              <svg width="52" height="52" viewBox="0 0 56 56">
                <circle cx="28" cy="28" r="24" stroke="rgba(255,255,255,0.16)" stroke-width="4.5" fill="none"/>
                <circle cx="28" cy="28" r="24" stroke="#10b981" stroke-width="4.5" fill="none"
                  stroke-dasharray="150.8" stroke-dashoffset="{dash_off:.1f}" stroke-linecap="round"
                  transform="rotate(-90 28 28)"/>
              </svg>
              <span class="ring-txt">{pct}%</span>
            </div>
          </div>
          <div class="wave-row">{bars}</div>
          <div class="gc-title" style="font-size:17px;">Super_Tool.ai</div>
          <div class="gc-sub">100% Free • Direct Link</div>
          <div class="p-controls">
            <span class="ctrl-main">{play_svg}</span>
          </div>
        </div>
        <div class="d-glass" style="opacity:{dp:.3f}; transform: translateX({(1-dp)*80:.1f}px) rotateY(-4deg);">
          <div class="gc-id" style="margin-bottom:4px;">LIVE ACTIVITY</div>
          <div class="d-row">{chk_svg}<span>Free Tier Active</span></div>
          <div class="d-row">{snd_svg}<span>Auto-DM Sent</span></div>
          <div class="d-row">{zap_svg}<span>Link Copied</span></div>
        </div>
      </div>
    </div>"""


def _pills_html(t: float) -> str:
    """Ref 2 + Ref 3: Frosted pills matching the translucent card + glowing orb design language."""
    p1, p2, p3 = _spring(t, 0.04), _spring(t, 0.16), _spring(t, 0.28)
    dash_off = 113.1 * (1.0 - max(0.0, min(1.0, t)))
    s1 = _load_svg("sparkles", "#ffffff", 17)
    s2 = _load_svg("link", "#ffffff", 17)
    s3 = _load_svg("message-circle", "#ffffff", 17)
    return f"""
    <div class="pills-col">
      <div class="pill" style="opacity:{p1:.3f}; transform:translateY({(1-p1)*20:.1f}px) scale({0.9+0.1*p1:.3f});">
        <div class="pill-orb" style="background:#ec4899;"></div>
        <div class="pill-ico">{s1}</div><span>100% Free AI Tool</span>
      </div>
      <div class="pill" style="opacity:{p2:.3f}; transform:translateY({(1-p2)*20:.1f}px) scale({0.9+0.1*p2:.3f});">
        <div class="pill-orb" style="background:#10b981;"></div>
        <div class="pill-ico">{s2}</div><span>Direct Link Ready</span>
      </div>
      <div class="pill" style="opacity:{p3:.3f}; transform:translateY({(1-p3)*20:.1f}px) scale({0.9+0.1*p3:.3f});">
        <div class="pill-orb" style="background:#3b82f6;"></div>
        <div class="pill-ico">{s3}</div><span>Comment &quot;TOOL&quot; for DM</span>
        <svg width="34" height="34" viewBox="0 0 44 44" style="margin-left:4px; z-index:2;">
          <circle cx="22" cy="22" r="18" stroke="rgba(255,255,255,0.18)" stroke-width="4" fill="none"/>
          <circle cx="22" cy="22" r="18" stroke="#60a5fa" stroke-width="4" fill="none"
            stroke-dasharray="113.1" stroke-dashoffset="{dash_off:.1f}" stroke-linecap="round"
            transform="rotate(-90 22 22)"/>
        </svg>
      </div>
    </div>"""


def build_glass_folder_html(t: float, mode: str = "fanout") -> str:
    body_inner = _fanout_html(t) if mode == "fanout" else (_pills_html(t) if mode == "pills" else _player_html(t))
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"/><style>
  * {{ box-sizing:border-box; margin:0; padding:0; }}
  body {{
    width:900px; height:700px; background:transparent;
    display:flex; align-items:center; justify-content:center;
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;
    perspective:1200px; overflow:hidden; color:#fff;
  }}
  .stage,.cards-anchor,.player-stage,.player-wrap,.ring-strip {{ position:relative; transform-style:preserve-3d; }}
  .ambient-orb {{ position:absolute; border-radius:50%; filter:blur(44px); opacity:0.65; pointer-events:none; }}
  .orb-a {{ width:240px; height:240px; background:#10b981; top:-130px; left:-90px; }}
  .orb-b {{ width:220px; height:220px; background:#6366f1; top:-90px; right:-80px; }}
  .orb-c {{ width:240px; height:240px; background:#ec4899; top:40px; left:-60px; }}
  .orb-d {{ width:230px; height:230px; background:#8b5cf6; bottom:10px; right:-50px; }}
  .folder-back {{
    position:relative; width:360px; height:210px; border-radius:26px;
    background:rgba(255,255,255,0.06); backdrop-filter:blur(24px);
    box-shadow:inset 0 1px 0 rgba(255,255,255,0.28); z-index:5;
  }}
  .folder-tab {{
    position:absolute; top:-16px; left:24px; width:116px; height:17px; border-radius:12px 12px 0 0;
    background:rgba(255,255,255,0.10); box-shadow:inset 0 1px 0 rgba(255,255,255,0.3);
  }}
  .cards-anchor {{ position:absolute; top:20px; left:50%; z-index:15; }}
  .g-card {{
    position:absolute; top:0; left:50%; width:188px; height:232px; border-radius:22px; padding:16px;
    display:flex; flex-direction:column; justify-content:space-between; overflow:hidden;
    background:rgba(255,255,255,0.10); backdrop-filter:blur(28px) saturate(180%);
    box-shadow:0 22px 46px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.36);
  }}
  .orb-mini {{ position:absolute; width:110px; height:110px; border-radius:50%; filter:blur(28px); opacity:0.45; top:-25px; right:-25px; }}
  .gc-top {{ display:flex; justify-content:space-between; align-items:center; z-index:2; }}
  .gc-ico {{ width:36px; height:36px; border-radius:11px; background:rgba(255,255,255,0.14); display:flex; align-items:center; justify-content:center; }}
  .gc-id {{ font-size:11px; font-weight:700; letter-spacing:0.14em; color:rgba(255,255,255,0.65); }}
  .gc-bot {{ z-index:2; }}
  .gc-title {{ font-size:14.5px; font-weight:700; }}
  .gc-sub {{ font-size:11.5px; color:rgba(255,255,255,0.72); margin-top:2px; }}
  .folder-front {{
    position:absolute; left:0; right:0; bottom:0; height:162px; border-radius:26px; padding:20px 24px;
    background:linear-gradient(160deg, rgba(255,255,255,0.22), rgba(255,255,255,0.08));
    backdrop-filter:blur(26px) saturate(180%);
    box-shadow:0 28px 60px rgba(0,0,0,0.52), inset 0 1.5px 0 rgba(255,255,255,0.48);
    display:flex; align-items:flex-end; justify-content:space-between;
    transform-origin:bottom; z-index:30;
  }}
  .ff-brand {{ display:flex; align-items:center; gap:10px; font-size:16px; font-weight:700; }}
  .ff-meta {{ font-size:12px; color:rgba(255,255,255,0.75); font-weight:600; }}
  .cursor {{ position:absolute; top:80px; left:170px; z-index:45; filter:drop-shadow(0 8px 14px rgba(0,0,0,0.45)); }}
  .player-stage {{ display:flex; flex-direction:column; align-items:center; gap:26px; }}
  .ring-strip {{ width:460px; height:70px; }}
  .ring-tile {{
    position:absolute; top:50%; left:50%; width:62px; height:48px; border-radius:12px;
    background:rgba(255,255,255,0.12); backdrop-filter:blur(18px);
    box-shadow:0 10px 24px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.32);
    display:flex; align-items:center; justify-content:center;
  }}
  .player-wrap {{ display:flex; gap:18px; align-items:center; z-index:10; }}
  .p-glass {{
    width:296px; border-radius:26px; padding:20px;
    background:rgba(255,255,255,0.10); backdrop-filter:blur(32px) saturate(180%);
    box-shadow:0 28px 60px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.36);
    display:flex; flex-direction:column; gap:12px;
  }}
  .p-top-row {{ display:flex; justify-content:space-between; align-items:center; }}
  .p-tag {{ padding:5px 11px; border-radius:99px; background:rgba(16,185,129,0.22); font-size:11px; font-weight:700; color:#a7f3d0; }}
  .ring-box {{ position:relative; width:52px; height:52px; display:flex; align-items:center; justify-content:center; }}
  .ring-txt {{ position:absolute; font-size:11px; font-weight:700; }}
  .wave-row {{ display:flex; align-items:center; gap:4px; height:28px; }}
  .wave-row i {{ flex:1; border-radius:99px; background:rgba(255,255,255,0.45); display:block; }}
  .p-controls {{ display:flex; justify-content:center; margin-top:4px; }}
  .ctrl-main {{
    width:44px; height:44px; border-radius:50%; background:rgba(255,255,255,0.16);
    box-shadow:inset 0 1px 0 rgba(255,255,255,0.35); display:flex; align-items:center; justify-content:center;
  }}
  .d-glass {{
    width:228px; border-radius:24px; padding:16px;
    background:rgba(255,255,255,0.10); backdrop-filter:blur(32px) saturate(180%);
    box-shadow:0 24px 52px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.32);
    display:flex; flex-direction:column; gap:9px;
  }}
  .d-row {{ display:flex; align-items:center; gap:9px; padding:9px 11px; border-radius:12px; background:rgba(255,255,255,0.08); font-size:12.5px; font-weight:600; }}
  .pills-col {{ display:flex; flex-direction:column; gap:11px; align-items:center; }}
  .pill {{
    position:relative; overflow:hidden;
    display:inline-flex; align-items:center; gap:12px; padding:11px 20px; border-radius:99px;
    background:rgba(15,23,42,0.42); backdrop-filter:blur(28px) saturate(180%);
    box-shadow:0 22px 46px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.36);
    font-size:15px; font-weight:600;
  }}
  .pill span {{ position:relative; z-index:2; }}
  .pill-orb {{ position:absolute; width:90px; height:90px; border-radius:50%; filter:blur(24px); opacity:0.42; left:-18px; top:-22px; pointer-events:none; }}
  .pill-ico {{ position:relative; z-index:2; width:30px; height:30px; border-radius:50%; background:rgba(255,255,255,0.14); display:flex; align-items:center; justify-content:center; }}
</style></head><body>{body_inner}</body></html>"""


def render_glass_sequence(out_dir: str, num_frames: int = 16, mode: str = "fanout") -> List[str]:
    os.makedirs(out_dir, exist_ok=True)
    paths: List[str] = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 900, "height": 700}, device_scale_factor=2)
        for idx in range(num_frames):
            t = idx / max(1, num_frames - 1)
            page.set_content(build_glass_folder_html(t, mode=mode))
            out_path = os.path.join(out_dir, f"{mode}_{idx:03d}.png")
            page.screenshot(path=out_path, omit_background=True)
            paths.append(out_path)
        browser.close()
    return paths
