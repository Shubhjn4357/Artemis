"""3D Room + Swinging Door + 4-Expression 2D Stickman Horror Reel ('दरवाज़ा नंबर 13')."""

import asyncio
import math
import os
import subprocess
import wave
from pathlib import Path

import edge_tts
import numpy as np
from playwright.sync_api import sync_playwright

OUT_W, OUT_H = 1080, 1920


def _horror_html() -> str:
    """Three.js 3D Room + Swinging Door + 2D Stickman with 4 expression variants."""
    return """<!DOCTYPE html><html><head><meta charset="utf-8"/>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { width:1080px; height:1920px; overflow:hidden; background:#03040a; font-family:Inter,sans-serif; }
  canvas { position:absolute; inset:0; width:1080px; height:1920px; }
  #stickman { position:absolute; inset:0; pointer-events:none; display:flex; align-items:flex-end; justify-content:center; padding-bottom:260px; }
  #cap { position:absolute; bottom:155px; left:60px; right:60px; text-align:center; font-size:66px; font-weight:900; color:#fff; text-shadow:0 8px 28px rgba(0,0,0,0.95); }
</style></head><body><div id="stickman"></div><div id="cap"></div>
<script>
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060e);
scene.fog = new THREE.FogExp2(0x04060e, 0.065);

const camera = new THREE.PerspectiveCamera(50, 1080/1920, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(1080, 1920);
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

scene.add(new THREE.AmbientLight(0x334155, 0.7));
const bulb = new THREE.PointLight(0xfef3c7, 2.8, 26);
bulb.position.set(0, 4.4, -3); bulb.castShadow = true; scene.add(bulb);
const redAlarm = new THREE.PointLight(0xef4444, 0, 20);
redAlarm.position.set(0, 3.2, -5); scene.add(redAlarm);

// 3D Room (Wooden Floor, Walls, Ceiling)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 24), new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 24), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));
ceil.rotation.x = Math.PI / 2; ceil.position.y = 5.0; scene.add(ceil);
const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
[-4.5, 4.5].forEach(wx => {
  const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.2, 24), wallMat);
  w.position.set(wx, 2.5, -4); w.receiveShadow = true; scene.add(w);
});
const backWall = new THREE.Mesh(new THREE.BoxGeometry(9.4, 5.2, 0.4), wallMat);
backWall.position.set(0, 2.5, -14); scene.add(backWall);

// 3D Doorway + Swinging Door
const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
const fL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.6, 0.35), doorFrameMat); fL.position.set(-1.1, 1.8, 2.0); scene.add(fL);
const fR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.6, 0.35), doorFrameMat); fR.position.set(1.1, 1.8, 2.0); scene.add(fR);
const fT = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.25, 0.35), doorFrameMat); fT.position.set(0, 3.65, 2.0); scene.add(fT);

const doorPivot = new THREE.Group(); doorPivot.position.set(-0.98, 0, 2.0);
const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.96, 3.5, 0.14), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }));
doorMesh.position.set(0.98, 1.75, 0); doorMesh.castShadow = true; doorPivot.add(doorMesh);
const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 }));
knob.position.set(1.75, 1.65, 0.12); doorPivot.add(knob);
scene.add(doorPivot);

// Shadow Entity
const entity = new THREE.Group();
const eBody = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 2.6, 16), new THREE.MeshStandardMaterial({ color: 0x020617 }));
eBody.position.y = 1.3; entity.add(eBody);
[-0.12, 0.12].forEach(ex => {
  const ee = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  ee.position.set(ex, 2.3, 0.34); entity.add(ee);
});
entity.position.set(0, 0, -11); scene.add(entity);

function stickmanSVG(expr, scale=1.0, walk=0) {
  let eyes = '<circle cx="49" cy="44" r="3" fill="#111"/><circle cx="71" cy="44" r="3" fill="#111"/>';
  let brows = '<path d="M42 36 L54 38 M66 38 L78 36" stroke="#111" stroke-width="3" stroke-linecap="round"/>';
  let mouth = '<path d="M50 58 Q60 55 70 58" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round"/>';
  let sweat = '';
  if (expr === 'nervous') {
    brows = '<path d="M41 38 L54 34 M66 34 L79 38" stroke="#111" stroke-width="3" stroke-linecap="round"/>';
    mouth = '<path d="M49 60 Q60 54 71 60" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round"/>';
    sweat = '<path d="M84 36 Q89 44 84 48 Q79 44 84 36 Z" fill="#38bdf8"/>';
  } else if (expr === 'terrified') {
    eyes = '<circle cx="49" cy="44" r="7" fill="#fff" stroke="#111" stroke-width="2.5"/><circle cx="71" cy="44" r="7" fill="#fff" stroke="#111" stroke-width="2.5"/><circle cx="49" cy="44" r="2.2" fill="#111"/><circle cx="71" cy="44" r="2.2" fill="#111"/>';
    mouth = '<ellipse cx="60" cy="60" rx="8" ry="9" fill="#7f1d1d" stroke="#111" stroke-width="2.5"/>';
    sweat = '<path d="M84 34 Q89 42 84 46 Q79 42 84 34 Z" fill="#38bdf8"/>';
  } else if (expr === 'shocked') {
    eyes = '<circle cx="49" cy="43" r="8.5" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="71" cy="43" r="8.5" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="49" cy="43" r="2.5" fill="#111"/><circle cx="71" cy="43" r="2.5" fill="#111"/>';
    mouth = '<ellipse cx="60" cy="61" rx="11" ry="12" fill="#7f1d1d" stroke="#111" stroke-width="3"/>';
  }
  const legA = Math.sin(walk) * 14;
  return `<svg width="${int(420*scale)}" height="${int(600*scale)}" viewBox="0 0 120 175" style="filter:drop-shadow(0 18px 24px rgba(0,0,0,0.7));">
    <ellipse cx="60" cy="166" rx="28" ry="6" fill="rgba(0,0,0,0.5)"/>
    <line x1="50" y1="122" x2="${44+legA}" y2="164" stroke="#111" stroke-width="6" stroke-linecap="round"/>
    <line x1="70" y1="122" x2="${76-legA}" y2="164" stroke="#111" stroke-width="6" stroke-linecap="round"/>
    <rect x="38" y="76" width="44" height="48" rx="16" fill="#2563eb" stroke="#111" stroke-width="4.5"/>
    <line x1="38" y1="92" x2="16" y2="112" stroke="#111" stroke-width="5" stroke-linecap="round"/>
    <line x1="82" y1="92" x2="102" y2="108" stroke="#111" stroke-width="5" stroke-linecap="round"/>
    <circle cx="60" cy="46" r="28" fill="#ffffff" stroke="#111" stroke-width="4.5"/>
    ${brows}${eyes}${mouth}${sweat}
  </svg>`;
}
function int(v){ return Math.round(v); }

window.setTime = function(t) {
  const sm = document.getElementById('stickman');
  const cap = document.getElementById('cap');
  bulb.intensity = (Math.sin(t * 17) > 0.78) ? 0.5 : 2.8;
  redAlarm.intensity = 0; entity.visible = false;

  if (t < 7.0) {
    // Scene 1: 3D Door swings open + curious stickman
    const p = Math.min(1, t / 3.0);
    doorPivot.rotation.y = -p * 1.35;
    camera.position.set(Math.sin(t*0.5)*0.6, 2.0, 6.2 - p * 1.4);
    camera.lookAt(0, 1.9, 1.5);
    sm.innerHTML = stickmanSVG('curious', 0.95, t * 5);
    cap.textContent = t < 3.5 ? 'रात 2:00 बजे...' : 'बंद दरवाज़ा खुला...';
  } else if (t < 14.0) {
    // Scene 2: Inside 3D room, nervous stickman
    doorPivot.rotation.y = -1.35;
    camera.position.set(-1.6, 1.8, 0.5 - (t-7)*0.3);
    camera.lookAt(0, 1.9, -6);
    sm.innerHTML = stickmanSVG('nervous', 1.0, t * 6);
    cap.textContent = 'पीछे मत मुड़ना!';
  } else if (t < 21.0) {
    // Scene 3: Over-the-shoulder POV -> Red-eyed entity in 3D room
    entity.visible = true; entity.position.set(0, 0, -11.5 + (t-14)*0.6);
    camera.position.set(1.2, 2.1, -1.5); camera.lookAt(0, 2.0, -10);
    sm.innerHTML = stickmanSVG('terrified', 0.85, 0);
    cap.textContent = 'कोई खड़ा था...';
  } else {
    // Scene 4: Tight close-up shocked stickman + red strobe
    redAlarm.intensity = (Math.floor(t*10)%2===0) ? 5.5 : 0.6;
    entity.visible = true; entity.position.set(0, 0, -4.5);
    camera.position.set(0, 2.2, -1.0); camera.lookAt(0, 2.2, -5);
    sm.innerHTML = stickmanSVG('shocked', 1.35, 0);
    cap.textContent = 'भागो!!';
  }
  renderer.render(scene, camera);
};
</script></body></html>"""


def build_horror_storyboard_16(out_path: str, duration: float = 28.0) -> str:
    """Render 16-frame (4x4) 3D Room + Door + 2D Stickman storyboard."""
    import cv2
    tmp = Path(out_path).parent / "_horror_room_tmp"
    tmp.mkdir(parents=True, exist_ok=True)
    hp = tmp / "horror.html"
    hp.write_text(_horror_html(), encoding="utf-8")
    tiles = []
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader"])
        pg = b.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        pg.goto(hp.as_uri()); pg.wait_for_timeout(400)
        for i in range(16):
            t = (i / 15.0) * (duration - 0.2)
            pg.evaluate(f"window.setTime({t:.3f})")
            fp = str(tmp / f"h_{i:02d}.jpg")
            pg.screenshot(path=fp, type="jpeg", quality=88)
            im = cv2.resize(cv2.imread(fp), (270, 480), interpolation=cv2.INTER_AREA)
            cv2.rectangle(im, (0, 0), (270, 28), (15, 18, 28), -1)
            cv2.putText(im, f"F{i+1:02d} {t:.1f}s", (8, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
            tiles.append(im)
        b.close()
    grid = np.vstack([np.hstack(tiles[r * 4:(r + 1) * 4]) for r in range(4)])
    cv2.imwrite(out_path, grid)
    return out_path


def render_horror_mp4(out_mp4: str, fps: int = 24, duration: float = 28.0) -> str:
    """Render 28s 3D Room + Stickman MP4 with expressive multi-pitch Devanagari Hindi VO & SFX."""
    work = Path(r"d:\Video-genartor\workspace\horror_room_3d")
    frames_dir = work / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)
    os.makedirs(os.path.dirname(out_mp4), exist_ok=True)
    ffmpeg = r"d:\Video-genartor\tools\ffmpeg\ffmpeg-9.1-essentials_build\bin\ffmpeg.exe"

    beats = [
        ("b1", "-4Hz", "-6%", "रात के दो बजे... जब अमन ने उस बंद कमरे का दरवाज़ा खोला, तो अंदर कोई नहीं था।"),
        ("b2", "-1Hz", "+2%", "लेकिन दीवार पर एक ताज़ा लिखा हुआ संदेश था... पीछे मत मुड़ना।"),
        ("b3", "+2Hz", "+10%", "अमन की सांसें रुक गईं। टॉर्च की रोशनी काँपने लगी... और अचानक, हवा बिल्कुल ठंडी हो गई।"),
        ("b4", "+5Hz", "+16%", "जैसे ही उसने हिम्मत करके पीछे देखा... वह चीज़ उसके ठीक पीछे खड़ी थी! भागो!"),
    ]

    async def gen_vo():
        for k, pitch, rate, txt in beats:
            await edge_tts.Communicate(txt, voice="hi-IN-MadhurNeural", pitch=pitch, rate=rate).save(str(work / f"{k}.mp3"))

    asyncio.run(gen_vo())

    vo_wav = str(work / "vo_expressive.wav")
    subprocess.run([
        ffmpeg, "-y",
        "-i", str(work / "b1.mp3"), "-i", str(work / "b2.mp3"),
        "-i", str(work / "b3.mp3"), "-i", str(work / "b4.mp3"),
        "-filter_complex", "[0:a][1:a][2:a][3:a]concat=n=4:v=0:a=1[out]",
        "-map", "[out]", "-ar", "24000", "-ac", "1", "-t", str(duration), vo_wav,
    ], check=True)

    sfx_wav = str(work / "sfx_horror.wav")
    sr, n = 24000, int(duration * 24000)
    tt = np.linspace(0, duration, n, dtype=np.float32)
    buf = 0.08 * np.sin(2 * np.pi * 55 * tt) + 0.05 * np.sin(2 * np.pi * 82 * tt)
    for hb in np.arange(8.0, 22.0, 0.7):
        i0, m = int(hb * sr), int(0.18 * sr)
        if i0 + m < n:
            buf[i0:i0 + m] += 0.30 * np.sin(2 * np.pi * 65 * np.linspace(0, 0.18, m)) * np.exp(-np.linspace(0, 8, m))
    i_sc = int(20.5 * sr)
    m_sc = min(n - i_sc, int(1.2 * sr))
    buf[i_sc:i_sc + m_sc] += 0.45 * np.sin(2 * np.pi * 880 * np.linspace(0, 1.2, m_sc)) * np.exp(-np.linspace(0, 4, m_sc))
    with wave.open(sfx_wav, "wb") as wf:
        wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(sr)
        wf.writeframes(np.clip(buf * 32767.0, -32767, 32767).astype(np.int16).tobytes())

    hp = work / "horror.html"
    hp.write_text(_horror_html(), encoding="utf-8")
    total = int(fps * duration)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader"])
        pg = b.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        pg.goto(hp.as_uri()); pg.wait_for_timeout(400)
        for idx in range(total):
            pg.evaluate(f"window.setTime({idx / fps:.3f})")
            pg.screenshot(path=str(frames_dir / f"f_{idx:04d}.jpg"), type="jpeg", quality=92)
        b.close()

    subprocess.run([
        ffmpeg, "-y", "-framerate", str(fps), "-i", str(frames_dir / "f_%04d.jpg"),
        "-i", vo_wav, "-i", sfx_wav,
        "-filter_complex", "[1:a]volume=1.0[va];[2:a]volume=0.35[sa];[va][sa]amix=inputs=2:duration=first[aout]",
        "-map", "0:v:0", "-map", "[aout]",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-shortest", out_mp4,
    ], check=True)
    return out_mp4
