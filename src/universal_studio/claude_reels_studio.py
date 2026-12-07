"""35s Clean White Studio + Kinetic Typography + 3D Pop-up Reel Renderer."""

import json
import math
import os
import subprocess
from pathlib import Path
from typing import List

from playwright.sync_api import sync_playwright

ICONS_DIR = Path(r"d:\Video-genartor\workspace\raw\curated_assets\icons")


def _svg(name: str, color: str = "#111827", size: int = 28) -> str:
    """Load a verified Lucide SVG icon from workspace/raw/curated_assets/icons/."""
    path = ICONS_DIR / f"{name}.svg"
    if not path.exists():
        return ""
    s = path.read_text(encoding="utf-8")
    return s.replace('width="24"', f'width="{size}"').replace('height="24"', f'height="{size}"').replace('stroke="currentColor"', f'stroke="{color}"')


def _spring(t: float, start: float, dur: float = 0.45) -> float:
    """Spring easing with 80% -> 110% -> 100% overshoot."""
    u = max(0.0, min(1.0, (t - start) / max(1e-4, dur)))
    if u <= 0.0:
        return 0.0
    if u >= 1.0:
        return 1.0
    return 1.0 - math.exp(-7.2 * u) * math.cos(13.5 * u)


def _typewriter(text: str, t: float, start: float, cps: float = 16.0) -> str:
    if t < start:
        return ""
    n = min(len(text), int((t - start) * cps))
    cursor = "|" if int(t * 3) % 2 == 0 else " "
    return text[:n] + (cursor if n < len(text) else "")


def _avatar_html(mouth: float, t: float) -> str:
    """Lip-synced Aarav studio host badge + live audio-reactive waveform."""
    mh = 3 + int(mouth * 18)
    bob = math.sin(t * 6.0) * (2.0 + mouth * 4.0)
    bars = "".join(
        f'<i style="height:{6 + int((0.25 + mouth * 0.75) * 20 * abs(math.sin(t * 14 + k * 0.9)))}px"></i>'
        for k in range(7)
    )
    return f"""
    <div class="host-pill" style="transform:translateY({bob:.1f}px);">
      <svg width="56" height="56" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="30" fill="#111827"/>
        <circle cx="32" cy="28" r="16" fill="#FDBA74"/>
        <path d="M16 24 C18 10, 46 10, 48 24 Z" fill="#1E293B"/>
        <circle cx="26" cy="27" r="2.2" fill="#111827"/>
        <circle cx="38" cy="27" r="2.2" fill="#111827"/>
        <rect x="26" y="{35 - mh//4}" width="12" height="{mh}" rx="{mh//2}" fill="#991B1B"/>
      </svg>
      <div class="host-meta">
        <span class="host-name">Aarav • Host</span>
        <div class="host-wave">{bars}</div>
      </div>
    </div>"""


def _scene_html(t: float, mouth: float = 0.3) -> str:
    if t < 5.0:
        # SCENE 1: HOOK (0 - 5s)
        p_top = _spring(t, 0.0, 0.35)
        p_hero = _spring(t, 0.3, 0.45)
        p_sub = _spring(t, 0.8, 0.35)
        strike_w = min(100.0, max(0.0, (t - 1.5) / 0.4 * 100.0))
        p_scis = _spring(t, 2.5, 0.4)
        p_cost = _spring(t, 3.2, 0.4)
        p_pill = _spring(t, 4.0, 0.4)
        cards = "".join(
            f'<div class="f-card" style="left:{90+i*300}px; top:{210 + int(30*math.sin(t*3+i))}px; transform:rotate({-8+i*8}deg) scale({0.85+0.15*_spring(t, 0.2+i*0.2):.2f}); opacity:{max(0.0, min(1.0, 1.0 - max(0.0, t-4.2)*2)):.2f};"><div class="mini-tl"></div><span>Timeline #{i+1}</span></div>'
            for i in range(3)
        )
        body = f"""
        {cards}
        <div class="center-col">
          <div class="sm-blk" style="opacity:{p_top:.2f}; transform:scale({0.8+0.2*p_top:.2f});">CLAUDE SE</div>
          <div class="hero-green" style="opacity:{p_hero:.2f}; transform:scale({0.8+0.2*p_hero:.2f});">REELS</div>
          <div class="sm-blk" style="opacity:{p_sub:.2f}; transform:translateY({(1-p_sub)*30:.1f}px);">kaise banate hain?</div>
          <div class="prob-list">
            <div class="prob-row" style="opacity:{min(1.0, max(0.0, (t-1.3)*3)):.2f};">
              <span>bina ghanton ki editing</span>
              <div class="red-line" style="width:{strike_w:.1f}%;"></div>
            </div>
            <div class="prob-row" style="opacity:{p_scis:.2f}; transform:scale({0.8+0.2*p_scis:.2f});">
              <span class="ico-inline">{_svg("sliders-horizontal", "#FF3B30", 36)} na cutting</span>
            </div>
            <div class="prob-row" style="opacity:{p_cost:.2f}; transform:scale({0.8+0.2*p_cost:.2f});">
              <span class="ico-inline">{_svg("shield-check", "#FF3B30", 36)} ₹ / $$ mehenga software</span>
            </div>
          </div>
          <div class="pill-badge" style="opacity:{p_pill:.2f}; transform:scale({0.8+0.2*p_pill:.2f});">3 aasan steps mein ↓</div>
        </div>"""
    elif t < 11.0:
        # SCENE 2: STEP 01 (5 - 11s)
        p_st = _spring(t, 5.0, 0.45)
        p_cm = _spring(t, 5.8, 0.4)
        p_box = _spring(t, 6.8, 0.4)
        p_zip = _spring(t, 8.2, 0.5)
        dl_green = t >= 9.8
        typed = _typewriter("REEL", t, 7.2, 10.0)
        body = f"""
        <div class="center-col">
          <div class="hero-pink" style="opacity:{p_st:.2f}; transform:rotate({-8*(1-p_st):.1f}deg) scale({0.8+0.2*p_st:.2f});">STEP 01</div>
          <div class="sm-blk" style="opacity:{p_cm:.2f};">comment karo <span style="color:#00C853;">REEL</span></div>
          <div class="zip-3d" style="opacity:{p_zip:.2f}; transform:translateX({(1-p_zip)*420:.1f}px) scale({0.85+0.15*p_zip:.2f});">
            <div class="zip-tab"></div>
            <div class="zip-ico">{_svg("folder-open", "#3B82F6", 84)}</div>
            <div class="zip-title">Reel Studio Kit.zip</div>
            <div class="dl-btn {'green' if dl_green else ''}">{'✓ DOWNLOADED' if dl_green else 'DOWNLOAD KIT'}</div>
          </div>
          <div class="ig-box" style="opacity:{p_box:.2f}; transform:translateY({(1-p_box)*80:.1f}px);">
            <span class="ig-lbl">Comment:</span>
            <span class="ig-input">{typed}</span>
          </div>
        </div>"""
    elif t < 18.0:
        # SCENE 3: STEP 02 (11 - 18s)
        p_st = _spring(t, 11.0, 0.45)
        p_term = _spring(t, 11.8, 0.45)
        cmd = _typewriter("> is project ko setup karo", t, 12.8, 16.0)
        prog = min(100, max(0, int((t - 14.8) / 1.6 * 100)))
        p_done = _spring(t, 16.5, 0.4)
        body = f"""
        <div class="center-col">
          <div class="hero-blue" style="opacity:{p_st:.2f}; transform:translateX({(1-p_st)*-320:.1f}px);">STEP 02</div>
          <div class="terminal-3d" style="opacity:{p_term:.2f}; transform:scale({0.85+0.15*p_term:.2f});">
            <div class="term-bar"><i></i><i></i><i></i><span>Claude Code Terminal</span></div>
            <div class="term-body">
              <div class="term-line">{cmd}</div>
              {'<div class="term-prog"><div>Installing tools... ' + str(prog) + '%</div><div class="bar-bg"><div class="bar-fg" style="width:' + str(prog) + '%"></div></div></div>' if t >= 14.8 else ''}
            </div>
          </div>
          <div class="done-badge" style="opacity:{p_done:.2f}; transform:scale({0.8+0.2*p_done:.2f});">✓ AUTO-INSTALL DONE</div>
        </div>"""
    elif t < 28.0:
        # SCENE 4: STEP 03 (18 - 28s)
        p_st = _spring(t, 18.0, 0.45)
        p_chat = _spring(t, 18.8, 0.4)
        chat_txt = _typewriter("ek viral Reel banao", t, 19.0, 14.0)
        p1, p2, p3 = _spring(t, 21.0, 0.35), _spring(t, 22.5, 0.35), _spring(t, 24.0, 0.35)
        p_fin = _spring(t, 25.5, 0.45)
        conf = "".join(
            f'<span class="conf" style="left:{(i*97)%980}px; top:{(i*173 + int(t*240))%1750}px; background:{["#00C853","#FF5E8A","#3B82F6","#F97316"][i%4]};"></span>'
            for i in range(18)
        ) if t >= 25.5 else ""
        body = f"""
        {conf}
        <div class="center-col">
          <div class="hero-orange" style="opacity:{p_st:.2f}; transform:scale({0.8+0.2*p_st:.2f});">STEP 03</div>
          <div class="chat-bubble" style="opacity:{p_chat:.2f};">{chat_txt}</div>
          <div class="grid-2x2">
            <div class="pill-badge" style="opacity:{p1:.2f}; transform:scale({0.8+0.2*p1:.2f});">{_svg("terminal", "#111827", 30)} Script Likhega</div>
            <div class="pill-badge" style="opacity:{p2:.2f}; transform:scale({0.8+0.2*p2:.2f});">{_svg("activity", "#3B82F6", 30)} AI Voiceover</div>
            <div class="pill-badge" style="opacity:{p3:.2f}; transform:scale({0.8+0.2*p3:.2f});">{_svg("sparkles", "#F97316", 30)} Visuals + Animations</div>
          </div>
          <div class="hero-green" style="font-size:108px; opacity:{p_fin:.2f}; transform:scale({0.8+0.2*p_fin:.2f});">POORI REEL TAIYAAR</div>
        </div>"""
    else:
        # SCENE 5: OUTRO / CTA (28 - 35s)
        fade_out = max(0.0, 1.0 - (t - 28.0) / 1.0)
        p_cta = _spring(t, 29.5, 0.45)
        p_dm = _spring(t, 31.0, 0.4)
        dm_txt = _typewriter("REEL", t, 31.5, 10.0)
        p_rep = _spring(t, 32.3, 0.35)
        p_logo = _spring(t, 33.5, 0.4)
        body = f"""
        <div class="center-col">
          <div class="sm-blk" style="opacity:{fade_out:.2f};">na ghanton ki editing</div>
          <div class="hero-pink" style="font-size:112px; opacity:{p_cta:.2f}; transform:scale({0.8+0.2*p_cta:.2f});">AB TUMHARI BAARI HAI</div>
          <div class="ig-box" style="opacity:{p_dm:.2f}; transform:translateY({(1-p_dm)*70:.1f}px);">
            <span class="ig-lbl">DM:</span>
            <span class="ig-input">{dm_txt}</span>
          </div>
          <div class="reply-bubble" style="opacity:{p_rep:.2f}; transform:scale({0.8+0.2*p_rep:.2f});">{_svg("send", "#059669", 30)} Kit sent! Check DM</div>
          <div class="cta-footer" style="opacity:{p_logo:.2f}; transform:scale({0.9+0.1*math.sin(t*6):.2f});">{_svg("sparkles", "#00C853", 32)} FOLLOW + COMMENT REEL</div>
        </div>"""

    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"/><style>
  * {{ box-sizing:border-box; margin:0; padding:0; }}
  body {{
    width:1080px; height:1920px; color:#111827;
    background-color:#FAFAFC;
    background-image: linear-gradient(rgba(15,23,42,0.04) 1px, transparent 1px),
                      linear-gradient(90deg, rgba(15,23,42,0.04) 1px, transparent 1px);
    background-size: 64px 64px;
    font-family:Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    display:flex; align-items:center; justify-content:center; overflow:hidden; position:relative;
  }}
  .center-col {{ display:flex; flex-direction:column; align-items:center; justify-content:center; gap:36px; text-align:center; width:900px; z-index:10; }}
  .sm-blk {{ font-size:52px; font-weight:800; letter-spacing:-0.02em; color:#111827; }}
  .hero-green {{ font-size:190px; font-weight:900; color:#00C853; letter-spacing:-0.03em; text-shadow:0 18px 48px rgba(0,200,83,0.32); line-height:0.95; }}
  .hero-pink {{ font-size:150px; font-weight:900; background:linear-gradient(135deg,#FF5E8A,#A855F7); -webkit-background-clip:text; -webkit-text-fill-color:transparent; letter-spacing:-0.03em; line-height:1.0; }}
  .hero-blue {{ font-size:150px; font-weight:900; color:#3B82F6; letter-spacing:-0.03em; }}
  .hero-orange {{ font-size:150px; font-weight:900; color:#F97316; letter-spacing:-0.03em; }}
  .prob-list {{ display:flex; flex-direction:column; gap:20px; margin-top:16px; }}
  .prob-row {{ position:relative; font-size:44px; font-weight:700; color:#374151; display:inline-block; }}
  .red-line {{ position:absolute; left:0; top:52%; height:7px; background:#FF3B30; border-radius:99px; }}
  .pill-badge {{ padding:20px 36px; border-radius:99px; background:#FFFFFF; border:2px solid #E5E7EB; box-shadow:0 12px 30px rgba(0,0,0,0.10); font-size:36px; font-weight:700; }}
  .f-card {{ position:absolute; width:240px; height:160px; background:#fff; border:6px solid #fff; border-radius:22px; box-shadow:0 18px 40px rgba(15,23,42,0.12); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; font-weight:700; font-size:22px; transform-style:preserve-3d; }}
  .mini-tl {{ width:170px; height:36px; border-radius:10px; background:linear-gradient(90deg,#EF4444,#F59E0B,#3B82F6); opacity:0.8; }}
  .zip-3d {{ width:540px; padding:42px; border-radius:36px; background:linear-gradient(145deg,#F8FAFC,#E2E8F0); box-shadow:0 28px 60px rgba(0,0,0,0.16); display:flex; flex-direction:column; align-items:center; gap:22px; position:relative; }}
  .zip-tab {{ position:absolute; top:-22px; left:40px; width:160px; height:24px; border-radius:16px 16px 0 0; background:#CBD5E1; }}
  .zip-ico {{ font-size:96px; }}
  .zip-title {{ font-size:40px; font-weight:800; }}
  .dl-btn {{ padding:18px 42px; border-radius:99px; background:#111827; color:#fff; font-size:30px; font-weight:800; }}
  .dl-btn.green {{ background:#00C853; box-shadow:0 12px 30px rgba(0,200,83,0.35); }}
  .ig-box {{ width:760px; padding:24px 32px; border-radius:28px; background:#F9FAFB; border:2px solid #E5E7EB; box-shadow:0 14px 34px rgba(0,0,0,0.08); display:flex; align-items:center; gap:18px; font-size:36px; font-weight:700; }}
  .ig-lbl {{ color:#6B7280; }}
  .terminal-3d {{ width:860px; border-radius:28px; background:#0F172A; color:#F8FAFC; box-shadow:0 28px 64px rgba(0,0,0,0.22); overflow:hidden; text-align:left; }}
  .term-bar {{ display:flex; align-items:center; gap:10px; padding:18px 24px; background:#1E293B; font-size:24px; font-weight:600; color:#94A3B8; }}
  .term-bar i {{ width:14px; height:14px; border-radius:50%; background:#475569; display:inline-block; }}
  .term-body {{ padding:34px; font-family:Consolas, monospace; font-size:34px; display:flex; flex-direction:column; gap:24px; min-height:220px; }}
  .term-line {{ color:#38BDF8; }}
  .bar-bg {{ width:100%; height:18px; border-radius:99px; background:#1E293B; overflow:hidden; margin-top:12px; }}
  .bar-fg {{ height:100%; background:#00C853; border-radius:99px; }}
  .done-badge {{ padding:18px 38px; border-radius:99px; background:#00C853; color:#fff; font-size:36px; font-weight:800; box-shadow:0 14px 32px rgba(0,200,83,0.32); }}
  .chat-bubble {{ padding:24px 40px; border-radius:32px; background:#EFF6FF; color:#1D4ED8; font-size:40px; font-weight:800; box-shadow:0 12px 28px rgba(59,130,246,0.14); }}
  .grid-2x2 {{ display:flex; flex-wrap:wrap; justify-content:center; gap:20px; }}
  .conf {{ position:absolute; width:18px; height:18px; border-radius:4px; }}
  .reply-bubble {{ padding:20px 36px; border-radius:28px; background:#ECFDF5; color:#059669; font-size:36px; font-weight:800; }}
  .cta-footer {{ padding:24px 48px; border-radius:99px; background:#111827; color:#fff; font-size:38px; font-weight:900; }}
  .host-pill {{ position:absolute; top:64px; left:60px; display:flex; align-items:center; gap:14px; padding:10px 20px 10px 12px; border-radius:99px; background:rgba(255,255,255,0.92); box-shadow:0 14px 32px rgba(15,23,42,0.12); z-index:40; }}
  .host-meta {{ display:flex; flex-direction:column; gap:4px; text-align:left; }}
  .host-name {{ font-size:20px; font-weight:800; color:#111827; }}
  .host-wave {{ display:flex; align-items:center; gap:3px; height:22px; }}
  .host-wave i {{ width:4px; border-radius:99px; background:#00C853; display:block; }}
</style></head><body>{_avatar_html(mouth, t)}{body}</body></html>"""


def render_claude_reels_studio(audio_dir: str, out_mp4: str, fps: int = 30, duration: float = 35.0) -> str:
    """Render 35s White Studio Reel via Playwright + mux Hinglish voiceover."""
    frames_dir = os.path.join(audio_dir, "frames")
    os.makedirs(frames_dir, exist_ok=True)
    os.makedirs(os.path.dirname(out_mp4), exist_ok=True)
    total = int(fps * duration)

    env_path = os.path.join(audio_dir, "lip_env.json")
    env = json.load(open(env_path)) if os.path.exists(env_path) else [0.3] * total
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        for idx in range(total):
            mouth = env[idx] if idx < len(env) else 0.1
            page.set_content(_scene_html(idx / fps, mouth=mouth))
            page.screenshot(path=os.path.join(frames_dir, f"f_{idx:04d}.jpg"), type="jpeg", quality=92)
        browser.close()

    vo_wav = os.path.join(audio_dir, "vo_aarav_35s.wav")

    subprocess.run([
        "ffmpeg", "-y", "-framerate", str(fps),
        "-i", os.path.join(frames_dir, "f_%04d.jpg"),
        "-i", vo_wav,
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-shortest", out_mp4,
    ], check=True)
    return out_mp4


def build_studio_storyboard_24(out_board_path: str, duration: float = 35.0) -> str:
    """Render a 24-frame (6x4) storyboard contact sheet for approval before full render."""
    import cv2, numpy as np
    tmp_dir = Path(out_board_path).parent / "_studio_sb_tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    tiles = []
    env_path = Path(r"d:\Video-genartor\workspace\raw\claude_reels_studio\lip_env.json")
    env = json.loads(env_path.read_text()) if env_path.exists() else []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        for i in range(24):
            t = (i / 23.0) * (duration - 0.2)
            f_idx = min(len(env) - 1, int(t * 30)) if env else 0
            mouth = env[f_idx] if env else 0.35
            page.set_content(_scene_html(t, mouth=mouth))
            fp = str(tmp_dir / f"sb_{i:02d}.jpg")
            page.screenshot(path=fp, type="jpeg", quality=88)
            img = cv2.resize(cv2.imread(fp), (270, 480), interpolation=cv2.INTER_AREA)
            cv2.rectangle(img, (0, 0), (270, 36), (17, 24, 39), -1)
            cv2.putText(img, f"F{i+1:02d} {t:.1f}s", (8, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1, cv2.LINE_AA)
            tiles.append(img)
        browser.close()
    grid = np.vstack([np.hstack(tiles[r * 6:(r + 1) * 6]) for r in range(4)])
    cv2.imwrite(out_board_path, grid)
    return out_board_path
